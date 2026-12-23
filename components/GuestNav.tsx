"use client";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
export default function GuestNav() {
  const { locale } = useI18n();
  const ko = locale === "ko";
  return (
    <div className="hidden md:flex gap-3 lg:gap-8 text-xs lg:text-sm whitespace-nowrap font-semibold text-slate-600 ml-3 lg:ml-10 mr-auto">
      <Link className="hidden lg:block hover:text-blue-700" href="/#uses">
        {ko ? "활용 사례" : "Use cases"}
      </Link>
      <Link className="hover:text-blue-700" href="/#guide">
        {ko ? "이용 방법" : "How it works"}
      </Link>
      <Link className="hover:text-blue-700" href="/#partners">
        {ko ? "파트너 매칭" : "Find partners"}
      </Link>
      <Link className="hover:text-blue-700" href="/#faq">
        {ko ? "자주 묻는 질문" : "FAQ"}
      </Link>
    </div>
  );
}
