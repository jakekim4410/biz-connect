"use client";
import { useEffect, useRef, useState } from "react";
import { PhoneOff, Video, Volume2, VolumeX } from "lucide-react";
import type { Kind } from "@/lib/noticeText";
export type Notice = {
  id: number;
  kind: Kind;
  meetingId?: number;
  host?: string;
  company?: string;
  time: string;
  url: string;
  read: boolean;
  active?: boolean;
  later?: boolean;
  missed?: boolean;
  declined?: boolean;
  accepted?: boolean;
  expires?: string;
  start?: string;
};
export const invitation = (n: Notice) =>
  n.kind === "instant" || n.kind === "invitation";
export const missed = (n: Notice, now: number) =>
  n.missed ||
  (!n.later && !n.accepted && !n.declined && now - Date.parse(n.time) >= 45000);
type Props = {
  ko: boolean;
  n: Notice;
  busy: boolean;
  respond: (n: Notice, action: "accept" | "decline") => void;
};

export function useBellAudio(enabled: boolean) {
  const [audio, setAudio] = useState<AudioContext>();
  useEffect(() => {
    if (!enabled || !window.AudioContext) return;
    let ctx: AudioContext | undefined,
      disposed = false;
    function unlock() {
      try {
        ctx ??= new AudioContext();
        const active = ctx;
        void active
          .resume()
          .then(() => {
            if (!disposed) setAudio(active);
          })
          .catch(() => {});
      } catch {}
    }
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      disposed = true;
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      void ctx?.close();
    };
  }, [enabled]);
  return audio;
}

export function IncomingCall({
  ko,
  n,
  busy,
  respond,
  audio,
  error,
  dismiss,
}: Props & { audio?: AudioContext; error: string; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mute, setMute] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (mute || !audio) return;
    const bus = audio.createGain();
    bus.connect(audio.destination);
    function ring() {
      if (!audio || audio.state !== "running" || document.hidden) return;
      [660, 880, 990].forEach((hz, i) => {
        const tone = audio.createOscillator(),
          env = audio.createGain(),
          at = audio.currentTime + i * 0.17;
        tone.frequency.value = hz;
        env.gain.setValueAtTime(0, at);
        env.gain.linearRampToValueAtTime(0.09, at + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
        tone.connect(env).connect(bus);
        tone.start(at);
        tone.stop(at + 0.43);
      });
    }
    ring();
    const timer = setInterval(ring, 3500);
    return () => {
      clearInterval(timer);
      bus.disconnect();
    };
  }, [audio, mute]);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="call-title"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      className="m-auto w-[min(92vw,400px)] max-h-[92dvh] overflow-auto rounded-3xl bg-[#10104b] text-white shadow-2xl backdrop:bg-[#030d2e]/65 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 text-center">
        <div className="flex items-center justify-between">
          <strong>BizConnect</strong>
          <button
            className="flex items-center gap-2 text-xs rounded-full bg-white/10 px-3 min-h-10"
            onClick={() => setMute(!mute)}
          >
            {mute ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {mute
              ? ko
                ? "벨소리 켜기"
                : "Unmute"
              : ko
                ? "벨소리 끄기"
                : "Mute ring"}
          </button>
        </div>
        <div className="relative mx-auto mt-6 mb-5 grid size-20 place-items-center rounded-full bg-teal-300/15 text-teal-200">
          <span className="absolute inset-1 rounded-full border border-teal-300/50 motion-safe:animate-ping" />
          <Video size={34} />
        </div>
        <div className="text-teal-200 text-sm font-bold">
          {ko ? "화상 미팅 초대" : "Incoming video meeting"}
        </div>
        <h2 id="call-title" className="text-2xl font-bold mt-3 break-words">
          {n.host || "BizConnect"}
        </h2>
        <p className="text-slate-200 mt-1 break-words">{n.company}</p>
        <p className="my-5 text-xs text-slate-300">
          {ko
            ? "수락 후 카메라와 마이크를 선택하세요."
            : "Choose your camera and mic before joining."}
        </p>
        {error && (
          <p role="alert" className="text-rose-200 mb-3">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 font-bold">
          <button
            disabled={busy}
            className="rounded-xl bg-rose-600 flex items-center justify-center gap-2 py-4"
            onClick={() => respond(n, "decline")}
          >
            <PhoneOff size={19} />
            {ko ? "거절" : "Decline"}
          </button>
          <a
            href={n.url}
            onClick={(e) => {
              e.preventDefault();
              respond(n, "accept");
            }}
            className="rounded-xl bg-[#baff49] text-[#10104b] flex items-center justify-center gap-2 py-4"
          >
            <Video size={19} />
            {ko ? "수락" : "Accept"}
          </a>
        </div>
      </div>
    </dialog>
  );
}
export function CallRecord({
  n,
  ko,
  busy,
  respond,
  now,
  read,
}: Props & { now: number; read: (id: number) => void }) {
  return (
    <div className="border-b border-slate-100 py-3 text-sm">
      <div className="flex items-center gap-2">
        <Video size={17} className="text-blue-700" />
        <strong className={missed(n, now) ? "text-rose-700" : "text-[#101458]"}>
          {n.declined
            ? ko
              ? "거절한 초대"
              : "Declined"
            : n.accepted
              ? ko
                ? "수락한 초대"
                : "Accepted"
              : missed(n, now)
                ? ko
                  ? "부재중 미팅"
                  : "Missed call"
                : n.later
                  ? ko
                    ? "예약 미팅 초대"
                    : "Scheduled invitation"
                  : ko
                    ? "화상 미팅 초대"
                    : "Video invitation"}
        </strong>
        {!n.read && <span className="size-2 bg-blue-600 rounded-full" />}
      </div>
      {n.host && (
        <p className="mt-1 break-words">
          {[n.host, n.company].filter(Boolean).join(" · ")}
        </p>
      )}
      <time className="block text-xs text-slate-500 mt-1">
        {new Date(n.later && n.start ? n.start : n.time).toLocaleString(
          ko ? "ko-KR" : "en-US",
        )}
      </time>
      {n.active ? (
        <div className="flex gap-4 mt-2">
          <a
            className="font-bold text-blue-700 py-2"
            href={n.url}
            onClick={(e) => {
              if (n.later) {
                void read(n.id);
              } else if (!n.accepted) {
                e.preventDefault();
                respond(n, "accept");
              }
            }}
          >
            {n.later
              ? ko
                ? "일정 보기"
                : "View meeting"
              : ko
                ? "참여하기"
                : "Join meeting"}
          </a>
          {!n.accepted && (
            <button
              className="py-2 text-rose-700"
              disabled={busy}
              onClick={() => respond(n, "decline")}
            >
              {ko ? "거절" : "Decline"}
            </button>
          )}
        </div>
      ) : !n.read ? (
        <button className="text-blue-700 py-2" onClick={() => read(n.id)}>
          {ko ? "읽음 처리" : "Mark read"}
        </button>
      ) : null}
    </div>
  );
}
