import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  useChat,
  useIsSpeaking,
  useIsMuted,
  VideoTrack,
  useTracks,
} from "@livekit/components-react";
import { Track, type Participant } from "livekit-client";
import {
  Maximize,
  Minimize,
  Expand,
  Users,
  MessageCircle,
  NotebookPen,
  Mic,
  MicOff,
  X,
  Send,
  ZoomIn,
  ZoomOut,
  UserPlus,
  LayoutGrid,
} from "lucide-react";
import { Invitations, MeetingClock } from "./MeetingTools";
import type { Room } from "./call";
import css from "./stage.module.css";

export type Tools = {
  room: Room;
  id: number;
  update: (r: Room) => void;
  endForAll: () => void;
  notes: string;
  setNotes: (s: string) => void;
};
type Panel = "members" | "chat" | "notes" | "invite";

function Sound({ person }: { person: Participant }) {
  const muted = useIsMuted({
    participant: person,
    source: Track.Source.Microphone,
  });
  const talking = useIsSpeaking(person);
  return muted ? (
    <MicOff size={15} />
  ) : (
    <Mic size={15} color={talking ? "#00b598" : undefined} />
  );
}

function Frame({
  children,
  ko,
  focus,
  toggle,
  video,
}: {
  children: ReactNode;
  ko: boolean;
  focus: boolean;
  toggle: () => void;
  video: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  return (
    <>
      <div
        className={css.media}
        style={{ transform: "scale(" + (video ? zoom : 1) + ")" }}
      >
        {children}
      </div>
      <div className={css.scale}>
        {video && (
          <>
            <button
              aria-label={ko ? "축소" : "Zoom out"}
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom - 0.25)}
            >
              <ZoomOut size={17} />
            </button>
            <button
              aria-label={ko ? "원래 크기" : "Reset zoom"}
              onClick={() => setZoom(1)}
            >
              {zoom * 100}%
            </button>
            <button
              aria-label={ko ? "확대" : "Zoom in"}
              disabled={zoom >= 3}
              onClick={() => setZoom(zoom + 0.25)}
            >
              <ZoomIn size={17} />
            </button>
          </>
        )}
        <button
          aria-label={
            focus ? (ko ? "모두 보기" : "Gallery") : ko ? "크게 보기" : "Focus"
          }
          onClick={toggle}
        >
          {focus ? <LayoutGrid size={17} /> : <Expand size={17} />}
        </button>
      </div>
    </>
  );
}

function Tile({
  person,
  ko,
  focus,
  toggle,
}: {
  person: Participant;
  ko: boolean;
  focus: boolean;
  toggle: () => void;
}) {
  const off = useIsMuted({ participant: person, source: Track.Source.Camera });
  const speaking = useIsSpeaking(person);
  const camera = person.getTrackPublication(Track.Source.Camera);
  const name = person.name || person.identity;
  return (
    <article className={css.tile} data-speaking={speaking}>
      <Frame ko={ko} focus={focus} toggle={toggle} video={!off && !!camera}>
        {!off && camera ? (
          <VideoTrack
            trackRef={{
              participant: person,
              source: Track.Source.Camera,
              publication: camera,
            }}
          />
        ) : (
          <div className={css.avatar}>
            <b>{Array.from(name)[0]}</b>
            <strong>{name}</strong>
          </div>
        )}
      </Frame>
      <span className={css.caption}>
        <Sound person={person} />
        <span>
          {name}
          {person.isLocal && (ko ? " (나)" : " (You)")}
        </span>
      </span>
    </article>
  );
}

