"use client";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { FlaskConical, Video, ChevronDown } from "lucide-react";
import type { Persona } from "@/lib/practice";

export default function MasterTools({ role, review = false }: { role: Persona | null; review?: boolean }) {
  const ko = useI18n().locale === "ko";
  const t = (a: string, b: string) => (ko ? a : b);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const roles: Record<Persona, string> = {
    SELLER: t("셀러", "Seller"),
    BUYER: t("바이어 · 멘토", "Buyer · mentor"),
    ADMIN: t("테스트 관리자", "Test admin"),
  };
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === "biz-practice-change") location.replace("/");
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  async function run(action: string, next?: Persona) {
    if (busy) return;
    if (
      action === "reset" &&
      !confirm(
        t(
          "테스트 공간의 이력과 진행 중인 테스트 미팅을 모두 초기화할까요? 운영 데이터는 유지됩니다.",
          "Reset all practice data and meetings? Live data stays unchanged.",
        ),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, role: next, path: location.pathname }),
      });
      if (!res.ok) throw Error();
      const { url } = await res.json();
      try {
        localStorage.setItem("biz-practice-change", String(Date.now()));
      } catch {}
      location.replace(url);
    } catch {
      setBusy(false);
      setError(
        t(
          "테스트 공간을 열지 못했습니다. 로그인과 관리자 권한을 확인해 주세요.",
          "Unable to open practice. Check your administrator access.",
        ),
      );
    }
  }
  const btn =
    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-60";
  return (
    <aside
      className="mx-auto w-[92%] max-w-[1200px] pt-3"
      aria-label={t("마스터 테스트", "Master practice")}
    >
      <div
        className={
          "rounded-2xl border px-4 py-3 " +
          (role
            ? "bg-[#081c40] border-[#153465] text-white"
            : "bg-white border-slate-200 text-slate-800")
        }
      >
        <div className="flex items-center flex-wrap gap-2">
          <div className="mr-auto flex items-center gap-2 font-bold text-sm">
            <FlaskConical
              size={17}
              className={role ? "text-teal-300" : "text-blue-700"}
            />
            {role
              ? t("테스트 중", "Practice") + " · " + roles[role]
              : t("마스터 테스트", "Master practice")}
          </div>
          <button
            disabled={busy}
            className={btn + " bg-blue-600 text-white hover:bg-blue-700"}
            onClick={() => run("solo")}
          >
            <Video size={16} />
            {t("혼자 미팅 열기", "Solo meeting")}
          </button>
          <button
            className={
              btn + (role ? " bg-white/10" : " bg-blue-50 text-blue-800")
            }
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
          >
            {role
              ? t("테스트 도구", "Test tools")
              : t("역할 전환", "Switch roles")}
            <ChevronDown size={16} />
          </button>
          {role && !review && (
            <button
              className={btn + " border border-white/40"}
              disabled={busy}
              onClick={() => run("exit")}
            >
              {t("운영 복귀", "Exit practice")}
            </button>
          )}
        </div>
        {(expanded || role) && (
          <>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {(Object.keys(roles) as Persona[]).map((key) => (
                <button
                  key={key}
                  aria-pressed={role === key}
                  disabled={busy}
                  className={
                    btn +
                    (role === key
                      ? " bg-teal-300 text-slate-950"
                      : role
                        ? " bg-white/10"
                        : " bg-slate-100")
                  }
                  onClick={() => run("switch", key)}
                >
                  {roles[key]}
                </button>
              ))}
              <button
                disabled={busy}
                className={btn + " underline underline-offset-4"}
                onClick={() => run("meeting")}
              >
                {t("매칭된 미팅 열기", "Open matched meeting")}
              </button>
              {role && expanded && (
                <>
                  <a className={btn} href="/register?method=email">
                    {t("가입 테스트", "Test signup")}
                  </a>
                  <a className={btn} href="/hub">
                    {t("내 활동", "Hub")}
                  </a>
                  <button
                    disabled={busy}
                    className={btn}
                    onClick={() => run("payment")}
                  >
                    {t("19,900원 모의 결제", "Simulate payment")}
                  </button>
                  {!review && <button
                    disabled={busy}
                    className={btn + " text-rose-200"}
                    onClick={() => run("reset")}
                  >
                    {t("테스트 초기화", "Reset practice")}
                  </button>}
                </>
              )}
            </div>
            <p
              className={
                "mt-2 text-xs leading-5 " +
                (role ? "text-slate-300" : "text-slate-600")
              }
            >
              {t(
                "가상 회원으로 매칭·채팅·초대·일지를 테스트합니다. 전환은 이 브라우저의 모든 탭에 적용됩니다. AI와 결제는 모의 실행이며 실제 회원에게 알림이 가지 않습니다.",
                "Test matching, chat, invites and journals with sample members. Switching affects all tabs. AI and payments are simulated. No live member notifications.",
              )}
            </p>
            {role && expanded && (
              <p className="mt-1 text-xs text-teal-200">
                {t(
                  "셀러로 신청한 뒤 바이어로 전환해 승인하세요. 즉석 미팅에는 다른 테스트 역할을 바로 초대할 수 있습니다.",
                  "Apply as seller, then approve as buyer. Invite another practice role to a solo meeting.",
                )}
              </p>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </aside>
  );
}
