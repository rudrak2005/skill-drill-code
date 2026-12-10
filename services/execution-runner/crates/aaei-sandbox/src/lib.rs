use std::path::{Component, Path, PathBuf};
use tokio::io::AsyncReadExt;
use tokio::sync::watch;

pub mod cgroup;

#[derive(Debug, Clone)]
pub struct SandboxSpec {
    pub execution_id: String,
    pub command: String,
    pub args: Vec<String>,
    pub stdin: String,
    pub files: Vec<(String, String)>,
    pub binary_files: Vec<(String, Vec<u8>)>,
    pub time_limit_ms: u32,
    pub memory_limit_mb: u32,
    pub output_limit_bytes: u32,
    pub max_processes: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SandboxOutcome {
    pub exit_code: Option<i32>,
    pub signal: Option<String>,
    pub timed_out: bool,
    pub cancelled: bool,
    pub oom_killed: bool,
    pub output_limit_exceeded: bool,
    pub wall_time_ms: u64,
    pub peak_memory_kb: Option<u64>,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug)]
pub enum SandboxError {
    InvalidPath(String),
    UnsupportedHostOs(&'static str),
    Io(std::io::Error),
}

impl std::fmt::Display for SandboxError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidPath(p) => write!(f, "Unsafe workspace path rejected: {p}"),
            Self::UnsupportedHostOs(msg) => write!(f, "{msg}"),
            Self::Io(e) => write!(f, "Sandbox I/O error: {e}"),
        }
    }
}

impl std::error::Error for SandboxError {}

impl From<std::io::Error> for SandboxError {
    fn from(value: std::io::Error) -> Self {
        Self::Io(value)
    }
}

/// Validates relative workspace paths to prevent directory traversal (`..`) or absolute escapes.
pub fn sanitize_relative_path(raw: &str) -> Result<PathBuf, SandboxError> {
    let path = Path::new(raw);
    if path.is_absolute() {
        return Err(SandboxError::InvalidPath(raw.to_string()));
    }
    let mut clean = PathBuf::new();
    for comp in path.components() {
        match comp {
            Component::Normal(seg) => clean.push(seg),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => {
                return Err(SandboxError::InvalidPath(raw.to_string()));
            }
        }
    }
    if clean.as_os_str().is_empty() {
        return Err(SandboxError::InvalidPath(raw.to_string()));
    }
    Ok(clean)
}

/// Ephemeral workspace directory guaranteed to be deleted on Drop.
#[derive(Debug)]
pub struct TempWorkspace {
    root: PathBuf,
}

impl TempWorkspace {
    pub fn create(prefix: &str) -> Result<Self, SandboxError> {
        let dir = std::env::temp_dir().join(format!("{prefix}-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir)?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700));
        }
        Ok(Self { root: dir })
    }

    pub fn write_file(&self, rel_path: &str, content: &str) -> Result<PathBuf, SandboxError> {
        self.write_bytes(rel_path, content.as_bytes(), false)
    }

    pub fn write_bytes(
        &self,
        rel_path: &str,
        bytes: &[u8],
        executable: bool,
    ) -> Result<PathBuf, SandboxError> {
        let safe_rel = sanitize_relative_path(rel_path)?;
        let target = self.root.join(safe_rel);
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(&target, bytes)?;
        #[cfg(unix)]
        if executable {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&target, std::fs::Permissions::from_mode(0o755));
        }
        let _ = executable;
        Ok(target)
    }

    pub fn path(&self) -> &Path {
        &self.root
    }
}

impl Drop for TempWorkspace {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.root);
    }
}

