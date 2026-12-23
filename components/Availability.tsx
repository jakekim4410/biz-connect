"use client";

import { useState } from "react";
import { MapPin, Video } from "lucide-react";
import { durations, minutesBetween, slotEnd } from "@/lib/meetingTime";
import ServiceArt from "./ServiceArt";
import css from "./availability.module.css";

const pad = (n: number) => String(n).padStart(2, "0");
const day = (d: Date) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const clock = (d: Date) => pad(d.getHours()) + ":" + pad(d.getMinutes());
type Slot = { startTime: string | Date; endTime: string | Date };

export function LocalTime({
  en,
  slot,
  locked = false,
  place = "",
}: {
  en: boolean;
  slot?: Slot;
  locked?: boolean;
  place?: string;
}) {
  const now = new Date();
  const tomorrow = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    10,
  );
  const initial = slot ? new Date(slot.startTime) : tomorrow;
  const [date, setDate] = useState(day(initial));
  const [time, setTime] = useState(clock(initial));
  const [duration, setDuration] = useState(
    slot ? minutesBetween(slot.startTime, slot.endTime) : 30,
  );
  const start =
    slot && date === day(initial) && time === clock(initial)
      ? initial
      : new Date(date + "T" + time);
  const end = slotEnd(start, duration);
  const valid =
    end && day(start) === date && clock(start) === time && start > now;
  const iso = valid ? start.toISOString() : "";
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const pretty = (d: Date) =>
    d.toLocaleDateString(t("ko-KR", "en-US"), {
      month: "short",
      day: "numeric",
      weekday: "short",
    });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <div className={css.fields}>
      <div className={css.row}>
        <label>
          {t("미팅 날짜", "Meeting date")}
          <input
            type="date"
            required
            readOnly={locked}
            min={day(now)}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          {t("시작 시간", "Start time")}
          <input
            type="time"
            required
            readOnly={locked}
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </label>
      </div>
      {!locked && (
        <div className={css.fast}>
          {[now, tomorrow].map((d, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={date === day(d)}
              onClick={() => setDate(day(d))}
            >
              {i ? t("내일", "Tomorrow") : t("오늘", "Today")}
            </button>
          ))}
          {["10:00", "14:00", "16:00"].map((h) => (
            <button
              type="button"
              key={h}
              disabled={date === day(now) && h <= clock(now)}
              aria-pressed={time === h}
              onClick={() => setTime(h)}
            >
              {h}
            </button>
          ))}
        </div>
      )}
      <fieldset disabled={locked}>
        <legend>{t("진행 시간", "Duration")}</legend>
        <div className={css.choices}>
          {durations.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={duration === n}
              onClick={() => setDuration(n)}
            >
              {n}
              {t("분", " min")}
            </button>
          ))}
        </div>
      </fieldset>
      <input type="hidden" name="date" value={iso.slice(0, 10)} />
      <input type="hidden" name="hour" value={iso.slice(11, 13)} />
      <input type="hidden" name="minute" value={iso.slice(14, 16)} />
      <input type="hidden" name="duration" value={duration} />
      <div className={css.preview} aria-live="polite">
        <span>
          {t("내 기기 시간", "Local time")} · {zone}
        </span>
        {valid && end ? (
          <strong>
            {pretty(start)} · {time} –{" "}
            {day(start) !== day(end) ? pretty(end) + " " : ""}
            {clock(end)}
            {place && <span style={{ display: "block" }}>{place}</span>}
          </strong>
        ) : (
          <strong role="alert">
            {t(
              "현재 시각 이후의 유효한 시간을 선택해 주세요.",
              "Choose a valid time in the future.",
            )}
          </strong>
        )}
      </div>
    </div>
  );
}

export default function Availability({
  en,
  busy,
  save,
}: {
  en: boolean;
  busy: boolean;
  save: (data: FormData) => Promise<void>;
}) {
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const [mode, setMode] = useState("offline");
  const [room, setRoom] = useState("");
  const [url, setUrl] = useState("");
  const [provider, setProvider] = useState("video");
  const online = mode === "online";
  const place = !online
    ? room.trim()
    : provider === "video"
      ? "BizConnect Video"
      : provider === "later"
        ? "__TBA__"
        : url.trim();
  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (!data.get("date")) {
          e.currentTarget
            .querySelector<HTMLInputElement>('input[type="time"]')
            ?.focus();
          return;
        }
        if (busy) return;
        data.set("location", place);
        void save(data);
      }}
    >
      <header>
        <ServiceArt kind="date" />
        <div>
          <h2>{t("미팅 가능 시간 등록", "Add availability")}</h2>
          <p>
            {t(
              "파트너가 이 시간에 미팅을 신청할 수 있습니다.",
              "Partners can request a meeting at this time.",
            )}
          </p>
        </div>
      </header>
      <div className={css.layout}>
        <LocalTime
          en={en}
          place={
            place === "__TBA__" ? t("링크 추후 안내", "Link to follow") : place
          }
        />
        <div className={css.fields}>
          <fieldset>
            <legend>{t("미팅 방식", "Meeting type")}</legend>
            <div className={css.choices}>
              <button
                type="button"
                aria-pressed={!online}
                onClick={() => setMode("offline")}
              >
                <MapPin size={16} />
                {t("직접 만나기", "In person")}
              </button>
              <button
                type="button"
                aria-pressed={online}
                onClick={() => setMode("online")}
              >
                <Video size={16} />
                {t("화상 미팅", "Video call")}
              </button>
            </div>
          </fieldset>
          {!online ? (
            <label>
              {t("만날 장소", "Meeting place")}
              <input
                required
                name="location"
                pattern=".*\S.*"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder={t("예) 코엑스 3층 301호", "e.g. COEX, Room 301")}
              />
            </label>
          ) : (
            <>
              <label>
                {t("접속 방법", "How to join")}
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                >
                  <option value="video">
                    {t(
                      "BizConnect 화상 회의실 (자동 생성)",
                      "BizConnect Video (automatic)",
                    )}
                  </option>
                  <option value="external">
                    {t("외부 링크 입력", "Use another video link")}
                  </option>
                  <option value="later">
                    {t("링크 추후 안내", "Share link later")}
                  </option>
                </select>
              </label>
              {provider === "external" && (
                <label>
                  {t("미팅 링크", "Meeting link")}
                  <input
                    type="url"
                    required
                    pattern="https?://.+"
                    placeholder="https://meet.google.com/…"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <label>
            {t(
              "참가자에게 전할 말 (선택)",
              "Message to participants (optional)",
            )}
            <textarea
              name="description"
              rows={2}
              placeholder={t(
                "예) 제품 소개 자료를 준비해 주세요.",
                "e.g. Please bring a product overview.",
              )}
            />
          </label>
        </div>
      </div>
      <footer>
        <button type="submit" disabled={busy}>
          {busy
            ? t("등록 중…", "Saving…")
            : t("이 시간 등록하기", "Save availability")}
        </button>
      </footer>
    </form>
  );
}
