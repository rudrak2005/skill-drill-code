import { createHmac } from "node:crypto";
import { BadRequestException, Injectable } from "@nestjs/common";

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface VideoMediaState {
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing?: boolean;
}

export interface VideoParticipant {
  userId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  joinedAt: number;
  lastSeenAt: number;
}

export type VideoSignalType =
  | "offer"
  | "answer"
  | "ice-candidate"
  | "media-state";

export interface VideoSignalMessage {
  seq: number;
  fromUserId: string;
  toUserId: string;
  type: VideoSignalType;
  payload: unknown;
  createdAt: number;
}

interface VideoRoomState {
  participants: Map<string, VideoParticipant>;
  signals: VideoSignalMessage[];
  nextSeq: number;
}

const PARTICIPANT_STALE_MS = 45_000;
const SIGNAL_TTL_MS = 60_000;
const MAX_ROOM_PARTICIPANTS = 8;
const MAX_ROOM_SIGNALS = 200;

@Injectable()
export class VideoService {
  private readonly rooms = new Map<string, VideoRoomState>();

  private sanitizeRoomId(roomId: string): string {
    const clean = roomId.trim().replace(/[^a-zA-Z0-9:_-]/g, "");
    if (!clean || clean.length > 120) {
      throw new BadRequestException("Invalid video room identifier.");
    }
    return clean;
  }

