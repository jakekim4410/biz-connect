"use client";
import { getProviders, signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";

export default function SocialButtons({ role }: { role?: string | null }) {
  const { locale } = useI18n();
  const [enabled, setEnabled] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void getProviders()
      .catch(() => null)
      .then((data) =>
        setEnabled(
          Object.keys(data ?? {}).filter((id) =>
            ["google", "naver"].includes(id),
          ),
        ),
      );
  }, []);
  if (enabled === null)
    return (
      <div
        aria-busy="true"
        className="mb-5 grid gap-2 border-b border-slate-200 pb-5"
      >
        <div className="h-12 rounded-xl bg-slate-100" />
        <div className="h-12 rounded-xl bg-slate-100" />
      </div>
    );
  if (!enabled.length) return null;
  return (
    <div className="mb-5 grid gap-2 border-b border-slate-200 pb-5">
      {enabled.map((id) => {
        const label =
          id === "google" ? "Google" : locale === "ko" ? "네이버" : "NAVER";
        return (
          <button
            key={id}
            type="button"
            disabled={busy}
            className={`min-h-12 py-3 text-sm font-bold rounded-xl border ${id === "google" ? "border-slate-300 hover:bg-slate-50" : "bg-[#03c75a] text-slate-950 border-transparent hover:brightness-95"}`}
            onClick={async () => {
              setBusy(true);
              try {
                try {
                  sessionStorage.setItem("signup-role", role ?? "");
                } catch {
                  /* Storage is optional */
                }
                await signIn(id, { callbackUrl: "/" });
              } finally {
                setBusy(false);
              }
            }}
          >
            {locale === "ko" ? label + "로 계속하기" : "Continue with " + label}
          </button>
        );
      })}
    </div>
  );
}