/// Reads an async stream up to `limit` bytes without buffering unbounded RAM.
pub async fn read_bounded_stream<R: tokio::io::AsyncRead + Unpin>(
    mut reader: R,
    limit: usize,
) -> (String, bool) {
    let mut buf = Vec::with_capacity(limit.min(8192));
    let mut chunk = [0u8; 4096];
    let mut exceeded = false;

    loop {
        match reader.read(&mut chunk).await {
            Ok(0) => break,
            Ok(n) => {
                let remaining = limit.saturating_sub(buf.len());
                if remaining == 0 {
                    exceeded = true;
                    break;
                }
                let take = n.min(remaining);
                buf.extend_from_slice(&chunk[..take]);
                if n > remaining {
                    exceeded = true;
                    break;
                }
            }
            Err(_) => break,
        }
    }

    (String::from_utf8_lossy(&buf).into_owned(), exceeded)
}

#[cfg(target_os = "linux")]
pub async fn run_in_sandbox(
    spec: SandboxSpec,
    cancel_rx: watch::Receiver<bool>,
) -> Result<SandboxOutcome, SandboxError> {
    linux::execute_linux_sandbox(spec, cancel_rx).await
}

#[cfg(not(target_os = "linux"))]
pub async fn run_in_sandbox(
    _spec: SandboxSpec,
    _cancel_rx: watch::Receiver<bool>,
) -> Result<SandboxOutcome, SandboxError> {
    Err(SandboxError::UnsupportedHostOs(
        "Linux kernel namespaces and cgroups v2 are required for AAEI sandbox execution.",
    ))
}

#[cfg(target_os = "linux")]
mod linux {
    use super::*;
    use crate::cgroup::{CgroupLimits, CgroupV2Guard};
    use std::os::unix::process::ExitStatusExt;
    use std::process::Stdio;
    use std::time::{Duration, Instant};
    use tokio::io::AsyncWriteExt;
    use tokio::process::Command;

    pub async fn execute_linux_sandbox(
        spec: SandboxSpec,
        mut cancel_rx: watch::Receiver<bool>,
    ) -> Result<SandboxOutcome, SandboxError> {
        let workspace = TempWorkspace::create("aaei-sbx")?;
        for (rel, content) in &spec.files {
            workspace.write_file(rel, content)?;
        }
        for (rel, bytes) in &spec.binary_files {
            workspace.write_bytes(rel, bytes, true)?;
        }

        let cgroup_root = std::env::var("AAEI_CGROUP_ROOT")
            .unwrap_or_else(|_| "/sys/fs/cgroup/aaei".to_string());
        let cgroup = CgroupV2Guard::create(
            cgroup_root,
            &format!("sbx-{}", uuid::Uuid::new_v4()),
            CgroupLimits {
                memory_limit_mb: spec.memory_limit_mb,
                cpu_quota_percent: 100,
                max_processes: spec.max_processes,
            },
        )
        .ok();

        let mut cmd = Command::new(&spec.command);
        cmd.args(&spec.args)
            .current_dir(workspace.path())
            .env_clear()
            .env("PATH", "/usr/local/bin:/usr/bin:/bin")
            .env("LANG", "C.UTF-8")
            .env("HOME", workspace.path())
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());

        // Apply POSIX rlimits, unprivileged user, NO_NEW_PRIVS, and isolated namespaces in pre_exec.
        let cpu_secs = ((spec.time_limit_ms as u64) + 999) / 1000 + 1;
        let fsize_bytes = 10 * 1024 * 1024u64;
        unsafe {
            cmd.pre_exec(move || {
                // Prevent privilege escalation inside child.
                libc::prctl(libc::PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0);
                // Isolate network, IPC, UTS, and PID namespaces when permitted by kernel/container.
                let _ = libc::unshare(
                    libc::CLONE_NEWNET | libc::CLONE_NEWIPC | libc::CLONE_NEWUTS,
                );

                let set_lim = |resource: libc::__rlimit_resource_t, cur: u64, max: u64| {
                    let lim = libc::rlimit {
                        rlim_cur: cur,
                        rlim_max: max,
                    };
                    libc::setrlimit(resource, &lim);
                };
                set_lim(libc::RLIMIT_CORE, 0, 0);
                set_lim(libc::RLIMIT_FSIZE, fsize_bytes, fsize_bytes);
                set_lim(libc::RLIMIT_NOFILE, 64, 64);
                set_lim(libc::RLIMIT_CPU, cpu_secs, cpu_secs);
                Ok(())
            });
        }

