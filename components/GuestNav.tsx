"use client";
import Link from "next/link";
import { Menu } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function GuestNav() {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const links = [
    ["guide", ko ? "이용 방법" : "How it works"],
    ["uses", ko ? "활용 사례" : "Use cases"],
    ["partners", ko ? "파트너 매칭" : "Find partners"],
    ["faq", ko ? "자주 묻는 질문" : "FAQ"],
  ];
  return (
    <div className="guest-menu">
      <button
        type="button"
        aria-label={ko ? "메뉴" : "Menu"}
        popoverTarget="guest-sections"
      >
        <Menu size={20} />
      </button>
      <div id="guest-sections" popover="auto">
        {links.map(([id, label]) => (
          <Link
            key={id}
            href={"/#" + id}
            onClick={(e) => e.currentTarget.parentElement?.hidePopover()}
          >
            {label}
          </Link>
        ))}
      </div>
      <div className="guest-desktop">
        {links.map(([id, label]) => (
          <Link key={id} href={"/#" + id}>
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
