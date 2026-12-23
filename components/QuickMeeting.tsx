"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { Video, History, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";
type Recent = {
  id: number;
  hostId: number;
  host: { name: string };
  createdAt: string;
  expiresAt: string;
  endedAt: string | null;
  submittedAt: string | null;
};
export default function QuickMeeting() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(localStorage.getItem("hide-presence") !== "yes");
  }, []);
  async function toggle() {
    const next = !visible;
    localStorage.setItem("hide-presence", next ? "no" : "yes");
    setVisible(next);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sync: true, visible: next }),
      });
      if (!res.ok) throw Error();
      window.dispatchEvent(new Event("presence-change"));
    } catch {
      setError(
        ko
          ? "접속 표시를 갱신하지 못했습니다."
          : "Could not change visibility.",
      );
    }
  }
  const router = useRouter(),
    path = usePathname(),
    ko = useI18n().locale === "ko";
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [list, setList] = useState<Recent[] | null>(null);
  if (!["/admin", "/hub", "/buyer", "/seller", "/profile"].includes(path))
    return null;
  async function go(action: string) {
    if (action === "list" && list) {
      setList(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/instant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw Error(String(r.status));
      const data = await r.json();
      if (action === "create") {
        router.push("/instant/" + data.id);
        return;
      }
      setList(data.rooms);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "403"
          ? ko
            ? "회원 승인 후 이용 가능합니다."
            : "Account approval required."
          : ko
            ? "미팅을 열 수 없습니다. 잠시 후 다시 시도하세요."
            : "Meeting unavailable. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="meeting-tools bg-white border-b border-slate-200 text-slate-900">
      <div className="mx-auto w-[92%] max-w-[1200px] py-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={busy}
            onClick={() => go("create")}
            className="inline-flex gap-2 items-center rounded-lg px-4 py-3 text-sm bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:opacity-60"
          >
            <Video size={18} />
            {busy
              ? ko
                ? "확인 중…"
                : "Loading…"
              : ko
                ? "지금 미팅 열기"
                : "Meet now"}
          </button>
          <span className="hidden md:block text-sm text-slate-600 ml-2">
            {ko
              ? "예약 없이 60분 · 접속 중인 회원을 바로 초대하세요."
              : "60 minutes · Invite online members without booking."}
          </span>
          <button
            type="button"
            disabled={busy}
            aria-expanded={!!list}
            className="inline-flex ml-auto items-center gap-1.5 py-3 text-sm font-semibold"
            onClick={() => go("list")}
          >
            <History size={16} />
            {ko ? "내 즉석 미팅" : "My calls"}
          </button>
        </div>
        {list && (
          <label className="flex items-center gap-2 text-sm py-3">
            <input type="checkbox" checked={visible} onChange={toggle} />
            {ko
              ? "이 브라우저에서 접속 표시 · 미팅 개설자에게 이름과 회사 공개"
              : "Show my name and company to meeting hosts when online in this browser"}
          </label>
        )}
        {error && (
          <p role="alert" className="text-rose-700 text-sm">
            {error}
          </p>
        )}
        {list && (
          <div className="max-h-64 overflow-auto text-sm">
            {!list.length && (
              <p className="py-4">
                {ko ? "아직 즉석 미팅이 없습니다." : "No instant meetings yet."}
              </p>
            )}
            {list.map((r) => (
              <Link
                key={r.id}
                className="flex flex-wrap items-center gap-2 border-t border-slate-100 py-3"
                href={"/instant/" + r.id}
              >
                {r.host.name} ·{" "}
                {new Date(r.createdAt).toLocaleString(ko ? "ko-KR" : "en-US")}
                <span className="ml-auto text-blue-700">
                  {r.endedAt || Date.parse(r.expiresAt) <= Date.now()
                    ? r.submittedAt
                      ? ko
                        ? "제출한 일지"
                        : "Submitted"
                      : ko
                        ? "일지 작성"
                        : "Journal"
                    : ko
                      ? "입장"
                      : "Join"}
                </span>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