  private getOrCreateRoom(roomId: string): VideoRoomState {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        participants: new Map(),
        signals: [],
        nextSeq: 1,
      };
      this.rooms.set(roomId, room);
    }
    return room;
  }

  private pruneRoom(roomId: string, room: VideoRoomState, now: number): void {
    for (const [uid, participant] of room.participants.entries()) {
      if (now - participant.lastSeenAt > PARTICIPANT_STALE_MS) {
        room.participants.delete(uid);
      }
    }

    room.signals = room.signals.filter(
      (sig) => now - sig.createdAt <= SIGNAL_TTL_MS,
    );

    if (room.signals.length > MAX_ROOM_SIGNALS) {
      room.signals = room.signals.slice(-MAX_ROOM_SIGNALS);
    }

    if (room.participants.size === 0 && room.signals.length === 0) {
      this.rooms.delete(roomId);
    }
  }

  getIceServers(): IceServerConfig[] {
    const servers: IceServerConfig[] = [
      {
        urls: [
          "stun:stun.l.google.com:19302",
          "stun:stun1.l.google.com:19302",
        ],
      },
    ];

    const turnUrls = (process.env.ICE_TURN_URLS ?? "")
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);

    if (turnUrls.length > 0) {
      servers.push({
        urls: turnUrls,
        ...(process.env.ICE_TURN_USERNAME
          ? { username: process.env.ICE_TURN_USERNAME }
          : {}),
        ...(process.env.ICE_TURN_CREDENTIAL
          ? { credential: process.env.ICE_TURN_CREDENTIAL }
          : {}),
      });
    }

    return servers;
  }

  getEngineConfig() {
    const livekitUrl = process.env.LIVEKIT_URL?.trim() || null;
    const livekitReady = Boolean(
      livekitUrl &&
        process.env.LIVEKIT_API_KEY?.trim() &&
        process.env.LIVEKIT_API_SECRET?.trim(),
    );

    return {
      mode: livekitReady ? "livekit" : "webrtc",
      livekitUrl,
      iceServers: this.getIceServers(),
    };
  }

  createLiveKitToken(
    roomId: string,
    userId: string,
    displayName: string,
  ): string | null {
    const apiKey = process.env.LIVEKIT_API_KEY?.trim();
    const apiSecret = process.env.LIVEKIT_API_SECRET?.trim();
    if (!apiKey || !apiSecret) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: apiKey,
        sub: userId,
        name: displayName,
        nbf: nowSec,
        exp: nowSec + 3600,
        video: {
          roomJoin: true,
          room: this.sanitizeRoomId(roomId),
          canPublish: true,
          canSubscribe: true,
        },
      }),
    ).toString("base64url");

    const sig = createHmac("sha256", apiSecret)
      .update(`${header}.${payload}`)
      .digest("base64url");

    return `${header}.${payload}.${sig}`;
  }

  joinRoom(
    rawRoomId: string,
    userId: string,
    displayName: string,
    media?: Partial<VideoMediaState>,
  ) {
    const roomId = this.sanitizeRoomId(rawRoomId);
    const now = Date.now();
    const room = this.getOrCreateRoom(roomId);
    this.pruneRoom(roomId, room, now);

    if (
      !room.participants.has(userId) &&
      room.participants.size >= MAX_ROOM_PARTICIPANTS
    ) {
      throw new BadRequestException(
        `Video room is full (max ${MAX_ROOM_PARTICIPANTS} participants).`,
      );
    }

    const existing = room.participants.get(userId);
    room.participants.set(userId, {
      userId,
      displayName: displayName.trim().slice(0, 60) || "Participant",
      audioEnabled: media?.audioEnabled ?? existing?.audioEnabled ?? true,
      videoEnabled: media?.videoEnabled ?? existing?.videoEnabled ?? true,
      screenSharing: media?.screenSharing ?? false,
      joinedAt: existing?.joinedAt ?? now,
      lastSeenAt: now,
    });

    const latestSeq = room.nextSeq - 1;
    const livekitToken = this.createLiveKitToken(roomId, userId, displayName);

    return {
      roomId,
      selfUserId: userId,
      iceServers: this.getIceServers(),
      livekitUrl: process.env.LIVEKIT_URL?.trim() || null,
      livekitToken,
      latestSeq,
      participants: Array.from(room.participants.values()),
    };
  }

  sendSignal(
    rawRoomId: string,
    fromUserId: string,
    toUserId: string,
    type: VideoSignalType,
    payload: unknown,
  ) {
    const roomId = this.sanitizeRoomId(rawRoomId);
    const now = Date.now();
    const room = this.getOrCreateRoom(roomId);
    this.pruneRoom(roomId, room, now);

    const participant = room.participants.get(fromUserId);
    if (participant) {
      participant.lastSeenAt = now;
    }

    const seq = room.nextSeq++;
    room.signals.push({
      seq,
      fromUserId,
      toUserId,
      type,
      payload,
      createdAt: now,
    });

    if (room.signals.length > MAX_ROOM_SIGNALS) {
      room.signals = room.signals.slice(-MAX_ROOM_SIGNALS);
    }

    return { ok: true, seq };
  }

  pollRoom(
    rawRoomId: string,
    userId: string,
    sinceSeq: number,
    media?: Partial<VideoMediaState>,
  ) {
    const roomId = this.sanitizeRoomId(rawRoomId);
    const now = Date.now();
    const room = this.getOrCreateRoom(roomId);
    this.pruneRoom(roomId, room, now);

    const participant = room.participants.get(userId);
    if (participant) {
      participant.lastSeenAt = now;
      if (typeof media?.audioEnabled === "boolean") {
        participant.audioEnabled = media.audioEnabled;
      }
      if (typeof media?.videoEnabled === "boolean") {
        participant.videoEnabled = media.videoEnabled;
      }
      if (typeof media?.screenSharing === "boolean") {
        participant.screenSharing = media.screenSharing;
      }
    }

    const signals = room.signals.filter(
      (sig) =>
        sig.seq > sinceSeq &&
        sig.fromUserId !== userId &&
        (sig.toUserId === userId || sig.toUserId === "*"),
    );

    const latestSeq =
      signals.length > 0 ? signals[signals.length - 1].seq : Math.max(sinceSeq, room.nextSeq - 1);

    return {
      roomId,
      latestSeq,
      participants: Array.from(room.participants.values()),
      signals,
    };
  }

  leaveRoom(rawRoomId: string, userId: string) {
    const roomId = this.sanitizeRoomId(rawRoomId);
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: true };
    }
    room.participants.delete(userId);
    this.pruneRoom(roomId, room, Date.now());
    return { ok: true };
  }
}
