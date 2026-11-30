"use client";

import type {
  ArticleDetailResponseDto,
  ClassroomParticipantDto,
  ClassroomSessionDetailResponseDto,
  FloatingMessageDto,
  HandRaiseNotificationDto,
  SpotlightStateDto,
  UserCursorDto
} from "@ecosystem/contracts";
import { RichContentRenderer } from "@ecosystem/rich-content";
import type { HubConnection } from "@microsoft/signalr";
import {
  AlertTriangle,
  Hand,
  Lock,
  LogOut,
  MessageCircle,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Undo2,
  Users,
  Wifi,
  WifiOff
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { LiveCursorOverlay } from "@/components/realtime/LiveCursorOverlay";
import { resolveCursorAnchor } from "@/lib/realtime/lerp-cursor";
import {
  asRecord,
  createSignalRConnection,
  readBool,
  readNum,
  readOptionalNum,
  readOptionalStr,
  readStr,
  toUint8Array
} from "@/lib/realtime/signalr-client";
import { CollaborativeYjsSession } from "@/lib/realtime/yjs-bridge";

type RoomTab = "stage" | "crdt";

function parseParticipant(raw: unknown): ClassroomParticipantDto {
  const o = asRecord(raw);
  return {
    connectionId: readStr(o, "connectionId", "ConnectionId"),
    userId: readStr(o, "userId", "UserId"),
    username: readStr(o, "username", "Username"),
    role: readStr(o, "role", "Role"),
    roomCode: readStr(o, "roomCode", "RoomCode"),
    canInteract: readBool(o, "canInteract", "CanInteract"),
    permissionExpiresAtUtc: readOptionalStr(o, "permissionExpiresAtUtc", "PermissionExpiresAtUtc"),
    joinedAtUtc: readStr(o, "joinedAtUtc", "JoinedAtUtc"),
    lastHeartbeatUtc: readStr(o, "lastHeartbeatUtc", "LastHeartbeatUtc")
  };
}

function parseSpotlight(raw: unknown): SpotlightStateDto {
  const o = asRecord(raw);
  return {
    roomCode: readStr(o, "roomCode", "RoomCode"),
    isSpotlightActive: readBool(o, "isSpotlightActive", "IsSpotlightActive"),
    activeBlockId: readOptionalStr(o, "activeBlockId", "ActiveBlockId"),
    updatedBy: readStr(o, "updatedBy", "UpdatedBy"),
    updatedAtUtc: readStr(o, "updatedAtUtc", "UpdatedAtUtc")
  };
}

function parseCursor(raw: unknown): UserCursorDto {
  const o = asRecord(raw);
  return {
    connectionId: readStr(o, "connectionId", "ConnectionId"),
    userId: readStr(o, "userId", "UserId"),
    username: readStr(o, "username", "Username"),
    articleId: readStr(o, "articleId", "ArticleId"),
    x: readNum(o, "x", "X"),
    y: readNum(o, "y", "Y"),
    blockPercent: readNum(o, "blockPercent", "BlockPercent"),
    nodeId: readOptionalStr(o, "nodeId", "NodeId"),
    relativeX: readNum(o, "relativeX", "RelativeX"),
    relativeY: readNum(o, "relativeY", "RelativeY"),
    blockId: readOptionalStr(o, "blockId", "BlockId"),
    selectionStart: readOptionalNum(o, "selectionStart", "SelectionStart"),
    selectionEnd: readOptionalNum(o, "selectionEnd", "SelectionEnd"),
    updatedAtUtc: readStr(o, "updatedAtUtc", "UpdatedAtUtc")
  };
}

function parseFloatingMessage(raw: unknown): FloatingMessageDto {
  const o = asRecord(raw);
  return {
    messageId: readStr(o, "messageId", "MessageId", crypto.randomUUID()),
    articleId: readStr(o, "articleId", "ArticleId"),
    userId: readStr(o, "userId", "UserId"),
    username: readStr(o, "username", "Username"),
    content: readStr(o, "content", "Content"),
    anchorBlockId: readOptionalStr(o, "anchorBlockId", "AnchorBlockId"),
    offsetY: readNum(o, "offsetY", "OffsetY"),
    ttlSeconds: readNum(o, "ttlSeconds", "TtlSeconds", 8),
    sentAtUtc: readStr(o, "sentAtUtc", "SentAtUtc")
  };
}

export interface ClassroomRoomClientProps {
  session: ClassroomSessionDetailResponseDto;
  article: ArticleDetailResponseDto | null;
}

export function ClassroomRoomClient({ session, article }: ClassroomRoomClientProps) {
  const router = useRouter();
  const { user, accessToken, hasRole } = useAuth();
  const isLeader = hasRole("Host") || session.hostId === user?.id;
  const documentId = article?.id ?? session.roomCode;

  const [activeTab, setActiveTab] = useState<RoomTab>("stage");
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const [participants, setParticipants] = useState<ClassroomParticipantDto[]>([]);
  const [handRaises, setHandRaises] = useState<HandRaiseNotificationDto[]>([]);
  const [spotlight, setSpotlight] = useState<SpotlightStateDto>({
    roomCode: session.roomCode,
    isSpotlightActive: session.isSpotlightActive,
    activeBlockId: session.activeBlockId ?? null,
    updatedBy: session.hostName,
    updatedAtUtc: new Date().toISOString()
  });

  const [cursors, setCursors] = useState<UserCursorDto[]>([]);
  const [floatingMessages, setFloatingMessages] = useState<FloatingMessageDto[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [crdtText, setCrdtText] = useState(
    article?.markdownContent ?? `# Phòng học ${session.roomCode}\n\nGhi chú cộng tác thời gian thực...`
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const classroomHubRef = useRef<HubConnection | null>(null);
  const collabHubRef = useRef<HubConnection | null>(null);
  const yjsRef = useRef<CollaborativeYjsSession | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const lastCursorSentRef = useRef<number>(0);
  const tokenRef = useRef<string | null>(accessToken);
  tokenRef.current = accessToken;

  const myParticipant = useMemo(
    () => participants.find((p) => p.userId === user?.id) ?? null,
    [participants, user?.id]
  );
  const myCanInteract = isLeader || (myParticipant?.canInteract ?? false);
  const myCanInteractRef = useRef(myCanInteract);
  myCanInteractRef.current = myCanInteract;
  const hasRaisedHand = Boolean(user && handRaises.some((h) => h.userId === user.id));
  const isAudienceScrollLocked = !isLeader && spotlight.isSpotlightActive;
  const hasActiveRoomWork =
    (isLeader && spotlight.isSpotlightActive) ||
    hasRaisedHand ||
    (!isLeader && myCanInteract) ||
    activeTab === "crdt";

  // Scroll smoothly when Spotlight activeBlockId changes
  useEffect(() => {
    if (!spotlight.activeBlockId || !stageRef.current) return;
    const escaped =
      typeof CSS !== "undefined" && CSS.escape
        ? CSS.escape(spotlight.activeBlockId)
        : spotlight.activeBlockId;
    const blockEl = stageRef.current.querySelector<HTMLElement>(`[data-block-id="${escaped}"]`);
    if (blockEl) {
      blockEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [spotlight.activeBlockId]);

  useEffect(() => {
    if (!accessToken) {
      return;
    }

    let cancelled = false;
    const classroomHub = createSignalRConnection("/hubs/classroom", () => tokenRef.current);
    const collabHub = createSignalRConnection("/hubs/collaboration", () => tokenRef.current);
    classroomHubRef.current = classroomHub;
    collabHubRef.current = collabHub;

    const yjs = new CollaborativeYjsSession({
      noteId: `crdt:${session.roomCode}:${documentId}`,
      userId: user?.id,
      onLocalBinaryUpdate: (update) => {
        if (collabHub.state === "Connected" && myCanInteractRef.current) {
          void collabHub.invoke("SendCrdtUpdate", documentId, update).catch(() => {
            /* ignore transient send error */
          });
        }
      },
      onTextChanged: (next) => {
        setCrdtText(next);
      }
    });
    yjsRef.current = yjs;

    // ClassroomHub listeners
    classroomHub.on("ParticipantJoined", (raw) => {
      const p = parseParticipant(raw);
      setParticipants((prev) => [...prev.filter((x) => x.connectionId !== p.connectionId), p]);
    });

    classroomHub.on("ParticipantLeft", (raw) => {
      const p = parseParticipant(raw);
      setParticipants((prev) => prev.filter((x) => x.connectionId !== p.connectionId));
      setHandRaises((prev) => prev.filter((h) => h.userId !== p.userId));
    });

    classroomHub.on("ParticipantEvicted", (raw) => {
      const p = parseParticipant(raw);
      setParticipants((prev) => prev.filter((x) => x.connectionId !== p.connectionId));
      setHandRaises((prev) => prev.filter((h) => h.userId !== p.userId));
    });

    classroomHub.on("SpotlightModeChanged", (raw) => {
      setSpotlight(parseSpotlight(raw));
    });

    classroomHub.on("SpotlightLocationMoved", (raw) => {
      setSpotlight(parseSpotlight(raw));
    });

    classroomHub.on("InteractivePermissionUpdated", (raw) => {
      const o = asRecord(raw);
      const targetUserId = readStr(o, "userId", "UserId");
      const canInteract = readBool(o, "canInteract", "CanInteract");
      const expiresAtUtc = readOptionalStr(o, "expiresAtUtc", "ExpiresAtUtc");

      setParticipants((prev) =>
        prev.map((p) =>
          p.userId === targetUserId ? { ...p, canInteract, permissionExpiresAtUtc: expiresAtUtc } : p
        )
      );
      if (canInteract) {
        setHandRaises((prev) => prev.filter((h) => h.userId !== targetUserId));
      }
    });

    classroomHub.on("ReceiveHandRaise", (raw) => {
      const o = asRecord(raw);
      const item: HandRaiseNotificationDto = {
        roomCode: readStr(o, "roomCode", "RoomCode"),
        userId: readStr(o, "userId", "UserId"),
        username: readStr(o, "username", "Username"),
        role: readStr(o, "role", "Role"),
        raisedAtUtc: readStr(o, "raisedAtUtc", "RaisedAtUtc")
      };
      setHandRaises((prev) => [...prev.filter((h) => h.userId !== item.userId), item]);
    });

    classroomHub.on("HandRaiseCancelled", (raw) => {
      const o = asRecord(raw);
      const cancelledUserId = readStr(o, "userId", "UserId");
      if (cancelledUserId) {
        setHandRaises((prev) => prev.filter((h) => h.userId !== cancelledUserId));
      }
    });

    // CollaborationHub listeners
    collabHub.on("ReceiveCursorPosition", (raw) => {
      const c = parseCursor(raw);
      if (!c.connectionId) return;
      setCursors((prev) => [...prev.filter((x) => x.connectionId !== c.connectionId), c]);
    });

    collabHub.on("UserLeftDocument", (raw) => {
      const o = asRecord(raw);
      const connId = readStr(o, "connectionId", "ConnectionId");
      setCursors((prev) => prev.filter((x) => x.connectionId !== connId));
    });

    collabHub.on("ReceiveFloatingMessage", (raw) => {
      const msg = parseFloatingMessage(raw);
      setFloatingMessages((prev) => [...prev, msg]);
      const ttlMs = Math.max(2000, (msg.ttlSeconds || 8) * 1000);
      window.setTimeout(() => {
        setFloatingMessages((prev) => prev.filter((m) => m.messageId !== msg.messageId));
      }, ttlMs);
    });

    collabHub.on("ReceiveCrdtSyncStep1", (senderConnId: unknown, _docId: unknown, rawSv: unknown) => {
      const sv = toUint8Array(rawSv);
      if (!sv || typeof senderConnId !== "string") return;
      const diff = yjs.encodeDiffForPeer(sv);
      if (diff.length > 0) {
        void collabHub.invoke("SendCrdtSyncStep2", senderConnId, documentId, diff).catch(() => {});
      }
    });

    collabHub.on("ReceiveCrdtSyncStep2", (_senderConnId: unknown, _docId: unknown, rawUpdate: unknown) => {
      const update = toUint8Array(rawUpdate);
      if (update) {
        yjs.applyRemoteUpdate(update);
      }
    });

    collabHub.on("ReceiveCrdtUpdate", (_senderConnId: unknown, _docId: unknown, rawUpdate: unknown) => {
      const update = toUint8Array(rawUpdate);
      if (update) {
        yjs.applyRemoteUpdate(update);
      }
    });

    async function connectAll() {
      try {
        await Promise.all([classroomHub.start(), collabHub.start()]);
        if (cancelled) return;

        const initialParticipants = await classroomHub.invoke<unknown[]>(
          "JoinClassroom",
          session.roomCode
        );
        setParticipants(initialParticipants.map(parseParticipant));

        await collabHub.invoke("JoinDocument", documentId);
        await collabHub.invoke("BindClassroomRoom", session.roomCode);
        const existingCursors = await collabHub.invoke<unknown[]>("GetActiveCursors", documentId);
        setCursors(existingCursors.map(parseCursor));

        const rawBuffered = await collabHub.invoke<unknown[]>("GetBufferedCrdtUpdates", documentId);
        const bufferedBytes = rawBuffered
          .map(toUint8Array)
          .filter((x): x is Uint8Array => x !== null);

        await yjs.hydrate(
          bufferedBytes,
          article?.markdownContent ?? `# Phòng học ${session.roomCode}\n\nBắt đầu ghi chú chung...`,
          isLeader
        );
        await collabHub.invoke("SendCrdtSyncStep1", documentId, yjs.encodeStateVector());

        if (!cancelled) {
          setConnected(true);
          setConnectionError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setConnectionError(
            err instanceof Error ? err.message : "Không thể kết nối SignalR MessagePack Hubs."
          );
        }
      }
    }

    void connectAll();

    const heartbeatTimer = window.setInterval(() => {
      if (classroomHub.state === "Connected") {
        void classroomHub.invoke("Heartbeat", session.roomCode).catch(() => {});
      }
    }, 10000);
    heartbeatTimerRef.current = heartbeatTimer;

    return () => {
      cancelled = true;
      if (heartbeatTimerRef.current) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
      void classroomHub.stop();
      void collabHub.stop();
      yjs.destroy();
    };
  }, [accessToken, session.roomCode, documentId, article?.markdownContent, user?.id, isLeader]);

  useEffect(() => {
    if (!connected || !hasActiveRoomWork) {
      return;
    }

    function handleBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [connected, hasActiveRoomWork]);

  useEffect(() => {
    if (!leaveConfirmOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !leaving) {
        setLeaveConfirmOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [leaveConfirmOpen, leaving]);

  const handleStageMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const collabHub = collabHubRef.current;
      const stageEl = stageRef.current;
      if (!collabHub || collabHub.state !== "Connected" || !stageEl) return;

      // Audience Cursor Suppression khi Spotlight đang bật & chưa được cấp quyền
      if (!isLeader && spotlight.isSpotlightActive && !myCanInteract) {
        return;
      }

      const now = performance.now();
      if (now - lastCursorSentRef.current < 40) {
        return;
      }
      lastCursorSentRef.current = now;

      const anchor = resolveCursorAnchor(e.clientX, e.clientY, stageEl);
      void collabHub
        .invoke("SendCursorPosition", {
          articleId: documentId,
          x: anchor.x,
          y: anchor.y,
          blockPercent: anchor.relativeY,
          nodeId: anchor.blockId,
          relativeX: anchor.relativeX,
          relativeY: anchor.relativeY,
          blockId: anchor.blockId,
          roomCode: session.roomCode
        })
        .catch(() => {});
    },
    [documentId, isLeader, spotlight.isSpotlightActive, myCanInteract, session.roomCode]
  );

  const handleStageClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!isLeader || !spotlight.isSpotlightActive || !stageRef.current) return;
      const classroomHub = classroomHubRef.current;
      if (!classroomHub || classroomHub.state !== "Connected") return;

      const anchor = resolveCursorAnchor(e.clientX, e.clientY, stageRef.current);
      if (anchor.blockId) {
        void classroomHub
          .invoke("BroadcastSpotlightLocation", session.roomCode, anchor.blockId)
          .catch(() => {});
      }
    },
    [isLeader, spotlight.isSpotlightActive, session.roomCode]
  );

  async function toggleSpotlight() {
    const hub = classroomHubRef.current;
    if (!hub || hub.state !== "Connected") return;
    await hub.invoke("SetSpotlightMode", session.roomCode, !spotlight.isSpotlightActive, spotlight.activeBlockId);
  }

  async function handleGrant60s(targetUserId: string) {
    const hub = classroomHubRef.current;
    if (!hub || hub.state !== "Connected") return;
    await hub.invoke("GrantInteractivePermission", session.roomCode, targetUserId, 60);
  }

  async function handleRevokePermission(targetUserId: string) {
    const hub = classroomHubRef.current;
    if (!hub || hub.state !== "Connected") return;
    await hub.invoke("GrantInteractivePermission", session.roomCode, targetUserId, 0);
  }

  async function handleToggleHandRaise() {
    const hub = classroomHubRef.current;
    if (!hub || hub.state !== "Connected" || !user) return;
    if (hasRaisedHand) {
      await hub.invoke("CancelHandRaise", session.roomCode);
    } else {
      await hub.invoke("HandRaise", user.id);
    }
  }

  async function handleConfirmLeaveRoom() {
    setLeaving(true);
    const classroomHub = classroomHubRef.current;
    const collabHub = collabHubRef.current;

    try {
      if (heartbeatTimerRef.current) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }

      if (classroomHub && classroomHub.state === "Connected") {
        if (hasRaisedHand) {
          await classroomHub.invoke("CancelHandRaise", session.roomCode).catch(() => {});
        }
        if (isLeader && spotlight.isSpotlightActive) {
          await classroomHub.invoke("SetSpotlightMode", session.roomCode, false, null).catch(() => {});
        }
        await classroomHub.invoke("LeaveClassroom", session.roomCode).catch(() => {});
      }

      if (collabHub && collabHub.state === "Connected") {
        await collabHub.invoke("LeaveDocument", documentId).catch(() => {});
      }

      await Promise.all([
        classroomHub?.stop().catch(() => {}),
        collabHub?.stop().catch(() => {})
      ]);
      yjsRef.current?.destroy();
    } finally {
      setLeaveConfirmOpen(false);
      router.push("/classroom");
    }
  }

  async function handleSendFloatingChat(e: FormEvent) {
    e.preventDefault();
    const hub = collabHubRef.current;
    if (!hub || hub.state !== "Connected" || !chatInput.trim()) return;

    await hub.invoke("SendFloatingMessage", {
      articleId: documentId,
      content: chatInput.trim(),
      anchorBlockId: spotlight.activeBlockId,
      offsetY: 0
    });
    setChatInput("");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-7 sm:px-6 lg:px-8">
      {/* Room Header & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono font-bold text-[var(--accent-primary)]">
              <Radio className="h-3.5 w-3.5" />
              Mã phòng: {session.roomCode}
            </span>
            {session.roomPasscode ? (
              <span
                data-testid="room-passcode-badge"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono font-semibold text-[var(--text-primary)]"
              >
                Mật khẩu: {session.roomPasscode}
              </span>
            ) : null}
            <span
              data-testid="active-learners-count"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-semibold text-[var(--text-primary)]"
            >
              <Users className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              {participants.length} đang học
            </span>
            {session.expiresAtUtc ? (
              <span className="inline-flex items-center rounded-full border border-[var(--border-hairline)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                Hạn: {new Date(session.expiresAtUtc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            ) : null}
            {connected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                <Wifi className="h-3.5 w-3.5" />
                SignalR MessagePack Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                <WifiOff className="h-3.5 w-3.5" />
                Đang kết nối...
              </span>
            )}
            {spotlight.isSpotlightActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                <Lock className="h-3.5 w-3.5" />
                Spotlight Active
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 font-serif text-2xl font-bold text-[var(--text-primary)]">
            {session.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLeader ? (
            <button
              type="button"
              onClick={() => void toggleSpotlight()}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                spotlight.isSpotlightActive
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              {spotlight.isSpotlightActive ? "Tắt Spotlight Mode" : "Bật Spotlight Mode"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleToggleHandRaise()}
              disabled={!connected}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                hasRaisedHand
                  ? "border border-amber-400/80 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-200"
                  : "bg-amber-500 text-white hover:bg-amber-600"
              }`}
            >
              {hasRaisedHand ? <Undo2 className="h-4 w-4" /> : <Hand className="h-4 w-4" />}
              {hasRaisedHand ? "Hạ tay (Hoàn tác)" : "Giơ tay phát biểu"}
            </button>
          )}

          {myCanInteract && !isLeader ? (
            <span className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-emerald-300/70 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Đang có quyền tương tác (60s)
            </span>
          ) : null}

          <div className="flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("stage")}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === "stage"
                  ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Bài giảng &amp; Con trỏ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("crdt")}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                activeTab === "crdt"
                  ? "bg-[var(--bg-surface)] font-semibold text-[var(--accent-primary)] shadow-2xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              Đồng biên tập
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (hasActiveRoomWork) {
                setLeaveConfirmOpen(true);
              } else {
                void handleConfirmLeaveRoom();
              }
            }}
            data-testid="leave-classroom-button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-300/70 bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/60"
          >
            <LogOut className="h-4 w-4" />
            <span>Thoát phòng</span>
          </button>
        </div>
      </div>

      {connectionError ? (
        <div className="rounded-xl border border-rose-300/70 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          Lỗi kết nối thời gian thực: {connectionError}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Stage or CRDT Co-Editor */}
        <div className="space-y-4 lg:col-span-9">
          {activeTab === "stage" ? (
            <div
              ref={stageRef}
              onMouseMove={handleStageMouseMove}
              onClick={handleStageClick}
              className={`relative rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 ${
                isAudienceScrollLocked ? "ring-2 ring-rose-300 dark:ring-rose-800" : ""
              }`}
            >
              <LiveCursorOverlay
                stageRef={stageRef}
                cursors={cursors}
                floatingMessages={floatingMessages}
              />

              {isLeader && spotlight.isSpotlightActive ? (
                <p className="mb-4 rounded-lg bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-medium text-[var(--accent-primary)]">
                  Mẹo Spotlight: Bấm vào bất kỳ khối nội dung nào bên dưới để cuộn đồng bộ màn hình học viên tới khối đó.
                </p>
              ) : isAudienceScrollLocked ? (
                <p className="mb-4 rounded-lg bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                  Giảng viên đang bật Spotlight Mode theo dõi tập trung.
                </p>
              ) : null}

              <RichContentRenderer
                markdown={
                  article?.markdownContent ??
                  `# ${session.title}\n\nPhòng học trực tuyến \`${session.roomCode}\` đã sẵn sàng.`
                }
                serverBlocks={article?.blocks}
                downgradeH1
              />
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              {!myCanInteract ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <span>
                    Chế độ chỉ xem: Chỉ Giảng viên hoặc học viên được cấp quyền tương tác mới có thể tham gia đồng biên tập.
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleHandRaise()}
                    disabled={!connected}
                    className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                  >
                    {hasRaisedHand ? "Đã giơ tay (Bấm để hạ tay)" : "Giơ tay xin quyền"}
                  </button>
                </div>
              ) : null}

              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>Tài liệu đồng soạn thảo</span>
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {myCanInteract ? "Đã mở quyền đồng biên tập" : "Chỉ xem"}
                    </span>
                  </div>
                  <textarea
                    value={crdtText}
                    readOnly={!myCanInteract}
                    onChange={(e) => {
                      if (!myCanInteract) return;
                      const next = e.target.value;
                      setCrdtText(next);
                      yjsRef.current?.applyLocalText(next);
                    }}
                    rows={18}
                    className={`w-full flex-1 resize-y rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-code)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none ${
                      !myCanInteract ? "cursor-not-allowed opacity-75" : ""
                    }`}
                  />
                </div>
                <div className="min-h-[380px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                  <RichContentRenderer markdown={crdtText} downgradeH1 />
                </div>
              </div>
            </div>
          )}

          {/* Floating Chat Bar */}
          <form
            onSubmit={(e) => void handleSendFloatingChat(e)}
            className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
          >
            <MessageCircle className="h-4 w-4 text-[var(--accent-primary)]" />
            <input
              type="text"
              maxLength={500}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Gửi tin nhắn ngữ cảnh nổi (tự ẩn sau 8 giây)..."
              className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
            <button
              type="submit"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3.5 text-xs font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi
            </button>
          </form>
        </div>

        {/* Right Sidebar: Participants & Hand Raises */}
        <aside className="space-y-4 lg:col-span-3">
          {isLeader && handRaises.length > 0 ? (
            <section className="rounded-xl border border-amber-300/70 bg-amber-50 p-4 text-xs dark:border-amber-700/60 dark:bg-amber-950/40">
              <h2 className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                <Hand className="h-4 w-4" />
                Giơ tay phát biểu ({handRaises.length})
              </h2>
              <ul className="mt-2.5 space-y-2">
                {handRaises.map((hr) => (
                  <li
                    key={hr.userId}
                    className="flex items-center justify-between rounded-lg bg-[var(--bg-surface)] px-3 py-2"
                  >
                    <span className="font-semibold text-[var(--text-primary)]">{hr.username}</span>
                    <button
                      type="button"
                      onClick={() => void handleGrant60s(hr.userId)}
                      className="rounded-md bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-on-primary)]"
                    >
                      Cấp quyền 60s
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                Đang học
              </h2>
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent-primary)]">
                {participants.length}
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
              Phòng tự động đóng khi hết thời hạn hoặc khi không còn thành viên học trong 15 phút.
            </p>
            {isLeader && participants.some((p) => p.userId !== user?.id) ? (
              <ul className="mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                {participants
                  .filter((p) => p.userId !== user?.id)
                  .map((p) => (
                    <li
                      key={p.connectionId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"
                    >
                      <span className="truncate font-semibold text-[var(--text-primary)]">{p.username}</span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {p.canInteract ? (
                          <button
                            type="button"
                            onClick={() => void handleRevokePermission(p.userId)}
                            className="rounded-md border border-rose-300/70 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                          >
                            Thu hồi
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleGrant60s(p.userId)}
                            className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                          >
                            Cấp quyền
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
              </ul>
            ) : null}
          </section>
        </aside>
      </div>

      {leaveConfirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-room-title"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 id="leave-room-title" className="font-serif text-lg font-bold text-[var(--text-primary)]">
                  Xác nhận thoát phòng học?
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Mọi hoạt động đang diễn ra trong phòng{" "}
                  <strong className="text-[var(--text-primary)]">{session.roomCode}</strong> (con trỏ trực tiếp, giơ tay, quyền tương tác hoặc Spotlight Mode) sẽ được ngắt ngay lập tức.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={leaving}
                onClick={() => setLeaveConfirmOpen(false)}
                className="inline-flex min-h-9 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                Ở lại phòng
              </button>
              <button
                type="button"
                disabled={leaving}
                onClick={() => void handleConfirmLeaveRoom()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" />
                {leaving ? "Đang ngắt kết nối..." : "Thoát ngay"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
