"use client";
import Image from "next/image";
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
            className="relative flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-10 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60"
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
            <Image
              src={id === "google" ? "/auth/google.svg" : "/auth/naver.png"}
              alt=""
              unoptimized
              width={id === "google" ? 20 : 26}
              height={id === "google" ? 20 : 26}
              className={id === "google" ? "absolute left-4" : "absolute left-[13px]"}
            />
            {locale === "ko" ? label + "로 계속하기" : "Continue with " + label}
          </button>
        );
      })}
    </div>
  );
}
