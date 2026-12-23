"use client";
import { useI18n } from "@/lib/i18n";

export default function NavUserInfo({ user }: any) {
  const { locale } = useI18n();
  return (
    <div className="member-identity hidden md:flex">
      <span className="text-sm font-semibold">
        <span className="mr-2">{user.companyName}</span>
        {user.name}{locale === "ko" ? "님" : ""}
      </span>
    </div>
  );
}