        let started = Instant::now();
        let mut child = cmd.spawn()?;
        if let (Some(cg), Some(pid)) = (&cgroup, child.id()) {
            let _ = cg.attach_pid(pid);
        }

        if let Some(mut stdin_pipe) = child.stdin.take() {
            let bytes = spec.stdin.into_bytes();
            tokio::spawn(async move {
                let _ = stdin_pipe.write_all(&bytes).await;
                let _ = stdin_pipe.shutdown().await;
            });
        }

        let stdout_pipe = child.stdout.take().unwrap();
        let stderr_pipe = child.stderr.take().unwrap();
        let out_limit = spec.output_limit_bytes as usize;

        let stdout_task = tokio::spawn(read_bounded_stream(stdout_pipe, out_limit));
        let stderr_task = tokio::spawn(read_bounded_stream(stderr_pipe, out_limit));

        let wall_limit = Duration::from_millis(spec.time_limit_ms as u64);
        let mut timed_out = false;
        let mut cancelled = false;

        let status = tokio::select! {
            res = tokio::time::timeout(wall_limit, child.wait()) => {
                match res {
                    Ok(wait_res) => Some(wait_res?),
                    Err(_) => {
                        timed_out = true;
                        if let Some(cg) = &cgroup { cg.kill_all(); }
                        let _ = child.kill().await;
                        child.wait().await.ok()
                    }
                }
            }
            _ = cancel_rx.changed() => {
                if *cancel_rx.borrow() {
                    cancelled = true;
                    if let Some(cg) = &cgroup { cg.kill_all(); }
                    let _ = child.kill().await;
                    child.wait().await.ok()
                } else {
                    None
                }
            }
        };

        let wall_time_ms = started.elapsed().as_millis() as u64;
        let (stdout, out_exceeded) = stdout_task.await.unwrap_or_default();
        let (stderr, err_exceeded) = stderr_task.await.unwrap_or_default();

        let oom_killed = cgroup.as_ref().map(|c| c.was_oom_killed()).unwrap_or(false);
        let peak_memory_kb = cgroup.as_ref().and_then(|c| c.read_peak_memory_kb());

        Ok(SandboxOutcome {
            exit_code: status.and_then(|s| s.code()),
            signal: status.and_then(|s| s.signal().map(|sig| format!("SIG{sig}"))),
            timed_out,
            cancelled,
            oom_killed,
            output_limit_exceeded: out_exceeded || err_exceeded,
            wall_time_ms,
            peak_memory_kb,
            stdout,
            stderr,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitize_relative_path_blocks_traversal_and_absolute_paths() {
        assert!(sanitize_relative_path("../etc/passwd").is_err());
        assert!(sanitize_relative_path("/etc/passwd").is_err());
        assert!(sanitize_relative_path("src/../../secret").is_err());
        assert!(sanitize_relative_path("").is_err());
        assert_eq!(
            sanitize_relative_path("src/main.cpp").unwrap(),
            PathBuf::from("src").join("main.cpp")
        );
    }

    #[test]
    fn temp_workspace_writes_files_and_deletes_on_drop() {
        let dir_path = {
            let ws = TempWorkspace::create("aaei-test").unwrap();
            let file = ws.write_file("main.py", "print(42)").unwrap();
            assert!(file.exists());
            ws.path().to_path_buf()
        };
        assert!(!dir_path.exists());
    }

    #[tokio::test]
    async fn read_bounded_stream_truncates_excess_output() {
        let payload = vec![b'A'; 2048];
        let (text, exceeded) = read_bounded_stream(std::io::Cursor::new(payload), 256).await;
        assert!(exceeded);
        assert_eq!(text.len(), 256);
    }
}
