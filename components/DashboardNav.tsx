"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";

import { useI18n } from "@/lib/i18n";
import { LayoutGrid, ChevronDown } from "lucide-react";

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
  const [expanded, setExpanded] = useState(false);
  const { locale } = useI18n();
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = strip.current;
    const button = container?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (container && button) {
      container.scrollLeft =
        button.offsetLeft - (container.clientWidth - button.offsetWidth) / 2;
    }
  }, [active, expanded]);

  return (
    <header className="dash-strip sticky top-16 z-40 bg-white border border-slate-200 rounded-2xl shadow-sm mb-5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="md:hidden flex items-center gap-2 w-full px-4 pt-3 pb-1 text-sm font-semibold text-blue-800"
      >
        <LayoutGrid size={16} />
        {locale === "en" ? "All sections" : "전체 메뉴"}
        <ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
      </button>
      <div
        data-expanded={expanded}
        ref={strip}
        className="relative flex overflow-x-auto snap-x gap-1 p-2 [scrollbar-width:thin]"
      >
        {items.map(({ id, label, icon, count, alertCount }) => (
          <button
            key={id}
            type="button"
            aria-pressed={active === id}
            onClick={() => {
              setExpanded(false);
              onSelect(id);
              window.scrollTo({ top: 0 });
            }}
            className="snap-center flex flex-col flex-1 items-center justify-center whitespace-nowrap gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold text-slate-600 hover:bg-blue-50 aria-pressed:bg-[#101458] aria-pressed:text-white"
          >
            <span className="relative [&>svg]:size-5">
              {icon}
              {alertCount && (
                <span className="absolute -top-1.5 -right-5 min-w-4 rounded-full px-1 text-[11px] font-bold text-white bg-rose-600">
                  {alertCount}
                </span>
              )}
            </span>
            <span>
              {label}
              {count !== null && (
                <span className="ml-1 tabular-nums">({count})</span>
              )}
            </span>
          </button>
        ))}
        {children}
      </div>
    </header>
  );
}