export default function ConferenceStage({
  tools,
  ko,
  people,
  connected,
  controls,
  children,
}: {
  tools: Tools;
  ko: boolean;
  people: Participant[];
  connected: boolean;
  controls: ReactNode;
  children: ReactNode;
}) {
  const { room, id, notes, setNotes, update, endForAll } = tools;
  const shares = useTracks([Track.Source.ScreenShare]);
  const [pinned, pin] = useState("");
  const shareKey = shares[0]?.publication.trackSid;
  const [gallery, setGallery] = useState<string>();
  const focus =
    shareKey && gallery !== shareKey
      ? shareKey
      : people.find((p) => p.identity === pinned)?.identity;
  function toggle(key: string) {
    setGallery(shareKey);
    pin(key === focus ? "" : key);
  }
  const [panel, open] = useState<Panel | null>(null);
  const [full, setFull] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, string>());
  const [notice, announce] = useState("");
  const { send, isSending, chatMessages } = useChat();
  const [read, setRead] = useState(0);
  const [message, write] = useState("");
  const [failed, fail] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const sync = () => setFull(document.fullscreenElement === stage.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      el.close();
    };
  }, []);
  useEffect(() => {
    if (!connected) return;
    const next = new Map(
      people
        .filter((p) => !p.isLocal)
        .map((p) => [p.identity, p.name || p.identity]),
    );
    const changes: string[] = [];
    next.forEach((name, key) => {
      if (!previous.current.has(key))
        changes.push(name + (ko ? " 님이 입장했습니다" : " joined"));
    });
    previous.current.forEach((name, key) => {
      if (!next.has(key))
        changes.push(name + (ko ? " 님이 나갔습니다" : " left"));
    });
    previous.current = next;
    if (changes.length) announce(changes.join(" · "));
  }, [people, connected, ko]);
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => announce(""), 4500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    if (panel === "chat") {
      setRead(chatMessages.length);
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
    }
  }, [panel, chatMessages.length]);
  const labels = {
    members: ko ? "참여자" : "Participants",
    invite: ko ? "초대" : "Invite",
    notes: ko ? "일지 메모" : "Notes",
    chat: ko ? "채팅" : "Chat",
  };
  const props = { room, id, ko, update };
  function tab(key: Panel, icon: ReactNode) {
    return (
      <button
        aria-pressed={panel === key}
        onClick={() => open(panel === key ? null : key)}
      >
        {icon}
        {labels[key]}
        {key === "chat" && chatMessages.length > read && (
          <b>{chatMessages.length - read}</b>
        )}
      </button>
    );
  }
  const count = people.length + shares.length;
  return (
    <dialog
      className={css.dialog}
      ref={dialog}
      aria-label={ko ? "화상 회의실" : "Meeting room"}
      onCancel={(e) => {
        e.preventDefault();
        open(null);
      }}
    >
      <div className={css.stage} ref={stage}>
        <header>
          <strong>BizConnect</strong>
          <span className={css.live}>
            {connected
              ? ko
                ? "회의 중"
                : "Live"
              : ko
                ? "연결 중"
                : "Connecting"}
          </span>
          <button onClick={() => open(panel === "members" ? null : "members")}>
            <Users size={16} />
            {labels.members} · {people.length} / {room.capacity}
          </button>
          <div className={css.clock}>
            <MeetingClock {...props} />
          </div>
          {document.fullscreenEnabled && (
            <button
              aria-label={
                full
                  ? ko
                    ? "전체 화면 종료"
                    : "Exit fullscreen"
                  : ko
                    ? "전체 화면"
                    : "Fullscreen"
              }
              onClick={async () => {
                try {
                  if (full) await document.exitFullscreen();
                  else await stage.current?.requestFullscreen();
                } catch {
                  announce(
                    ko
                      ? "전체 화면을 지원하지 않습니다"
                      : "Fullscreen unavailable",
                  );
                }
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </header>
        <div className={css.body}>
          <div className={css.canvas}>
            <div className={css.grid} data-count={focus ? 1 : count}>
              {shares.map((track) => (
                <div
                  className={css.tile}
                  key={track.publication.trackSid}
                  hidden={!!focus && focus !== track.publication.trackSid}
                >
                  <Frame
                    video
                    ko={ko}
                    focus={focus === track.publication.trackSid}
                    toggle={() => toggle(track.publication.trackSid)}
                  >
                    <VideoTrack trackRef={track} controls />
                  </Frame>
                  <span className={css.share}>
                    {track.participant.name} ·{" "}
                    {ko ? "공유 화면" : "Shared screen"}
                  </span>
                </div>
              ))}
              {people.map((p) => (
                <div key={p.identity} hidden={!!focus && focus !== p.identity}>
                  <Tile
                    person={p}
                    ko={ko}
                    focus={focus === p.identity}
                    toggle={() => toggle(p.identity)}
                  />
                </div>
              ))}
            </div>
            {focus && (
              <button className={css.restore} onClick={() => toggle(focus)}>
                <LayoutGrid size={16} />
                {ko ? "모든 참여자 보기" : "Show everyone"}
              </button>
            )}
            {children}
          </div>
          {panel && (
            <aside className={css.panel}>
              <div className={css.heading}>
                <strong>{labels[panel]}</strong>
                <button
                  aria-label={ko ? "닫기" : "Close"}
                  onClick={() => open(null)}
                >
                  <X size={19} />
                </button>
              </div>
              {panel === "members" && (
                <>
                  <p>
                    {ko ? "현재 접속 중" : "In this meeting"} · {people.length}
                  </p>
                  <ul>
                    {people.map((p) => (
                      <li key={p.identity}>
                        <i />
                        {p.name || p.identity}
                        {p.isLocal && (ko ? " (나)" : " (You)")}
                        <Sound person={p} />
                      </li>
                    ))}
                  </ul>
                  {room.mentor && (
                    <button
                      className={css.action}
                      onClick={() => open("invite")}
                    >
                      <UserPlus size={17} />
                      {ko ? "참여자 초대" : "Invite participants"}
                    </button>
                  )}
                </>
              )}
              {panel === "invite" && room.mentor && <Invitations {...props} />}
              {panel === "notes" && room.mentor && (
                <>
                  <p>
                    {ko
                      ? "나만 볼 수 있습니다. 종료 후 일지에 옮겨집니다. 새로고침하면 메모가 사라집니다."
                      : "Private notes transfer to the journal when the meeting ends. Refreshing clears them."}
                  </p>
                  <textarea
                    aria-label={labels.notes}
                    maxLength={4000}
                    placeholder={
                      ko
                        ? "논의한 내용과 다음 할 일"
                        : "Discussion and next steps"
                    }
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </>
              )}
              {panel === "chat" && (
                <>
                  <p>
                    {ko
                      ? "현재 참여자 모두에게 전송됩니다. 퇴장하면 대화가 사라집니다."
                      : "Everyone here can read this chat. It clears when you leave."}
                  </p>
                  <div ref={log} role="log" className={css.log}>
                    {chatMessages.map((m, i) => (
                      <div key={i}>
                        <strong>{m.from?.name || m.from?.identity}</strong>
                        <p>{m.message}</p>
                      </div>
                    ))}
                  </div>
                  {failed && (
                    <p role="alert">
                      {ko
                        ? "전송 실패 · 다시 시도하세요"
                        : "Could not send. Try again."}
                    </p>
                  )}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!message.trim() || isSending) return;
                      fail(false);
                      try {
                        await send(message.trim());
                        write("");
                      } catch {
                        fail(true);
                      }
                    }}
                  >
                    <input
                      aria-label={ko ? "메시지" : "Message"}
                      placeholder={ko ? "메시지 입력" : "Message"}
                      value={message}
                      maxLength={1000}
                      disabled={isSending}
                      onChange={(e) => write(e.target.value)}
                    />
                    <button
                      className={css.action}
                      disabled={!message.trim() || isSending}
                      aria-label={ko ? "전송" : "Send"}
                    >
                      <Send size={17} />
                    </button>
                  </form>
                </>
              )}
            </aside>
          )}
        </div>
        {notice && (
          <div className={css.notice} role="status">
            {notice}
          </div>
        )}
        <footer>
          {controls}
          {tab("members", <Users size={18} />)}
          {room.mentor && tab("invite", <UserPlus size={18} />)}
          {tab("chat", <MessageCircle size={18} />)}
          {room.mentor && tab("notes", <NotebookPen size={18} />)}
          {room.mentor && (
            <button
              disabled={!room.canEnd}
              className={css.end}
              onClick={endForAll}
            >
              {ko ? "모두 종료하고 일지 작성" : "End for all and write journal"}
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
