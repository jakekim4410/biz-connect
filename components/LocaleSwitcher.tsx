"use client";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function LocaleSwitcher({ guest = false, onboarding=false }: { onboarding?:boolean; guest?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <>
      <div className="flex items-center text-slate-500 text-sm font-bold">
        <Globe2 className="hidden sm:block mr-1" size={17}/>
        {(["ko", "en"] as const).map(lang => (
          <button key={lang} aria-label={lang === "ko" ? "한국어" : "English"}
            aria-pressed={locale === lang} onClick={() => setLocale(lang)}
            className="min-h-10 px-1.5 sm:px-2 hover:text-blue-700 aria-pressed:text-blue-700">
            {lang.toUpperCase()}
          </button>
        ))}
      </div>
      {guest && <Link href={onboarding?"/welcome":"/login"} className="rounded-[10px] bg-[#194ce2] px-2 sm:px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1039b4]">{onboarding?(locale==="ko"?"내 계정":"Account"):t.common.login}</Link>}
    </>
  );
}
