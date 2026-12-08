"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface VideoParticipant {
  userId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}

interface VideoSignal {
  seq: number;
  fromUserId: string;
  toUserId: string;
  type: "offer" | "answer" | "ice-candidate" | "media-state";
  payload: unknown;
}

interface RemotePeer {
  userId: string;
  displayName: string;
  stream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}

interface VideoCallPanelProps {
  roomId: string;
  title?: string;
}

async function videoRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/v1/video${path}`, {
    method: body !== undefined ? "POST" : "GET",
    credentials: "include",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const payload = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
    message?: string;
  } | null;

  if (!res.ok) {
    throw new Error(
      payload?.error?.message ?? payload?.message ?? `Request failed (${res.status})`,
    );
  }

  return (payload?.data ?? payload) as T;
}

function VideoTile({
  stream,
  label,
  muted,
  audioEnabled,
  videoEnabled,
  screenSharing,
}: {
  stream: MediaStream | null;
  label: string;
  muted?: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-slate-950">
      {stream && (videoEnabled || screenSharing) ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
          <div className="flex size-12 items-center justify-center rounded-full bg-slate-800 text-base font-semibold uppercase">
            {label.slice(0, 2)}
          </div>
          <span className="text-xs text-slate-400">
            {videoEnabled ? "Connecting video..." : "Camera off"}
          </span>
        </div>
      )}

      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-lg bg-black/65 px-2.5 py-1 text-[11px] text-white backdrop-blur-sm">
        <span className="truncate font-medium">{label}</span>
        <span className="shrink-0 text-[10px] text-slate-200">
          {screenSharing ? "Screen" : videoEnabled ? "Cam" : "Cam Off"} ·{" "}
          {audioEnabled ? "Mic On" : "Muted"}
        </span>
      </div>
    </div>
  );
}

export function VideoCallPanel({
  roomId,
  title = "Live Video & Audio",
}: VideoCallPanelProps) {
  const [inCall, setInCall] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [remotePeers, setRemotePeers] = useState<RemotePeer[]>([]);

  const selfUserIdRef = useRef<string | null>(null);
  const iceServersRef = useRef<RTCIceServer[]>([]);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const seqRef = useRef<number>(0);
  const mediaStateRef = useRef({
    audioEnabled: true,
    videoEnabled: true,
    screenSharing: false,
  });

  useEffect(() => {
    mediaStateRef.current = { audioEnabled, videoEnabled, screenSharing };
  }, [audioEnabled, videoEnabled, screenSharing]);

  const sendSignal = useCallback(
    async (
      toUserId: string,
      type: VideoSignal["type"],
      payload: unknown,
    ) => {
      try {
        await videoRequest(`/rooms/${encodeURIComponent(roomId)}/signal`, {
          toUserId,
          type,
          payload,
        });
      } catch {
        // Ignore transient signaling errors during teardown.
      }
    },
    [roomId],
  );

  const ensurePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers:
          iceServersRef.current.length > 0
            ? iceServersRef.current
            : [{ urls: "stun:stun.l.google.com:19302" }],
      });

      const stream = localStreamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(peerId, "ice-candidate", event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0] ?? new MediaStream([event.track]);
        remoteStreamsRef.current.set(peerId, remoteStream);
        setRemotePeers((prev) =>
          prev.map((p) =>
            p.userId === peerId ? { ...p, stream: remoteStream } : p,
          ),
        );
      };

      peersRef.current.set(peerId, pc);
      return pc;
    },
    [sendSignal],
  );

  const syncParticipantsAndOffers = useCallback(
    async (participants: VideoParticipant[]) => {
      const selfId = selfUserIdRef.current;
      if (!selfId) return;

      const others = participants.filter((p) => p.userId !== selfId);
      const activeIds = new Set(others.map((p) => p.userId));

      for (const [peerId, pc] of peersRef.current.entries()) {
        if (!activeIds.has(peerId)) {
          pc.close();
          peersRef.current.delete(peerId);
          remoteStreamsRef.current.delete(peerId);
          pendingIceRef.current.delete(peerId);
        }
      }

      setRemotePeers(
        others.map((p) => ({
          userId: p.userId,
          displayName: p.displayName,
          stream: remoteStreamsRef.current.get(p.userId) ?? null,
          audioEnabled: p.audioEnabled,
          videoEnabled: p.videoEnabled,
          screenSharing: p.screenSharing,
        })),
      );

      for (const peer of others) {
        const alreadyConnected = peersRef.current.has(peer.userId);
        const pc = ensurePeerConnection(peer.userId);
        if (!alreadyConnected && selfId < peer.userId) {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal(peer.userId, "offer", offer);
        }
      }
    },
    [ensurePeerConnection, sendSignal],
  );

  const handleIncomingSignal = useCallback(
    async (signal: VideoSignal) => {
      const pc = ensurePeerConnection(signal.fromUserId);

      if (signal.type === "offer") {
        await pc.setRemoteDescription(
          new RTCSessionDescription(signal.payload as RTCSessionDescriptionInit),
        );
        const buffered = pendingIceRef.current.get(signal.fromUserId) ?? [];
        for (const cand of buffered) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        pendingIceRef.current.delete(signal.fromUserId);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await sendSignal(signal.fromUserId, "answer", answer);
      } else if (signal.type === "answer") {
        if (pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(
            new RTCSessionDescription(signal.payload as RTCSessionDescriptionInit),
          );
          const buffered = pendingIceRef.current.get(signal.fromUserId) ?? [];
          for (const cand of buffered) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current.delete(signal.fromUserId);
        }
      } else if (signal.type === "ice-candidate") {
        const candidate = signal.payload as RTCIceCandidateInit;
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
        } else {
          const queue = pendingIceRef.current.get(signal.fromUserId) ?? [];
          queue.push(candidate);
          pendingIceRef.current.set(signal.fromUserId, queue);
        }
      }
    },
    [ensurePeerConnection, sendSignal],
  );

  const leaveCall = useCallback(async () => {
    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    remoteStreamsRef.current.clear();
    pendingIceRef.current.clear();

    if (screenStreamRef.current) {
      for (const t of screenStreamRef.current.getTracks()) t.stop();
      screenStreamRef.current = null;
    }
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) t.stop();
      localStreamRef.current = null;
    }

    setLocalStream(null);
    setScreenStream(null);
    setRemotePeers([]);
    setScreenSharing(false);
    setInCall(false);
    selfUserIdRef.current = null;

    try {
      await videoRequest(`/rooms/${encodeURIComponent(roomId)}/leave`, {});
    } catch {
      // Best-effort cleanup.
    }
  }, [roomId]);

  const joinCall = async () => {
    if (connecting || inCall) return;
    setError(null);
    setConnecting(true);

    try {
      let stream: MediaStream;
      let hasVideo = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch {
        hasVideo = false;
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      setAudioEnabled(true);
      setVideoEnabled(hasVideo);

      const joined = await videoRequest<{
        selfUserId: string;
        iceServers: RTCIceServer[];
        latestSeq: number;
        participants: VideoParticipant[];
      }>(`/rooms/${encodeURIComponent(roomId)}/join`, {
        audioEnabled: true,
        videoEnabled: hasVideo,
        screenSharing: false,
      });

      selfUserIdRef.current = joined.selfUserId;
      iceServersRef.current = joined.iceServers;
      seqRef.current = joined.latestSeq;
      setInCall(true);

      await syncParticipantsAndOffers(joined.participants);
    } catch (caught: unknown) {
      if (localStreamRef.current) {
        for (const t of localStreamRef.current.getTracks()) t.stop();
        localStreamRef.current = null;
      }
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to start video call. Check camera/microphone permissions.",
      );
    } finally {
      setConnecting(false);
    }
  };

  useEffect(() => {
    if (!inCall) return;

    const timer = window.setInterval(async () => {
      try {
        const res = await videoRequest<{
          latestSeq: number;
          participants: VideoParticipant[];
          signals: VideoSignal[];
        }>(`/rooms/${encodeURIComponent(roomId)}/poll`, {
          sinceSeq: seqRef.current,
          media: mediaStateRef.current,
        });

        seqRef.current = res.latestSeq;
        await syncParticipantsAndOffers(res.participants);
        for (const signal of res.signals) {
          await handleIncomingSignal(signal);
        }
      } catch {
        // Keep polling on transient network blips.
      }
    }, 1200);

    return () => {
      window.clearInterval(timer);
    };
  }, [handleIncomingSignal, inCall, roomId, syncParticipantsAndOffers]);

  useEffect(() => {
    return () => {
      if (selfUserIdRef.current) {
        void leaveCall();
      }
    };
  }, [leaveCall]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !audioEnabled;
    for (const track of stream.getAudioTracks()) {
      track.enabled = next;
    }
    setAudioEnabled(next);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !videoEnabled;
    for (const track of stream.getVideoTracks()) {
      track.enabled = next;
    }
    setVideoEnabled(next);
  };

  const toggleScreenShare = async () => {
    if (!inCall || !localStreamRef.current) return;
    if (screenSharing) {
      if (screenStreamRef.current) {
        for (const t of screenStreamRef.current.getTracks()) t.stop();
        screenStreamRef.current = null;
      }
      setScreenStream(null);
      const camTrack = localStreamRef.current.getVideoTracks()[0];
      if (camTrack) {
        for (const pc of peersRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === "video");
          if (sender) await sender.replaceTrack(camTrack);
        }
      }
      setScreenSharing(false);
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = displayStream;
      setScreenStream(displayStream);
      for (const pc of peersRef.current.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        if (sender) {
          await sender.replaceTrack(screenTrack);
        } else {
          pc.addTrack(screenTrack, displayStream);
        }
      }

      screenTrack.onended = () => {
        setScreenSharing(false);
        setScreenStream(null);
        const camTrack = localStreamRef.current?.getVideoTracks()[0];
        if (camTrack) {
          for (const pc of peersRef.current.values()) {
            const sender = pc.getSenders().find((s) => s.track?.kind === "video");
            if (sender) void sender.replaceTrack(camTrack);
          }
        }
      };

      setScreenSharing(true);
    } catch {
      // User cancelled screen share picker.
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted">
            {inCall
              ? `Connected · ${remotePeers.length + 1} participant${remotePeers.length === 0 ? "" : "s"}`
              : "WebRTC HD audio, video, and screen sharing"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!inCall ? (
            <button
              type="button"
              disabled={connecting}
              onClick={joinCall}
              className="rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            >
              {connecting ? "Connecting..." : "Join Video Call"}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMic}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  audioEnabled
                    ? "border-border bg-surface-muted text-foreground"
                    : "border-rose-300 bg-rose-50 text-rose-700"
                }`}
              >
                {audioEnabled ? "Mute" : "Unmute"}
              </button>
              <button
                type="button"
                onClick={toggleCamera}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  videoEnabled
                    ? "border-border bg-surface-muted text-foreground"
                    : "border-rose-300 bg-rose-50 text-rose-700"
                }`}
              >
                {videoEnabled ? "Cam Off" : "Cam On"}
              </button>
              <button
                type="button"
                onClick={toggleScreenShare}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  screenSharing
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-border bg-surface-muted text-foreground"
                }`}
              >
                {screenSharing ? "Stop Share" : "Share Screen"}
              </button>
              <button
                type="button"
                onClick={() => void leaveCall()}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
              >
                Leave
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </div>
      )}

      {inCall && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <VideoTile
            stream={screenSharing && screenStream ? screenStream : localStream}
            label="You"
            muted
            audioEnabled={audioEnabled}
            videoEnabled={videoEnabled}
            screenSharing={screenSharing}
          />
          {remotePeers.map((peer) => (
            <VideoTile
              key={peer.userId}
              stream={peer.stream}
              label={peer.displayName}
              audioEnabled={peer.audioEnabled}
              videoEnabled={peer.videoEnabled}
              screenSharing={peer.screenSharing}
            />
          ))}
        </div>
      )}
    </div>
  );
}
