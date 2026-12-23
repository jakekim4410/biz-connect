"use client";

import { useRef, type ReactNode } from "react";

import { useI18n } from "@/lib/i18n";
import { ArrowUpRight, Plus } from "lucide-react";
type Item = {
  id: string;
  icon: ReactNode;
  label: string;
  count: number | null;
  alertCount?: string | null;
};

export default function DashboardNav({
  items,
  active,
  onSelect,
  children,
}: {
  children?: ReactNode;
  items: Item[];
  active: string | null;
  onSelect: (id: string) => void;
}) {
  const { locale } = useI18n();
  const en = locale === "en";
  const nav = useRef<HTMLElement>(null);
  const groups = [
    {
      name: en ? "Discover" : "파트너 찾기",
      ids: ["directory", "available", "available-seller-slots"],
      links: [["/hub", en ? "Suggested partners" : "추천 파트너"]],
    },
    {
      name: en ? "Requests" : "미팅 요청",
      ids: ["pending", "direct", "received-requests", "rejected"],
      links: [["/hub?view=offers", en ? "Time proposals" : "일정 조율"]],
    },
    {
      name: en ? "Schedule" : "내 일정",
      ids: ["confirmed", "my-slots", "generator", "slot-generator"],
      links: [["/hub?view=results", en ? "Follow-up" : "후속 관리"]],
    },
    {
      name: en ? "Account" : "내 정보",
      ids: ["profile", "team", "analytics"],
      links: [],
    },
  ];
  const current = groups.find((g) => g.ids.includes(active ?? "")) ?? groups[0];
  const create = items.find(
    (i) => i.id === "generator" || i.id === "slot-generator",
  );
  function choose(id: string) {
    onSelect(id);
    nav.current?.scrollIntoView({ block: "start" });
  }
  return (
    <nav
      ref={nav}
      aria-label={en ? "Workspace" : "업무 메뉴"}
      className="work-menu sticky top-16 z-40 bg-white"
    >
      <div className="work-primary">
        {groups.map((group) => {
          const sections = items.filter((i) => group.ids.includes(i.id));
          const unread = sections.some((i) => i.alertCount);
          const first = sections.find((i) => i.alertCount) ?? sections[0];
          return (
            <button
              key={group.name}
              type="button"
              aria-pressed={current === group && active !== create?.id}
              onClick={() => {
                if (first && (current !== group || active === create?.id))
                  choose(first.id);
              }}
            >
              <span className="relative">
                {group.name}
                {unread && (
                  <span
                    aria-label={en ? "New" : "새 소식"}
                    className="absolute -top-1 -right-1 size-1.5 rounded-full bg-rose-500"
                  />
                )}
              </span>
            </button>
          );
        })}
        {create && (
          <button
            type="button"
            onClick={() => choose(create.id)}
            aria-pressed={active === create.id}
            className="work-add"
          >
            <Plus size={18} />
            {en ? "Add time" : "시간 등록"}
          </button>
        )}
      </div>
      <div className="work-actions">
        {current.ids.map((id) => {
          const item = items.find((i) => i.id === id);
          if (!item || item === create) return null;
          const badge = item.alertCount || item.count;
          return (
            <button
              key={id}
              type="button"
              aria-current={id === active ? "page" : undefined}
              onClick={() => choose(id)}
            >
              {item.label}
              {!!badge && (
                <span
                  className={
                    item.alertCount ? "text-rose-600" : "text-slate-500"
                  }
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
        {current === groups[2] && items.some((i) => i.id === "directory") && (
          <button type="button" onClick={() => choose("pending")}>
            {en ? "My availability" : "내가 등록한 시간"}
          </button>
        )}
        {current === groups[3] && children}
        {current.links.map(([href, label]) => (
          <a key={href} href={href}>
            {label}
            <ArrowUpRight size={14} />
          </a>
        ))}
      </div>
    </nav>
  );
}
