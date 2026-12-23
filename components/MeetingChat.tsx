"use client";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { Send, RefreshCw, ChevronDown } from "lucide-react";

import { useI18n } from "@/lib/i18n";
type Pending = {
  clientId: string;
  content: string;
  createdAt: string;
  failed?: boolean;
};
export default function MeetingChat({ meetingId, currentUser, meeting }: any) {
  const isEn = useI18n().locale === "en";
  const uid = Number(currentUser.id);
  const [last, setLast] = useState(0);
  const [saved, setSaved] = useState<any[]>([]);
  const [queue, setQueue] = useState<Pending[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(true);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const atBottom = useRef(true);
  const refresh = useRef(() => {});
  const ack = useRef(0);
  const messages = useMemo(() => {
    const seen = new Set(
      saved.filter((m) => m.senderId === uid).map((m) => m.clientId),
    );
    return [
      ...saved,
      ...queue
        .filter((m) => !seen.has(m.clientId))
        .map((m) => ({
          ...m,
          id: m.clientId,
          senderId: uid,
          sender: currentUser,
          pending: true,
        })),
    ];
  }, [saved, queue, uid, currentUser]);
  function scrollToBottom() {
    const box = scrollContainerRef.current;
    if (box) box.scrollTop = box.scrollHeight;
    atBottom.current = true;
    setIsAtBottom(true);
    setHasNewMessage(false);
  }
  function handleScroll(e: React.UIEvent<HTMLDivElement>) {
    const box = e.currentTarget;
    atBottom.current =
      box.scrollHeight - box.scrollTop <= box.clientHeight + 24;
    setIsAtBottom(atBottom.current);
    if (atBottom.current) setHasNewMessage(false);
  }
  useEffect(() => {
    if (atBottom.current) scrollToBottom();
  }, [messages.length, loading]);
  useEffect(() => {
    let dead = false,
      busy = false,
      timer: number,
      cursor = 0,
      failures = 0,
      quiet = 0;
    async function poll() {
      clearTimeout(timer);
      if (dead || busy || document.hidden) return;
      busy = true;
      try {
        const r = await fetch(
          "/api/messages?meetingId=" + meetingId + "&after=" + cursor,
          { cache: "no-store", signal: AbortSignal.timeout(8000) },
        );
        if (!r.ok) throw Error();
        const rows = await r.json();
        if (dead) return;
        failures = 0;
        setConnected(true);
        if (rows.length) {
          cursor = rows[rows.length - 1].id;
          if (rows.some((row: { senderId: number }) => row.senderId !== uid))
            setLast(cursor);
          quiet = 0;
          if (!atBottom.current) setHasNewMessage(true);
          setSaved((prev) =>
            [
              ...new Map([...prev, ...rows].map((m) => [m.id, m])).values(),
            ].sort((a, b) => a.id - b.id),
          );
        } else quiet++;
      } catch {
        if (!dead) {
          failures++;
          setConnected(false);
        }
      } finally {
        busy = false;
        if (!dead) {
          setLoading(false);
          timer = window.setTimeout(
            poll,
            failures
              ? Math.min(8000, 1000 * 2 ** failures)
              : quiet > 45
                ? 3000
                : 1000,
          );
        }
      }
    }
    function wake() {
      quiet = 0;
      void poll();
    }
    function offline() {
      setConnected(false);
    }
    refresh.current = wake;
    wake();
    window.addEventListener("chatRefresh", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", wake);
    return () => {
      dead = true;
      clearTimeout(timer);
      window.removeEventListener("chatRefresh", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [meetingId, uid]);

  useEffect(() => {
    if (!last || !isAtBottom || loading) return;
    let dead = false,
      timer: number;
    async function read() {
      if (dead || document.hidden || !atBottom.current || ack.current >= last)
        return;
      try {
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ meetingId, readThrough: last }),
          keepalive: true,
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw Error();
        ack.current = Math.max(last, ack.current);
        window.dispatchEvent(new Event("messagesRead"));
      } catch {
        if (!dead) timer = window.setTimeout(read, 3000);
      }
    }
    void read();
    document.addEventListener("visibilitychange", read);
    return () => {
      dead = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", read);
    };
  }, [last, isAtBottom, loading, meetingId]);
  const head = queue[0];
  useEffect(() => {
    if (!head || head.failed) return;
    let dead = false,
      timer: number,
      attempts = 0,
      running = false;
    async function send() {
      if (dead || running) return;
      running = true;
      clearTimeout(timer);
      let retry = true;
      try {
        if (!navigator.onLine) throw Error();
        const res = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            meetingId,
            content: head.content,
            clientId: head.clientId,
          }),
          signal: AbortSignal.timeout(8000),
        });
        retry = res.status >= 500;
        if (!res.ok) throw Error();
        retry = true;
        const msg = await res.json();
        if (dead) return;
        setSaved((prev) =>
          prev.some((m) => m.id === msg.id)
            ? prev
            : [...prev, msg].sort((a, b) => a.id - b.id),
        );
        setQueue((prev) => prev.slice(1));
        setConnected(true);
        refresh.current();
      } catch {
        if (dead) return;
        setConnected(false);
        if (retry && (!navigator.onLine || ++attempts < 4))
          timer = window.setTimeout(send, Math.min(5000, 1000 * 2 ** attempts));
        else
          setQueue((prev) =>
            prev.map((m) => (m === head ? { ...m, failed: true } : m)),
          );
      } finally {
        running = false;
      }
    }
    void send();
    window.addEventListener("online", send);
    return () => {
      dead = true;
      clearTimeout(timer);
      window.removeEventListener("online", send);
    };
  }, [head, meetingId]);
  useEffect(() => {
    if (!queue.length) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [queue.length]);
  function handleSend(e: React.SyntheticEvent) {
    e.preventDefault();
    const content = input.trim();
    if (!content || head?.failed) return;
    setQueue((prev) => [
      ...prev,
      {
        content,
        clientId: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      },
    ]);
    setInput("");
    scrollToBottom();
  }
  const displayCompanyName = (entity: any) => {
    if (!entity) return "-";
    return isEn && entity.companyNameEn
      ? entity.companyNameEn
      : entity.companyName || "-";
  };

  // 메시지 그룹화 및 날짜 구분 로직
  const groupedMessages = useMemo(() => {
    return messages.map((msg, index) => {
      const prevMsg = messages[index - 1];
      const prevDate = prevMsg ? new Date(prevMsg.createdAt) : null;
      const currDate = new Date(msg.createdAt);

      const isSameDay =
        prevDate &&
        prevDate.getFullYear() === currDate.getFullYear() &&
        prevDate.getMonth() === currDate.getMonth() &&
        prevDate.getDate() === currDate.getDate();

      const isSameSender = prevMsg && prevMsg.senderId === msg.senderId;
      const prevTime = prevDate ? prevDate.getTime() : 0;
      const currTime = currDate.getTime();
      const isWithinTime = currTime - prevTime < 1000 * 60 * 5; // 5분 이내

      return {
        ...msg,
        isGrouped: isSameSender && isWithinTime && isSameDay,
        showDateSeparator: !isSameDay,
        msgDate: currDate,
      };
    });
  }, [messages]);

  const formatTime = (date: Date) => {
    try {
      return date.toLocaleTimeString(isEn ? "en-US" : "ko-KR", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    } catch (e) {
      return "";
    }
  };

  const formatDateLabel = (date: Date) => {
    try {
      return date.toLocaleDateString(isEn ? "en-US" : "ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long",
      });
    } catch (e) {
      return "";
    }
  };

  if (loading)
    return (
      <div className="h-[min(500px,50dvh)] flex items-center justify-center bg-slate-50/50 rounded-[32px] border border-slate-100 italic font-bold text-slate-300">
        <RefreshCw className="animate-spin mr-2" size={18} />{" "}
        {isEn ? "Loading..." : "불러오는 중..."}
      </div>
    );

  return (
    <div className="flex flex-col h-[min(600px,calc(90dvh-140px))] min-h-[190px] bg-white rounded-[32px] overflow-hidden shadow-2xl border border-slate-100 flex-1 relative group/chat transition-all duration-500 hover:shadow-indigo-100/50">
      {/* 헤더 */}
      <div className="px-6 py-4 bg-white/80 backdrop-blur-md border-b border-slate-50 flex justify-between items-center z-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500 shadow-inner">
            <Send size={14} className="rotate-[-20deg]" />
          </div>
          <div>
            <h4 className="text-[13px] font-black text-slate-800 tracking-tight">
              {isEn ? "Match Connect" : "미팅 다이렉트 챗"}
              {meeting?.pic && (
                <span className="ml-2 text-[10px] font-black text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded-md border border-indigo-100 uppercase">
                  PIC:{" "}
                  {isEn && meeting.pic.nameEn
                    ? meeting.pic.nameEn
                    : meeting.pic.name}
                </span>
              )}
            </h4>
            <div className="flex items-center gap-1.5">
              <div
                className={
                  connected
                    ? "size-2 rounded-full bg-emerald-500"
                    : "size-2 rounded-full bg-amber-500"
                }
              ></div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">
                {connected
                  ? isEn
                    ? "Connected"
                    : "연결됨"
                  : isEn
                    ? "Reconnecting…"
                    : "다시 연결 중…"}
                {meeting?.buyer && meeting?.seller && (
                  <span className="ml-1 opacity-60">
                    ({displayCompanyName(meeting.buyer)} ↔{" "}
                    {displayCompanyName(meeting.seller)})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={() => refresh.current()}
          className="p-2.5 text-slate-400 hover:bg-slate-50 rounded-xl transition-all active:scale-95"
          title={isEn ? "Refresh" : "새로고침"}
        >
          <RefreshCw size={14} className={queue.length ? "animate-spin" : ""} />
        </button>
      </div>

      {/* 메시지 영역 */}
      <div
        ref={scrollContainerRef}
        role="log"
        data-chat={meetingId}
        data-bottom={isAtBottom}
        data-pending={queue.length}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-6 py-6 space-y-1 custom-scrollbar  bg-slate-50/30"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-4 opacity-50">
            <div className="w-16 h-16 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-300">
              <Send size={28} className="translate-x-1" />
            </div>
            <div className="text-center">
              <p className="text-sm font-black">
                {isEn ? "Start a conversation" : "대화를 시작해보세요"}
              </p>
              <p className="text-[11px] font-bold mt-1">
                {isEn
                  ? "Only meeting participants can view this chat"
                  : "해당 미팅 참여자만 대화를 볼 수 있습니다"}
              </p>
            </div>
          </div>
        ) : (
          groupedMessages.map((msg: any, i) => {
            const isMe = msg.senderId === currentUser?.id;
            const senderName = isEn
              ? msg.sender.nameEn || msg.sender.name
              : msg.sender.name;
            const showMetadata = !msg.isGrouped;
            const msgDate = msg.msgDate;

            return (
              <React.Fragment key={msg.id}>
                {/* 날짜 구분선 */}
                {msg.showDateSeparator && (
                  <div className="flex items-center justify-center my-8">
                    <div className="flex-1 h-[1px] bg-slate-100"></div>
                    <div className="px-4 py-1.5 bg-slate-100/50 rounded-full text-[10px] font-black text-slate-400 uppercase tracking-widest mx-4">
                      {formatDateLabel(msgDate)}
                    </div>
                    <div className="flex-1 h-[1px] bg-slate-100"></div>
                  </div>
                )}

                <div
                  className={`flex flex-col ${showMetadata ? "mt-5" : "mt-0.5"} ${isMe ? "items-end" : "items-start"}`}
                >
                  {/* 발신자 정보 (그룹화 안된 경우에만) */}
                  {showMetadata && !isMe && (
                    <div className="flex items-center gap-2 mb-1.5 ml-1">
                      <div className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0 font-black text-[10px] text-indigo-600 shadow-sm uppercase">
                        {msg.sender.companyName?.[0] || "S"}
                      </div>
                      <span className="text-[11px] font-black text-slate-600">
                        {msg.sender.companyName}{" "}
                        <span className="text-slate-400 font-bold opacity-70">
                          · {senderName}
                        </span>
                      </span>
                    </div>
                  )}

                  {/* 메시지 본문 */}
                  <div
                    className={`group relative max-w-[85%] flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
                  >
                    <div
                      className={`whitespace-pre-wrap [overflow-wrap:anywhere] min-w-0 px-4 py-2.5 rounded-[20px] text-[13px] font-bold leading-relaxed shadow-sm transition-all duration-300 ${
                        isMe
                          ? "bg-indigo-600 text-white rounded-tr-[4px] hover:shadow-lg hover:shadow-indigo-200"
                          : "bg-white text-slate-700 border border-slate-100 rounded-tl-[4px] hover:shadow-md hover:border-slate-200"
                      } ${msg.isGrouped && !isMe ? "rounded-tl-[20px]" : ""} ${msg.isGrouped && isMe ? "rounded-tr-[20px]" : ""}`}
                    >
                      {msg.content}
                    </div>

                    <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap mb-1 opacity-100 min-w-fit">
                      {msg.pending
                        ? msg.failed
                          ? isEn
                            ? "Failed"
                            : "전송 실패"
                          : isEn
                            ? "Sending…"
                            : "전송 중"
                        : formatTime(msgDate)}
                    </span>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div className="h-4" />
      </div>

      {/* 새 메시지 알림 토스트 (스크롤 위로 올렸을 때만) */}
      {hasNewMessage && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-2.5 bg-slate-900 text-white rounded-full text-[11px] font-black shadow-2xl flex items-center gap-2 z-20 hover:bg-indigo-600 transition-colors"
        >
          <ChevronDown size={14} />
          {isEn ? "New Message Below" : "새로 도착한 메시지"}
        </button>
      )}

      {/* 입력창 */}
      {head?.failed && (
        <div role="alert" className="text-sm p-2 text-red-800">
          {isEn ? "Sending paused" : "전송이 중단됐습니다"}{" "}
          <button
            className="underline"
            onClick={() =>
              setQueue((prev) => [{ ...head, failed: false }, ...prev.slice(1)])
            }
          >
            {isEn ? "Retry" : "다시 보내기"}
          </button>{" "}
          ·{" "}
          <button onClick={() => setQueue((prev) => prev.slice(1))}>
            {isEn ? "Discard" : "삭제"}
          </button>
        </div>
      )}
      <form
        onSubmit={handleSend}
        className="p-4 bg-white border-t border-slate-50 z-10 shrink-0"
      >
        <div className="relative flex items-end gap-2 bg-slate-50 p-1.5 rounded-[24px] border border-slate-100 focus-within:bg-white focus-within:border-indigo-200 focus-within:ring-4 focus-within:ring-indigo-50 transition-all duration-300">
          <textarea
            maxLength={4000}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing &&
                e.keyCode !== 229
              ) {
                e.preventDefault();
                handleSend(e as any);
              }
            }}
            placeholder={
              isEn
                ? "Type a secret match message..."
                : "매칭 메시지를 입력하세요..."
            }
            className="min-w-0 flex-1 bg-transparent border-none focus:ring-0 px-4 py-3 text-[13px] font-bold text-slate-800 outline-none resize-none max-h-32 custom-scrollbar placeholder:text-slate-400"
          />
          <button
            disabled={!input.trim() || head?.failed}
            aria-label={isEn ? "Send" : "전송"}
            className="w-11 h-11 bg-indigo-600 text-white rounded-full shadow-lg shadow-indigo-100 hover:bg-slate-900 disabled:opacity-30 disabled:hover:bg-indigo-600 flex items-center justify-center shrink-0 transition-all duration-300 active:scale-90"
          >
            {queue.length ? (
              <RefreshCw size={16} className="animate-spin" />
            ) : (
              <Send size={18} className="translate-x-0.5 -translate-y-0.5" />
            )}
          </button>
        </div>
      </form>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
}
