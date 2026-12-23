import { useEffect, useState } from "react";
import { extension, warningMs } from "@/lib/meetingTime";
import { request, type Room } from "./call";

type Props = {
  room: Room;
  ko: boolean;
  id: number;
  update: (room: Room) => void;
};
const button =
  "bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50";

export function MeetingClock({ room, ko, id, update }: Props) {
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const interval = setInterval(() => setElapsed(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const left =
    Date.parse(room.endTime) -
    Date.parse(room.now) -
    Math.max(0, elapsed - room.received);
  if (!room.canEnd) return null;
  const warn = left <= warningMs;
  const seconds = Math.max(0, Math.ceil(left / 1000));
  const clock =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  async function extend() {
    setBusy(true);
    setMessage("");
    try {
      const next = await request<Room>(id, "extend", {
        expectedEnd: room.endTime,
      });
      update(next);
      setMessage(ko ? "15분 연장했습니다." : "Extended by 15 minutes.");
    } catch (e) {
      setMessage(
        e instanceof Error && e.message === "409"
          ? ko
            ? "다른 일정과 겹치거나 종료 시각이 변경되었습니다."
            : "A schedule conflicts or the end time has changed."
          : ko
            ? "연장할 수 없습니다. 종료 시각을 확인하세요."
            : "Cannot extend. Check the end time.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className={`flex items-center justify-between gap-2 flex-wrap rounded-xl p-3 ${warn ? "bg-amber-50 text-amber-900" : "bg-blue-50 text-blue-900"}`}
    >
      <span className="font-bold tabular-nums">
        {ko ? "남은 시간" : "Remaining"} · {clock}
      </span>
      {warn && (
        <span role="alert" className="text-sm">
          {ko
            ? "5분 이내에 미팅이 종료됩니다."
            : "This meeting ends in 5 minutes or less."}
        </span>
      )}
      {warn && room.mentor && id > 0 && (
        <button
          className={button}
          disabled={busy || seconds === 0}
          onClick={extend}
        >
          {ko ? extension + "분 연장" : "Extend 15 min"}
        </button>
      )}
      {message && (
        <span className="text-sm" role="status">
          {message}
        </span>
      )}
    </div>
  );
}

export function Invitations({ room, id, ko, update }: Props) {
  const instant = id < 0;
  const limit = room.capacity - (instant ? 1 : 2);
  const [term, setTerm] = useState("");
  const [online, setOnline] = useState<
    { id: number; name: string; companyName: string }[]
  >([]);
  useEffect(() => {
    if (!instant || room.guests.length >= limit) return;
    let live = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const data = await request<{ users: typeof online }>(id, "online", {
          term,
        });
        if (live) setOnline(data.users);
      } catch {
        if (live) setOnline([]);
      }
    }
    const start = setTimeout(refresh, 200),
      timer = setInterval(refresh, 8000);
    return () => {
      live = false;
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [instant, id, term, room.guests.length, limit]);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function change(userId?: number, add = false) {
    setMessage("");
    setBusy(true);
    try {
      const result = await request<Room>(
        id,
        userId && !add ? "uninvite" : "invite",
        { email, userId },
      );
      update(instant ? await request<Room>(id, "load") : result);
      if (add) setOnline((prev) => prev.filter((u) => u.id !== userId));
      setEmail("");
      setMessage(
        userId && !add
          ? ko
            ? "초대를 취소했습니다."
            : "Invitation removed."
          : ko
            ? "초대했습니다. 상대방에게 입장 알림이 전달됩니다."
            : "Invitation sent.",
      );
    } catch {
      setMessage(
        ko
          ? "승인된 회원의 이메일, 중복 초대 여부와 정원을 확인하세요."
          : "Check the approved email, duplicates and capacity.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      open={instant || undefined}
      className="border rounded-xl border-slate-200 p-4"
    >
      <summary className="font-bold">
        {ko ? "참여자 초대" : "Invite participants"} · {room.guests.length} /{" "}
        {limit}
      </summary>
      {instant ? (
        room.guests.length < limit && (
          <div className="my-4 space-y-2">
            <label className="text-sm font-semibold">
              {room.practice?(ko?"초대할 테스트 회원":"Practice members"):ko ? "접속 중인 회원" : "Online members"}
              <input
                value={term}
                onChange={(e) => {
                  setOnline([]);
                  setTerm(e.target.value);
                }}
                placeholder={
                  ko ? "이름 또는 회사 검색" : "Search name or company"
                }
                maxLength={80}
                className="block mt-2 w-full rounded-lg border border-slate-300 p-2.5 font-normal"
              />
            </label>
            <div className="max-h-44 overflow-auto mt-3">
              {online.length === 0 && (
                <p className="text-sm text-slate-500">
                  {ko
                    ? "표시할 회원이 없습니다. 이메일로도 초대할 수 있습니다."
                    : "No results. Invite by email below."}
                </p>
              )}
              {online.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center gap-2 py-2 border-b border-slate-100 text-sm"
                >
                  <span className="size-2 rounded-full bg-emerald-500 shrink-0" />
                  <span className="break-all">
                    {u.name} · {u.companyName}
                  </span>
                  <button
                    className="ml-auto text-blue-700 font-semibold shrink-0 p-2"
                    disabled={busy}
                    onClick={() => change(u.id, true)}
                  >
                    {ko ? "바로 초대" : "Invite now"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )
      ) : (
        <p className="text-sm text-slate-600 my-3">
          {ko
            ? "멘토와 스타트업 담당자 외에 승인된 회원을 추가합니다. 초대받은 회원은 일지를 볼 수 없습니다."
            : "Add approved members to the two reserved seats. Guests cannot view the journal."}
        </p>
      )}
      {room.guests.map((g) => (
        <div key={g.id} className="flex items-center justify-between py-2">
          <span>
            {g.name} · {g.company}
          </span>
          <button
            className="text-rose-700 text-sm shrink-0"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  ko
                    ? "초대를 취소하고 회의에서 내보낼까요?"
                    : "Revoke access and remove from the meeting?",
                )
              )
                void change(g.id);
            }}
          >
            {ko ? "초대 취소" : "Remove"}
          </button>
        </div>
      ))}
      {room.guests.length < limit && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void change();
          }}
        >
          <input
            required
            type="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-300 p-3"
            aria-label={ko ? "회원 이메일" : "Member email"}
            placeholder={ko ? "회원 이메일로 초대" : "Member email"}
          />
          <button disabled={busy} className={button}>
            {ko ? "초대" : "Invite"}
          </button>
        </form>
      )}
      {message && (
        <p className="mt-2 text-sm" role="status">
          {message}
        </p>
      )}
    </details>
  );
}
