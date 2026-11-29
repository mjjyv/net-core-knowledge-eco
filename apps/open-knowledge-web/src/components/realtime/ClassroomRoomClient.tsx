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
  Hand,
  Lock,
  MessageCircle,
  Radio,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
  WifiOff
} from "lucide-react";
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
  const { user, accessToken, hasRole } = useAuth();
  const isLeader = hasRole("Host", "Presenter");
  const documentId = article?.id ?? session.roomCode;

  const [activeTab, setActiveTab] = useState<RoomTab>("stage");
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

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
    article?.markdownContent ?? `# Phòng học ${session.roomCode}\n\nGhi chú cộng tác thời gian thực bằng Yjs CRDT...`
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const classroomHubRef = useRef<HubConnection | null>(null);
  const collabHubRef = useRef<HubConnection | null>(null);
  const yjsRef = useRef<CollaborativeYjsSession | null>(null);
  const lastCursorSentRef = useRef<number>(0);
  const tokenRef = useRef<string | null>(accessToken);
  tokenRef.current = accessToken;

  const myParticipant = useMemo(
    () => participants.find((p) => p.userId === user?.id) ?? null,
    [participants, user?.id]
  );
  const myCanInteract = isLeader || (myParticipant?.canInteract ?? false);
  const isAudienceScrollLocked = !isLeader && spotlight.isSpotlightActive;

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
      noteId: `crdt:${documentId}`,
      onLocalBinaryUpdate: (update) => {
        if (collabHub.state === "Connected") {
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
    });

    classroomHub.on("ParticipantEvicted", (raw) => {
      const p = parseParticipant(raw);
      setParticipants((prev) => prev.filter((x) => x.connectionId !== p.connectionId));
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
        const existingCursors = await collabHub.invoke<unknown[]>("GetActiveCursors", documentId);
        setCursors(existingCursors.map(parseCursor));

        const rawBuffered = await collabHub.invoke<unknown[]>("GetBufferedCrdtUpdates", documentId);
        const bufferedBytes = rawBuffered
          .map(toUint8Array)
          .filter((x): x is Uint8Array => x !== null);

        await yjs.hydrate(
          bufferedBytes,
          article?.markdownContent ?? `# Phòng học ${session.roomCode}\n\nBắt đầu ghi chú chung...`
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

    return () => {
      cancelled = true;
      window.clearInterval(heartbeatTimer);
      void classroomHub.stop();
      void collabHub.stop();
      yjs.destroy();
    };
  }, [accessToken, session.roomCode, documentId, article?.markdownContent]);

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

  async function handleHandRaise() {
    const hub = classroomHubRef.current;
    if (!hub || hub.state !== "Connected" || !user) return;
    await hub.invoke("HandRaise", user.id);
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
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono font-bold text-indigo-700">
              <Radio className="h-3.5 w-3.5" />
              {session.roomCode}
            </span>
            {connected ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                <Wifi className="h-3.5 w-3.5" />
                SignalR MessagePack Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800">
                <WifiOff className="h-3.5 w-3.5" />
                Đang kết nối...
              </span>
            )}
            {spotlight.isSpotlightActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-800">
                <Lock className="h-3.5 w-3.5" />
                Spotlight Active
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 text-xl font-extrabold text-slate-900">{session.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLeader ? (
            <button
              type="button"
              onClick={() => void toggleSpotlight()}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                spotlight.isSpotlightActive
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              {spotlight.isSpotlightActive ? "Tắt Spotlight Mode" : "Bật Spotlight Mode"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleHandRaise()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
            >
              <Hand className="h-4 w-4" />
              Giơ tay phát biểu
            </button>
          )}

          {myCanInteract && !isLeader ? (
            <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              Đang có quyền tương tác (60s)
            </span>
          ) : null}

          <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("stage")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                activeTab === "stage" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Bài giảng &amp; Con trỏ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("crdt")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                activeTab === "crdt" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-600"
              }`}
            >
              Đồng biên tập Yjs CRDT
            </button>
          </div>
        </div>
      </div>

      {connectionError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          Lỗi kết nối Realtime: {connectionError}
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
              className={`relative rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 ${
                isAudienceScrollLocked ? "ring-2 ring-rose-200" : ""
              }`}
            >
              <LiveCursorOverlay
                stageRef={stageRef}
                cursors={cursors}
                floatingMessages={floatingMessages}
              />

              {isLeader && spotlight.isSpotlightActive ? (
                <p className="mb-4 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-medium text-indigo-800">
                  Mẹo Spotlight: Bấm vào bất kỳ khối nội dung nào bên dưới để cuộn đồng bộ màn hình học viên tới khối đó.
                </p>
              ) : isAudienceScrollLocked ? (
                <p className="mb-4 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
                  Giảng viên đang bật Spotlight Mode (đã tắt luồng con trỏ học viên để tối ưu băng thông).
                </p>
              ) : null}

              <RichContentRenderer
                markdown={
                  article?.markdownContent ??
                  `# ${session.title}\n\nPhòng học trực tuyến \`${session.roomCode}\` đã sẵn sàng.`
                }
                serverBlocks={article?.blocks}
              />
            </div>
          ) : (
            <div className="grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 md:grid-cols-2">
              <div className="flex flex-col">
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600">
                  <span>Yjs CRDT Shared Document</span>
                  <span className="font-mono text-[11px] text-emerald-700">
                    Binary lib0 + IndexedDB
                  </span>
                </div>
                <textarea
                  value={crdtText}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCrdtText(next);
                    yjsRef.current?.applyLocalText(next);
                  }}
                  rows={18}
                  className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 outline-none"
                />
              </div>
              <div className="max-h-[460px] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <RichContentRenderer markdown={crdtText} />
              </div>
            </div>
          )}

          {/* Floating Chat Bar */}
          <form
            onSubmit={(e) => void handleSendFloatingChat(e)}
            className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3"
          >
            <MessageCircle className="h-4 w-4 text-indigo-600" />
            <input
              type="text"
              maxLength={500}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Gửi bóng chat ngữ cảnh nổi (tự biến mất sau 8 giây)..."
              className="flex-1 text-xs outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi
            </button>
          </form>
        </div>

        {/* Right Sidebar: Participants & Hand Raises */}
        <aside className="space-y-4 lg:col-span-3">
          {isLeader && handRaises.length > 0 ? (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs">
              <h2 className="flex items-center gap-1.5 font-bold text-amber-900">
                <Hand className="h-4 w-4" />
                Giơ tay phát biểu ({handRaises.length})
              </h2>
              <ul className="mt-2.5 space-y-2">
                {handRaises.map((hr) => (
                  <li
                    key={hr.userId}
                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2"
                  >
                    <span className="font-semibold text-slate-800">{hr.username}</span>
                    <button
                      type="button"
                      onClick={() => void handleGrant60s(hr.userId)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Cấp quyền 60s
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
            <h2 className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-slate-700">
              <Users className="h-4 w-4 text-indigo-600" />
              Thành viên ({participants.length})
            </h2>
            <ul className="mt-3 space-y-2">
              {participants.map((p) => (
                <li
                  key={p.connectionId}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{p.username}</div>
                    <div className="text-[10px] text-slate-500">{p.role}</div>
                  </div>
                  {p.canInteract ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Tương tác
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
