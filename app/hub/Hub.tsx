"use client";
import { useActionState, useState, useEffect, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ServiceArt from "@/components/ServiceArt";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Compass,
  Layers,
  ShieldCheck,
  ClipboardList,
  ChartColumn,
  Users,
} from "lucide-react";
import type { Data } from "./page";
import { change } from "./actions";
import {
  accessDate,
  confirmed,
  stages,
  recoverable,
  type Option,
} from "./common";

type Person = Data["people"][number];
type Meeting = Data["meetings"][number];
function Action({
  op,
  fields = {},
  children,
}: {
  op: string;
  fields?: Record<string, string | number>;
  children: ReactNode;
}) {
  const [msg, run, pending] = useActionState(
    async (prev: string, form: FormData) => {
      for (const val of form.getAll("localTime")) {
        if (!val) continue;
        const stamp = Date.parse(String(val));
        if (!Number.isFinite(stamp)) return "error";
        form.append("privateTime", new Date(stamp).toISOString());
      }
      return change(prev, form);
    },
    "",
  );
  const ko = useI18n().locale === "ko";
  return (
    <form action={run} data-op={op}>
      <input type="hidden" name="op" value={op} />
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <fieldset disabled={pending}>{children}</fieldset>
      {msg && (
        <small role="status" className={msg}>
          {msg === "ok"
            ? ko
              ? "저장 완료"
              : "Saved"
            : ko
              ? "처리하지 못했습니다. 권한, 중복 신청, 일정 변경 및 시간 충돌을 확인하세요."
              : "Check permissions, duplicate applications or conflicting times."}
        </small>
      )}
    </form>
  );
}
function QR({ code }: { code: string }) {
  const [link, setLink] = useState(""),
    [qr, setQr] = useState("");
  useEffect(() => {
    const url =
      location.origin + "/hub?view=programs&join=" + encodeURIComponent(code);
    import("qrcode")
      .then((q) => q.toDataURL(url, { width: 160 }))
      .then((src) => {
        setQr(src);
        setLink(url);
      });
  }, [code]);
  return (
    <div>
      {qr && (
        <a download="invite.png" href={qr}>
          <span className="qr" style={{ backgroundImage: "url(" + qr + ")" }} />
        </a>
      )}
      <input
        readOnly
        aria-label="Invite URL"
        onFocus={(e) => e.target.select()}
        value={link}
      />
    </div>
  );
}
function score(me: Data["me"], p: Person, open: boolean, ko: boolean) {
  const tags: string[] = [];
  const same = (a?: string | null, b?: string | null) =>
    !!(a?.trim() && a === b);
  if (same(me.sector, p.industrySector)) tags.push(ko ? "산업" : "Sector");
  if (same(me.tech, p.primaryTech)) tags.push(ko ? "기술" : "Technology");
  if (same(me.stage, p.investmentStage)) tags.push(ko ? "투자 단계" : "Stage");
  if (same(me.region, p.primaryRegion)) tags.push(ko ? "지역" : "Region");
  const keywords = (a: string | null) =>
    a
      ?.toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((x) => x.length >= 2) ?? [];
  const wanted = keywords(me.goals);
  if (
    keywords(
      [p.industrySector, p.primaryTech, p.preferredPartners, p.userType].join(
        " ",
      ),
    ).some((x) => wanted.includes(x))
  )
    tags.push(ko ? "관심 키워드" : "Keywords");
  if (open) tags.push(ko ? "상담 가능" : "Open times");
  if (same(me.language, p.preferredLanguage))
    tags.push(ko ? "언어" : "Language");
  return tags;
}
function Calendar({ m }: { m: Meeting }) {
  const ko = useI18n().locale === "ko";
  if (!m.timeSlot) return null;
  const url = location.origin + "/meetings/" + m.id;
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const start = fmt(m.timeSlot.startTime),
    end = fmt(m.timeSlot.endTime);
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BizConnect//Meetings//EN",
    "BEGIN:VEVENT",
    "UID:" + m.id + "@" + location.hostname,
    "DTSTAMP:" + fmt(m.createdAt),
    "DTSTART:" + start,
    "DTEND:" + end,
    "SUMMARY:BizConnect",
    "URL:" + url,
    "DESCRIPTION:" + url,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:BizConnect",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  return (
    <div className="line">
      <Link className="primary" href={"/meetings/" + m.id}>
        {ko ? "회의실" : "Room"}
      </Link>
      <a
        target="_blank"
        rel="noopener noreferrer"
        href={
          "https://calendar.google.com/calendar/render?" +
          new URLSearchParams({
            action: "TEMPLATE",
            text: "BizConnect",
            dates: start + "/" + end,
            details: url,
          })
        }
      >
        Google Calendar ↗
      </a>
      <a
        download={"meeting-" + m.id + ".ics"}
        href={"data:text/calendar;charset=utf-8," + encodeURIComponent(ics)}
      >
        Outlook · ICS ↓
      </a>
    </div>
  );
}
export default function Hub({ data, join }: { data: Data; join?: string }) {
  const { me, people, slots, offers, programs, admin, marks, meetings, now } =
    data;
  const ko = useI18n().locale === "ko",
    t = (a: string, b: string) => (ko ? a : b);
  const [term, search] = useState(""),
    [filter, setFilter] = useState("ALL"),
    [scope, setScope] = useState(0),
    [ready, mount] = useState(false);
  useEffect(() => {
    mount(true);
  }, []);
  const dateFormat = new Intl.DateTimeFormat(ko ? "ko-KR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: ready ? undefined : "UTC",
  });
  const fmt = (d: Date) =>
    !ready
      ? d.toISOString().slice(0, 16).replace("T", " ")
      : dateFormat.format(d);
  const zone = ready ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const home = "/" + me.role.toLowerCase();
  const paid = me.paid && me.paid > now;
  const active = programs.filter(
    (p) =>
      !p.archived &&
      p.members.some((m) => m.userId === me.id && m.status === "ACTIVE"),
  );
  const tabs = [
    ...(admin
      ? [["report", t("성과 보고", "Reports"), ChartColumn] as const]
      : ([
          ["home", t("추천", "Discover"), Compass],
          ["offers", t("일정 제안", "Offers"), CalendarDays],
          ["results", t("후속 관리", "Follow-up"), ClipboardList],
        ] as const)),
    ["programs", t("프로그램", "Programs"), Layers],
    [
      "access",
      admin ? t("회원 관리", "Memberships") : t("내 계정", "Account"),
      admin ? Users : ShieldCheck,
    ],
  ] as const;
  const router = useRouter();
  const view = useSearchParams().get("view");
  const tab = tabs.find((x) => x[0] === view)?.[0] ?? tabs[0][0];
  const mine = (s: Data["slots"][number], id: number) =>
    s.buyerId === id || s.sellerId === id;
  const peer = (id: number) => people.find((p) => p.id === id);
  const peerId = (m: Meeting) =>
    me.role === "SELLER" ? m.buyer.id : m.seller.id;
  const matches = meetings.filter((m) => confirmed.includes(m.status));
  const ended = (m: Meeting) =>
    !!(m.videoRoom?.endedAt || (m.timeSlot && m.timeSlot.endTime <= now));
  const upcoming = matches
    .filter((m) => !ended(m) && m.timeSlot)
    .sort((a, b) => +a.timeSlot!.startTime - +b.timeSlot!.startTime);
  const retry = meetings.filter(
    (m, i) =>
      m.status === "REJECTED" &&
      recoverable(m.rejectionReason) &&
      !meetings.slice(0, i).some((x) => peerId(x) === peerId(m)) &&
      !upcoming.some((x) => peerId(x) === peerId(m)),
  );
  const choices = (p: Person) =>
    slots.filter(
      (s) =>
        (mine(s, me.id) || mine(s, p.id)) &&
        !upcoming.some(
          (m) =>
            m.timeSlot!.startTime < s.endTime &&
            m.timeSlot!.endTime > s.startTime,
        ),
    );
  const options = (o: Data["offers"][number]) =>
    (o.options as Option[]).filter((v) =>
      v.id < 0
        ? Date.parse(v.start) > +now
        : slots.some(
            (s) =>
              s.id === v.id &&
              s.startTime.toISOString() === v.start &&
              s.endTime.toISOString() === v.end &&
              (s.location ?? "") === v.location,
          ),
    );
  const open = offers.filter((o) => o.state === "OPEN");
  const due = matches.filter(
    (m) =>
      ended(m) &&
      (!m.outcomes.length || m.outcomes.some((o) => o.due && !o.done)),
  );
  const tasks = open.filter(
    (o) => o.recipientId === me.id && options(o).length,
  );
  const filtered = people.filter((p) =>
    [
      p.companyName,
      p.industrySector,
      p.primaryTech,
      p.primaryRegion,
      p.email,
      p.name,
      p.userType,
      p.preferredPartners,
    ]
      .join(" ")
      .toLowerCase()
      .includes(term.trim().toLowerCase()),
  );
  const [memberRole, setMemberRole] = useState("ALL");
  const members = filtered.filter(
    (p) => memberRole === "ALL" || memberRole === p.role,
  );
  const ranked = (tab === "home" ? filtered : [])
    .map((p) => ({
      p,
      tags: score(
        me,
        p,
        slots.some((s) => mine(s, p.id)),
        ko,
      ),
      mark: marks.find((m) => m.targetId === p.id)?.state,
    }))
    .filter(({ mark }) =>
      filter === "ALL" ? mark !== "HIDE" : mark === filter,
    )
    .sort((a, b) => b.tags.length - a.tags.length);
  const propose = (p: Person, source = 0, programId = 0) => (
    <details>
      <summary>
        {t("일정 제안", "Suggest times")} <ChevronRight size={16} />
      </summary>
      {ready && (
        <Action
          op="offer"
          fields={{ target: p.id, meetingId: source, programId }}
        >
          <p>
            {t(
              "공개 일정이나 새 시간을 합쳐 1~3개 제안하세요. 기존 제안은 교체됩니다.",
              "Choose 1–3 open or new times. This replaces earlier proposals.",
            )}{" "}
            · {zone}
          </p>
          <div className="choices">
            {choices(p).map((s) => (
              <label key={s.id}>
                <input type="checkbox" name="slot" value={s.id} />
                {mine(s, me.id)
                  ? t("내 일정", "Mine")
                  : t("상대", "Partner")} · {fmt(s.startTime)} (
                {Math.round((+s.endTime - +s.startTime) / 60000)}
                {t("분", "m")}) {s.location}
              </label>
            ))}
          </div>
          <details className="w-full" open={!choices(p).length}>
            <summary>
              {t("새 시간 직접 제안 · 온라인", "New private times · Online")}
            </summary>
            <p>
              {t(
                "상대에게만 제안되며 수락 후 확정됩니다.",
                "Only shared with your partner until confirmed.",
              )}
            </p>
            <label>
              {t("상담 시간", "Duration")}
              <select name="duration">
                {[30, 45, 60, 90, 120].map((d) => (
                  <option key={d} value={d}>
                    {d}
                    {t("분", " min")}
                  </option>
                ))}
              </select>
            </label>
            {[1, 2, 3].map((i) => (
              <input
                key={i}
                aria-label={t("새 시간 ", "Time ") + i}
                type="datetime-local"
                name="localTime"
                onChange={(e) => {
                  const field = e.currentTarget;
                  const stamp = Date.parse(field.value);
                  field.setCustomValidity(
                    field.value &&
                      (!Number.isFinite(stamp) || stamp <= Date.now())
                      ? t("미래 시간을 선택하세요.", "Choose a future date.")
                      : "",
                  );
                }}
              />
            ))}
          </details>
          <textarea
            name="note"
            maxLength={500}
            aria-label="Message"
            placeholder={t("상담 목적이나 논의할 주제", "Meeting goals")}
            defaultValue={
              source
                ? meetings.find((m) => m.id === source)?.proposal ||
                  (meetings.find((m) => m.id === source)?.rejectionReason ===
                  "EXPIRED_SCHEDULE"
                    ? t(
                        "지난 일정을 다시 조율하고 싶습니다.",
                        "Can we reschedule?",
                      )
                    : "")
                : ""
            }
          />
          <button>{t("일정 보내기", "Send proposal")}</button>
        </Action>
      )}
    </details>
  );
  const card = (
    p: Person,
    tags: string[] = [],
    mark?: string,
    source = 0,
    programId = 0,
  ) => (
    <article key={p.id}>
      <div className="line">
        <h3>{p.companyName}</h3>
        {p.access?.verified && (
          <span className="chip">
            <ShieldCheck size={14} />
            {t("운영자 인증", "Verified")}
          </span>
        )}
      </div>
      <p>
        {[p.industrySector, p.primaryTech, p.userType, p.primaryRegion]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {p.preferredPartners && (
        <p className="line-clamp-3">{p.preferredPartners}</p>
      )}
      {tags.length > 0 && (
        <div className="line">
          <strong>
            {tags.length}
            {t("개 조건 일치", " matches")}
          </strong>
          {tags.map((tag) => (
            <span className="chip" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      )}
      {propose(p, source, programId)}
      {!source && !programId && (
        <Action op="interest" fields={{ target: p.id }}>
          <div className="line">
            <button
              name="state"
              className="soft"
              value={mark === "SAVE" ? "NONE" : "SAVE"}
            >
              <Bookmark size={14} />
              {mark === "SAVE"
                ? t("저장 취소", "Unsave")
                : t("관심 등록", "Save")}
            </button>
            <button
              className="plain"
              name="state"
              value={mark === "HIDE" ? "NONE" : "HIDE"}
            >
              {mark === "HIDE"
                ? t("다시 표시", "Restore")
                : t("관심 없음", "Hide")}
            </button>
          </div>
        </Action>
      )}
    </article>
  );
  const input = (
    <input
      type="search"
      placeholder={t(
        "기업명, 산업, 지역 검색",
        "Search by company, sector or region",
      )}
      aria-label="Search"
      value={term}
      onChange={(e) => search(e.target.value)}
    />
  );
  const stats = (pairs: [string, number | string, string?][]) => (
    <div className="metrics">
      {pairs.map(([title, n, url]) => (
        <Link href={url ?? "#summary"} key={title}>
          <span>{title}</span>
          <b>{n}</b>
        </Link>
      ))}
    </div>
  );
  const schedule = (m: Meeting) => (
    <article key={m.id}>
      <h3>
        {peerId(m) === m.buyer.id ? m.buyer.companyName : m.seller.companyName}
      </h3>
      <p>
        {fmt(m.timeSlot!.startTime)} · {zone}
      </p>
      {ready && <Calendar m={m} />}
    </article>
  );
  const activity = meetings.filter(
    (m) => !scope || m.offer?.programId === scope,
  );
  const completed = activity.filter(
    (m) => confirmed.includes(m.status) && ended(m),
  );
  const accepted = activity.filter((m) => confirmed.includes(m.status));
  const feedback = completed.flatMap((m) => m.outcomes);
  const ratings = feedback.flatMap((o) => (o.rating ? [o.rating] : []));
  const stagesOf = (m: Meeting) =>
    m.outcomes
      .map((o) => stages[o.stage as keyof typeof stages]?.[ko ? 0 : 1])
      .join(" · ");
  async function download() {
    const x = await import("xlsx"),
      book = x.utils.book_new();
    x.utils.book_append_sheet(
      book,
      x.utils.aoa_to_sheet([
        [
          "ID",
          "Buyer",
          "Startup",
          "Status",
          "Time (UTC)",
          "Journal",
          "Outcomes",
          "Program",
        ],
        ...activity.map((m) => [
          m.id,
          m.buyer.companyName,
          m.seller.companyName,
          m.status,
          m.timeSlot?.startTime.toISOString() ?? "",
          m.journal?.submittedAt?.toISOString() ?? "",
          stagesOf(m),
          programs.find((p) => p.id === m.offer?.programId)?.title ?? "",
        ]),
      ]),
      "Meetings",
    );
    x.writeFile(book, "BizConnect-report.xlsx");
  }
  return (
    <div className="hub workspace">
      <div className="shell">
        <Link className="back" href={home}>
          <ArrowLeft size={16} />
          {t("대시보드", "Dashboard")}
        </Link>
        <header className="account-banner">
          <span>{admin ? "BizConnect · Operations" : me.company}</span>
          <h1>
            {admin ? t("운영 관리", "Operations") : t("내 활동", "My hub")}
          </h1>
          <p>
            {admin
              ? t(
                  "프로그램 운영과 회원 권한, 상담 성과를 관리하세요.",
                  "Track programs, memberships and outcomes.",
                )
              : t(
                  "파트너 탐색부터 미팅 후속 조치까지",
                  "From discovery to follow-up",
                )}
          </p>
        </header>
        <nav aria-label="Hub">
          {tabs.map(([v, title, Icon]) => (
            <Link
              key={v}
              aria-current={tab === v ? "page" : undefined}
              href={"/hub?view=" + v}
              onNavigate={(e) => {
                if (join) return;
                e.preventDefault();
                if (v !== tab)
                  window.history.pushState(null, "", "/hub?view=" + v);
                if (Date.now() - now.getTime() > 30000) router.refresh();
              }}
            >
              <Icon size={18} />
              {title}
            </Link>
          ))}
        </nav>
        {tab === "home" && (
          <>
            {stats([
              [
                t("프로필 완성도", "Profile"),
                me.progress + "%",
                "/hub?view=access",
              ],
              [t("받은 제안", "Invitations"), tasks.length, "/hub?view=offers"],
              [
                t("다가오는 미팅", "Upcoming"),
                upcoming.length,
                "/hub?view=offers",
              ],
              [t("후속 관리", "Follow-up"), due.length, "/hub?view=results"],
            ])}
            {upcoming[0] && schedule(upcoming[0])}
            <h2>{t("맞춤 파트너", "Recommended partners")}</h2>
            <p>
              {t(
                "산업, 기술, 지역, 투자 단계, 관심 키워드, 언어, 공개 일정이 많이 일치하는 순서입니다.",
                "Sorted by shared sector, technology, region, stage, keywords, language and open times.",
              )}
            </p>
            <div className="line">
              {input}
              <select
                aria-label="Filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="ALL">{t("전체", "All")}</option>
                <option value="SAVE">{t("관심 기업", "Saved")}</option>
                <option value="HIDE">{t("숨긴 기업", "Hidden")}</option>
              </select>
            </div>
            <section>
              {ranked.map(({ p, tags, mark }) => card(p, tags, mark))}
            </section>
            {!ranked.length && (
              <article className="empty-match">
                <ServiceArt kind="match" />
                <h3>
                  {t("조건에 맞는 기업이 없습니다.", "No matching companies.")}
                </h3>
                {(term || filter !== "ALL") && (
                  <button
                    className="soft"
                    onClick={() => {
                      search("");
                      setFilter("ALL");
                    }}
                  >
                    {t("전체 기업 보기", "Show all companies")}
                  </button>
                )}
              </article>
            )}
          </>
        )}

        {tab === "offers" && (
          <>
            <h2>
              {t("일정 제안", "Proposals")} · {zone}
            </h2>
            {!open.length && (
              <p>{t("대기 중인 제안이 없습니다.", "No pending proposals.")}</p>
            )}
            <section>
              {open.map((o) => {
                const inbox = o.recipientId === me.id,
                  p = peer(inbox ? o.senderId : o.recipientId);
                const times = options(o);
                return (
                  <article key={o.id}>
                    <strong>
                      {inbox
                        ? t("받은 제안", "Received")
                        : t("보낸 제안", "Sent")}{" "}
                      {programs.find((x) => x.id === o.programId)?.title}
                    </strong>
                    <h3>{p?.companyName}</h3>
                    <p>{o.note}</p>
                    {!times.length && (
                      <p>
                        {t(
                          "기존 시간이 만료되거나 변경되었습니다.",
                          "These times changed or expired.",
                        )}
                      </p>
                    )}
                    {times.map((x) => (
                      <div key={x.id} className="line">
                        <p>
                          {fmt(new Date(x.start))} ·{" "}
                          {Math.round(
                            (Date.parse(x.end) - Date.parse(x.start)) / 60000,
                          )}
                          {t("분", "m")} {x.location}
                        </p>
                        {inbox && (
                          <Action
                            op="accept"
                            fields={{ offer: o.id, slot: x.id }}
                          >
                            <button>{t("이 시간 확정", "Confirm")}</button>
                          </Action>
                        )}
                      </div>
                    ))}
                    {p && propose(p, o.sourceId ?? 0, o.programId ?? 0)}
                    <Action op="close" fields={{ offer: o.id }}>
                      <button className="plain">
                        {inbox ? t("거절", "Decline") : t("철회", "Withdraw")}
                      </button>
                    </Action>
                  </article>
                );
              })}
            </section>
            <h2>{t("다시 조율할 파트너", "Try another time")}</h2>
            <p>
              {t(
                "다른 기업이 먼저 확정됐거나 응답 기한을 놓친 미팅입니다.",
                "Expired requests or slots taken by another company.",
              )}
            </p>
            <section>
              {retry.map((m) => {
                const p = peer(peerId(m));
                return p && card(p, [], undefined, m.id);
              })}
            </section>
            <h2>
              {t("다가오는 미팅", "Upcoming meetings")} · {upcoming.length}
            </h2>
            <section>{upcoming.map(schedule)}</section>
            <details>
              <summary>{t("지난 제안", "Proposal history")}</summary>
              {offers
                .filter((o) => o.state !== "OPEN")
                .map((o) => (
                  <p key={o.id}>
                    {
                      peer(o.senderId === me.id ? o.recipientId : o.senderId)
                        ?.companyName
                    }{" "}
                    · {o.state}
                  </p>
                ))}
            </details>
          </>
        )}
        {tab === "results" && (
          <>
            <h2>
              {t("미팅 결과와 다음 할 일", "Meeting outcomes & next steps")}
            </h2>
            <p>
              {t(
                "미팅 종료 후 작성합니다. 답변은 본인과 관리자만 볼 수 있습니다.",
                "After meetings, share feedback privately with administrators.",
              )}
            </p>
            <section>
              {matches.filter(ended).map((m) => {
                const o = m.outcomes[0];
                return (
                  <article key={m.id}>
                    <h3>
                      {peerId(m) === m.buyer.id
                        ? m.buyer.companyName
                        : m.seller.companyName}
                    </h3>
                    <p>
                      {m.timeSlot && fmt(m.timeSlot.startTime)} ·{" "}
                      {o
                        ? o.done
                          ? t("완료", "Done")
                          : accessDate(o.due) || t("작성함", "Recorded")
                        : t("미작성", "Pending")}
                    </p>
                    {me.role === "BUYER" && (
                      <Link href={"/meetings/" + m.id}>
                        {m.journal?.submittedAt
                          ? t("일지 제출 완료", "Journal submitted")
                          : t("멘토링 일지 작성 →", "Write journal →")}
                      </Link>
                    )}
                    <Action op="outcome" fields={{ meetingId: m.id }}>
                      <label>
                        {t("진행 단계", "Stage")}
                        <select
                          name="stage"
                          defaultValue={o?.stage ?? ""}
                          required
                        >
                          <option value="" disabled>
                            {t("선택", "Select")}
                          </option>
                          {Object.entries(stages).map(([k, v]) => (
                            <option value={k} key={k}>
                              {v[ko ? 0 : 1]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t("만족도 (진행 시 필수)", "Rating if held")}
                        <select name="rating" defaultValue={o?.rating ?? ""}>
                          <option value="">—</option>
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option value={n} key={n}>
                              {"★".repeat(n)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <textarea
                        name="nextStep"
                        aria-label="Next step"
                        defaultValue={o?.nextStep}
                        placeholder={t(
                          "다음 할 일 · 자료 전달, 후속 상담 등",
                          "Next action",
                        )}
                        maxLength={400}
                      />
                      <label>
                        {t("기한", "Due date")}
                        <input
                          type="date"
                          name="due"
                          defaultValue={accessDate(o?.due)}
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          name="done"
                          value="yes"
                          defaultChecked={o?.done}
                        />
                        {t("후속 조치 완료", "Completed")}
                      </label>
                      <button>{t("결과 저장", "Save feedback")}</button>
                    </Action>
                  </article>
                );
              })}
            </section>
          </>
        )}
        {tab === "access" && (
          <>
            <h2>{t("AI 검색 이용권", "AI search access")}</h2>
            <article className="access-pass">
              <h3>
                {paid
                  ? t("유료 회원", "Paid member")
                  : t("무료 회원", "Free member")}
              </h3>
              <p>
                {paid
                  ? accessDate(me.paid) + " (UTC)"
                  : t(
                      "맞춤 추천, 키워드 검색, 일정 조율, 화상 미팅과 후속 관리는 모두 무료입니다. AI 검색만 유료 이용권이 필요합니다.",
                      "Recommendations, keyword search, scheduling, meetings and follow-up are free. AI search requires a paid pass.",
                    )}
              </p>
              {!paid &&
                (me.checkout === "preview" || me.checkout === "off") && (
                  <p className="pass-status">
                    {t(
                      "현재 AI 이용권 판매 준비 중입니다. 무료 기능은 계속 이용할 수 있습니다.",
                      "AI pass sales are not open yet. All free features remain available.",
                    )}
                  </p>
                )}
              <Link className="primary w-fit mb-3" href="/billing">
                {me.checkout === "live" && !paid
                  ? t("AI 이용권 구매", "Buy AI pass")
                  : t(
                      "이용권 안내 · 결제 내역",
                      "Pass details & payments",
                    )}{" "}
                →
              </Link>
            </article>
            {!admin && (
              <article className="profile-progress">
                <h3>
                  {t("프로필 완성도", "Profile")} · {me.progress}%{" "}
                  {me.verified && t(" · 운영자 인증", " · Verified")}
                </h3>
                <progress
                  aria-label={t("프로필 완성도", "Profile completion")}
                  max={100}
                  value={me.progress}
                />
                <p>
                  {t(
                    "이름, 연락처, 직함, 회사명, 지역, 산업, 희망 파트너, LinkedIn 기준",
                    "Based on name, phone, title, company, region, sector, preferences and LinkedIn",
                  )}
                </p>
                <Link href={home + "?tab=profile"}>
                  {t("프로필 수정 →", "Edit profile →")}
                </Link>
              </article>
            )}
            <Link className="inline-block py-3 text-sm underline" href="/privacy#delete-account">
              {t("계정 및 개인정보 삭제 요청", "Request account and data deletion")}
            </Link>
            {admin && (
              <>
                <h2>{t("회원별 권한", "Member access")}</h2>
                <p>
                  {t(
                    "결제를 확인한 경우에만 만료일을 지정하세요. 날짜를 지우면 수동 권한만 해지됩니다. 온라인 결제 취소는 토스페이먼츠에서 처리하세요. 기업 인증은 별도 심사 후 표시하세요.",
                    "Only grant after payment. Clear the date to revoke manual access only. Refund online purchases through Toss Payments. Verify businesses separately.",
                  )}
                </p>
                <div className="line member-search">
                  {input}
                  <select
                    value={memberRole}
                    aria-label={t("회원 유형", "Member type")}
                    onChange={(e) => setMemberRole(e.target.value)}
                  >
                    <option value="ALL">{t("모든 유형", "All roles")}</option>
                    <option value="BUYER">
                      {t("투자자 · 바이어", "Investors / Buyers")}
                    </option>
                    <option value="SELLER">{t("스타트업", "Startups")}</option>
                    <option value="ADMIN">{t("관리자", "Admins")}</option>
                  </select>
                  <strong aria-live="polite">
                    {members.length}
                    {t("명", " members")}
                  </strong>
                </div>
                {members.length === 0 && (
                  <article>
                    {t("조건에 맞는 회원이 없습니다.", "No matching members.")}{" "}
                    <button
                      className="soft"
                      onClick={() => {
                        search("");
                        setMemberRole("ALL");
                      }}
                    >
                      {t("조건 초기화", "Clear filters")}
                    </button>
                  </article>
                )}
                <section className="member-list">
                  {members.map((p) => (
                    <article key={p.id}>
                      <h3>
                        {p.companyName} · {p.name}
                      </h3>
                      <p>
                        {p.email} · {p.role}
                      </p>
                      <Action op="access" fields={{ target: p.id }}>
                        <label>
                          {t("수동 권한 만료일", "Manual access through")} (UTC)
                          <input
                            name="until"
                            type="date"
                            defaultValue={accessDate(p.access?.paidUntil)}
                          />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            name="verified"
                            value="yes"
                            defaultChecked={p.access?.verified}
                          />
                          {t("기업 인증 완료", "Verified")}
                        </label>
                        <button>{t("권한 저장", "Save access")}</button>
                      </Action>
                    </article>
                  ))}
                </section>
              </>
            )}
          </>
        )}
        {tab === "programs" && (
          <>
            <h2>{t("참여 프로그램", "Programs")}</h2>
            {admin ? (
              <article>
                <Action op="program">
                  <label>
                    {t("프로그램 이름", "Program name")}
                    <input name="title" maxLength={90} required />
                  </label>
                  <textarea
                    name="description"
                    aria-label="Description"
                    placeholder={t("참여 안내", "Description")}
                    maxLength={500}
                  />
                  <label>
                    {t("브랜드 색상", "Color")}
                    <input type="color" name="color" defaultValue="#1855ee" />
                  </label>
                  <button>{t("프로그램 만들기", "Create program")}</button>
                </Action>
              </article>
            ) : (
              <article>
                <Action op="join">
                  <label>
                    {t("초대 코드", "Invitation code")}
                    <input name="code" required defaultValue={join ?? ""} />
                  </label>
                  <button>{t("참여 신청", "Request access")}</button>
                </Action>
              </article>
            )}
            {programs.map((p) => (
              <article key={p.id} style={{ borderTop: "4px solid " + p.color }}>
                <h3>
                  {p.title} {p.archived && t("· 종료", "· Archived")}
                </h3>
                <p>{p.description}</p>
                {admin ? (
                  <>
                    <details>
                      <summary>
                        {t(
                          "초대 링크 · QR · 참가 관리",
                          "Invite and manage members",
                        )}
                      </summary>
                      {!p.archived && (
                        <>
                          <QR code={p.code} />
                          <p>{p.code}</p>
                        </>
                      )}
                      {p.members.map((m) => (
                        <Action
                          key={m.userId}
                          op="approve"
                          fields={{ programId: p.id, target: m.userId }}
                        >
                          <div className="line">
                            <b>
                              {m.user.companyName} #{m.userId}
                            </b>{" "}
                            {m.status}
                            <button
                              name="state"
                              value={
                                m.status === "ACTIVE" ? "BLOCKED" : "ACTIVE"
                              }
                            >
                              {m.status === "ACTIVE"
                                ? t("참여 제한", "Block")
                                : t("승인", "Approve")}
                            </button>
                          </div>
                        </Action>
                      ))}
                    </details>
                    <div className="line">
                      <Action
                        op="program"
                        fields={{
                          title: p.title + " (2)",
                          description: p.description,
                          color: p.color,
                        }}
                      >
                        <button className="soft">
                          {t("복제", "Duplicate")}
                        </button>
                      </Action>
                      <Action
                        op="archive"
                        fields={{
                          programId: p.id,
                          state: p.archived ? "open" : "close",
                        }}
                      >
                        <button className="plain">
                          {p.archived
                            ? t("다시 열기", "Reopen")
                            : t("모집·제안 종료", "Archive")}
                        </button>
                      </Action>
                    </div>
                  </>
                ) : active.includes(p) ? (
                  <section>
                    {p.members.map((m) => {
                      const person = peer(m.userId);
                      return person && card(person, [], undefined, 0, p.id);
                    })}
                  </section>
                ) : (
                  !p.archived && (
                    <strong>{t("승인 대기 중", "Pending approval")}</strong>
                  )
                )}
              </article>
            ))}
          </>
        )}
        {tab === "report" && (
          <>
            <div className="line toolbar">
              <select
                aria-label="Program"
                value={scope}
                onChange={(e) => setScope(Number(e.target.value))}
              >
                <option value="0">{t("전체 프로그램", "All programs")}</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button onClick={download}>Excel ↓</button>
              <button className="soft" onClick={() => window.print()}>
                {t("인쇄 · PDF", "Print · PDF")}
              </button>
            </div>
            <h2 id="summary">
              {programs.find((p) => p.id === scope)?.title ?? "BizConnect"} ·{" "}
              {t("상담 실적", "Meeting results")}
            </h2>
            <p>
              {t(
                "미팅 기록 기준입니다. 별도 일정 제안은 확정된 후에만 미팅으로 집계됩니다. 참석 여부는 참가자 응답 기준입니다.",
                "Proposals count as meetings only after acceptance. Attendance is self-reported.",
              )}
            </p>
            {stats([
              [t("미팅 기록", "Meetings"), activity.length],
              [t("확정", "Confirmed"), accepted.length],
              [
                t("확정 비율", "Confirmation rate"),
                activity.length
                  ? Math.round((100 * accepted.length) / activity.length) + "%"
                  : "—",
              ],
              [
                t("일지 제출률", "Journal rate"),
                completed.length
                  ? Math.round(
                      (100 *
                        completed.filter((m) => m.journal?.submittedAt)
                          .length) /
                        completed.length,
                    ) + "%"
                  : "—",
              ],
              [
                t("재조율 확정", "Rebooked"),
                accepted.filter((m) => m.offer?.sourceId).length,
              ],
              [
                t("기한 경과", "Expired"),
                activity.filter((m) => m.rejectionReason === "EXPIRED_SCHEDULE")
                  .length,
              ],
              [t("종료 일정", "Past"), completed.length],
              [
                t("진행 응답 미팅", "Held reports"),
                completed.filter((m) => m.outcomes.some((o) => o.attended))
                  .length,
              ],
              [
                t("일지 제출", "Journals"),
                completed.filter((m) => m.journal?.submittedAt).length,
              ],
              [
                t("평균 만족도", "Rating"),
                ratings.length
                  ? (
                      ratings.reduce((a, b) => a + b, 0) / ratings.length
                    ).toFixed(1) + " / 5"
                  : "—",
              ],
            ])}
            <article>
              <h3>{t("일정 제안", "Schedule proposals")}</h3>
              <div className="line">
                {["OPEN", "ACCEPTED", "CLOSED", "REPLACED"].map((state) => (
                  <span key={state}>
                    {state} ·{" "}
                    {
                      offers.filter(
                        (o) =>
                          (!scope || o.programId === scope) &&
                          o.state === state,
                      ).length
                    }
                  </span>
                ))}
              </div>
            </article>
            {activity.map((m) => (
              <article key={m.id}>
                <b>
                  {m.buyer.companyName} × {m.seller.companyName}
                </b>
                <p>
                  {m.timeSlot && fmt(m.timeSlot.startTime)} · {m.status} ·{" "}
                  {stagesOf(m)}
                </p>
                {m.outcomes.map((o) => (
                  <p key={o.userId}>
                    #{o.userId} · {o.rating && o.rating + " / 5"} {o.nextStep}{" "}
                    {accessDate(o.due)} {o.done ? "✓" : ""}
                  </p>
                ))}
              </article>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
