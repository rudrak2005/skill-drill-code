use std::fs;
use std::path::{Path, PathBuf};

/// Manages an ephemeral cgroups v2 slice for a single sandbox execution.
/// Guarantees atomic process-tree termination via `cgroup.kill` on Drop.
#[derive(Debug)]
pub struct CgroupV2Guard {
    cgroup_dir: PathBuf,
    active: bool,
}

#[derive(Debug, Clone, Copy)]
pub struct CgroupLimits {
    pub memory_limit_mb: u32,
    pub cpu_quota_percent: u32,
    pub max_processes: u32,
}

impl CgroupV2Guard {
    pub fn create(
        base_root: impl AsRef<Path>,
        sandbox_id: &str,
        limits: CgroupLimits,
    ) -> std::io::Result<Self> {
        let dir = base_root.as_ref().join(sandbox_id);
        fs::create_dir_all(&dir)?;

        let memory_bytes = (limits.memory_limit_mb as u64) * 1024 * 1024;
        fs::write(dir.join("memory.max"), memory_bytes.to_string())?;
        // Disable swap so memory exhaustion triggers OOM cleanly instead of thrashing.
        let _ = fs::write(dir.join("memory.swap.max"), "0");

        let period_us: u64 = 100_000;
        let quota_us: u64 = (period_us * (limits.cpu_quota_percent.clamp(10, 400) as u64)) / 100;
        let _ = fs::write(dir.join("cpu.max"), format!("{quota_us} {period_us}"));

        fs::write(dir.join("pids.max"), limits.max_processes.to_string())?;

        Ok(Self {
            cgroup_dir: dir,
            active: true,
        })
    }

    pub fn attach_pid(&self, pid: u32) -> std::io::Result<()> {
        fs::write(self.cgroup_dir.join("cgroup.procs"), pid.to_string())
    }

    pub fn read_peak_memory_kb(&self) -> Option<u64> {
        let raw = fs::read_to_string(self.cgroup_dir.join("memory.peak")).ok()?;
        let bytes: u64 = raw.trim().parse().ok()?;
        Some(bytes / 1024)
    }

    pub fn was_oom_killed(&self) -> bool {
        let Ok(events) = fs::read_to_string(self.cgroup_dir.join("memory.events")) else {
            return false;
        };
        for line in events.lines() {
            if let Some(rest) = line.strip_prefix("oom_kill ") {
                if rest.trim().parse::<u64>().unwrap_or(0) > 0 {
                    return true;
                }
            }
        }
        false
    }

    pub fn kill_all(&self) {
        if self.active {
            let _ = fs::write(self.cgroup_dir.join("cgroup.kill"), "1");
        }
    }

    pub fn path(&self) -> &Path {
        &self.cgroup_dir
    }
}

impl Drop for CgroupV2Guard {
    fn drop(&mut self) {
        if self.active {
            let _ = fs::write(self.cgroup_dir.join("cgroup.kill"), "1");
            let _ = fs::remove_dir(&self.cgroup_dir);
            self.active = false;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cgroup_guard_writes_limits_and_cleans_up_on_drop() {
        let tmp_root = std::env::temp_dir().join(format!("aaei-cg-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&tmp_root).unwrap();

        let cg_path = {
            let guard = CgroupV2Guard::create(
                &tmp_root,
                "sbx-1",
                CgroupLimits {
                    memory_limit_mb: 256,
                    cpu_quota_percent: 100,
                    max_processes: 32,
                },
            )
            .unwrap();

            assert_eq!(
                fs::read_to_string(guard.path().join("memory.max")).unwrap(),
                (256u64 * 1024 * 1024).to_string()
            );
            assert_eq!(
                fs::read_to_string(guard.path().join("memory.swap.max")).unwrap(),
                "0"
            );
            assert_eq!(
                fs::read_to_string(guard.path().join("cpu.max")).unwrap(),
                "100000 100000"
            );
            assert_eq!(
                fs::read_to_string(guard.path().join("pids.max")).unwrap(),
                "32"
            );
            guard.path().to_path_buf()
        };

        assert!(!cg_path.exists());
        let _ = fs::remove_dir_all(&tmp_root);
    }
}
