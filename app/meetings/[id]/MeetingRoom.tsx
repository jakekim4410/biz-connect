"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Camera, CameraOff, Mic, MicOff, PhoneOff, Video, ClipboardCheck } from "lucide-react";
import dynamic from "next/dynamic";
import { Invitations, MeetingClock } from "./MeetingTools";
import Link from "next/link";
import SoundCheck, { type Devices } from "./SoundCheck";
import { useI18n } from "@/lib/i18n";
import { request, startCall, type Journal, type Room, type Stage, type JoinMode } from "./call";

const GroupCall = dynamic(() => import("./GroupCall"), { ssr: false });
const button = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-bold text-sm disabled:opacity-50";
const primary = button + " text-white bg-blue-600 hover:bg-blue-700";

function JournalForm({ meetingId, journal, ko, notes }: { notes:string; meetingId: number; journal: Journal | null; ko: boolean }) {
  const [saved, setSaved] = useState(journal);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(!!notes && !journal?.submittedAt);
  const submitted = !!saved?.submittedAt;
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const final = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "submit";
    if (final && !confirm(ko ? "관리자에게 일지를 제출할까요? 제출 후에는 수정할 수 없습니다." : "Submit to the administrator? You cannot edit a submitted journal.")) return;
    setBusy(true);
    setNotice("");
    try {
      const { journal } = await request<{ journal: Journal }>(meetingId, final ? "submit" : "draft",
        { ...Object.fromEntries(form), version: saved?.updatedAt });
      setSaved(journal);
      setDirty(false);
      setNotice(final ? "" : ko ? "임시저장했습니다." : "Draft saved.");
    } catch (e) {
      setNotice(e instanceof Error && e.message === "409"
        ? (ko ? "다른 창에서 변경된 일지입니다. 입력 내용을 복사한 뒤 새로고침하세요." : "Changed in another tab. Copy your edits and reload.")
        : (ko ? "저장하지 못했습니다. 입력 내용과 연결을 확인하세요." : "Could not save. Check your entries and connection."));
    } finally { setBusy(false); }
  }
  return (
    <form onSubmit={save} onChange={() => { setDirty(true); setNotice(""); }} className="space-y-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-8">
      <h2 className="flex items-center gap-2 text-xl font-bold"><ClipboardCheck className="text-blue-600"/>{ko ? "멘토링 일지" : "Mentoring journal"}</h2>
      <p className="text-sm text-slate-600">{submitted
        ? (ko ? "제출 완료 · " : "Submitted · ") + new Date(saved!.submittedAt!).toLocaleString(ko ? "ko-KR" : "en-US")
        : ko ? "임시저장은 작성자만 볼 수 있습니다. 세 항목을 작성해 관리자에게 제출하세요." : "Drafts are private. Complete all fields to submit to the administrator."}</p>
      {notes && journal?.advice && !submitted && <details><summary>{ko?"회의 중 메모 보기":"View meeting notes"}</summary><p className="whitespace-pre-wrap break-words">{notes}</p></details>}
      <fieldset disabled={busy} className="space-y-5">
        {(["topic", "advice", "nextSteps"] as const).map((name,i) => (
          <label key={name} className="block font-semibold">
            {(ko ? ["멘토링 주제", "논의 내용과 멘토 의견", "후속 조치 및 실행 계획"] : ["Topic", "Discussion and advice", "Next steps"])[i]}
            <textarea placeholder={submitted ? undefined : (ko ? ["이번 미팅의 핵심 주제","논의한 문제와 멘토의 구체적인 제안","다음 단계의 담당자와 완료 예정일"] : ["Main focus of the session","Key challenges and recommendations","Actions, owners and target dates"])[i]} name={name} required readOnly={submitted} maxLength={i ? 4000 : 150} rows={i ? 5 : 2}
              defaultValue={name==="advice" && !submitted && notes && !journal?.advice ? notes : saved?.[name]} className="mt-2 block w-full rounded-xl border border-slate-300 p-3 font-normal read-only:bg-slate-50"/>
          </label>
        ))}
        {!submitted && <div className="flex flex-wrap justify-end gap-3">
          <button formNoValidate value="draft" className={button+" bg-slate-100"}>{ko ? "임시저장" : "Save draft"}</button>
          <button value="submit" className={primary}>{ko ? "일지 제출" : "Submit journal"}</button>
        </div>}
      </fieldset>
      <p role="status">{busy ? (ko ? "저장 중…" : "Saving…") : notice}</p>
    </form>
  );
}

export default function MeetingRoom({ meetingId }: { meetingId: number }) {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const [room, setRoom] = useState<Room>();
  const [mode,setMode]=useState<JoinMode>("video");
  const [deviceError,setDeviceError]=useState(false);
  const [changing,setChanging]=useState(false);
  const switchTrack=useRef<(kind:"video"|"audio")=>Promise<void>>(async()=>{});
  const [notes,setNotes]=useState("");
  const [joined, setJoined] = useState(false);
  const [sharing, setSharing] = useState(false);
  const share = useRef<() => Promise<void>>(async () => {});
  function update(snapshot: Room) {
    const received = Date.now();
    setRoom(previous => previous?.ended || (previous && previous.now > snapshot.now) ? previous : {...snapshot, received});
  }
  const [error, setError] = useState(false);
  const [stage, setStage] = useState<Stage>("ready");
  const [audio, setAudio] = useState(true);
  const [video, setVideo] = useState(true);
  const [devices, choose] = useState<Devices>({ mic: "", speaker: "" });
  const local = useRef<HTMLVideoElement>(null);
  const remote = useRef<HTMLVideoElement>(null);
  const stop = useRef<() => void>(() => {});
  const active = ["starting","waiting","connecting","live"].includes(stage);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const state = await request<Room>(meetingId, "load", {connected: joined});
        if (disposed) return;
        update(state);
        if (state.ended) stop.current();
        else timer = setTimeout(refresh, state.open ? 4500 : 15000);
      } catch {
        if (!disposed) { stop.current(); setError(true); }
      }
    }
    function leave() { setJoined(false); stop.current(); setStage("ready"); }
    void refresh();
    window.addEventListener("pagehide", leave);
    return () => {
      disposed = true;
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
      stop.current();
    };
  }, [meetingId, joined]);

  if (error) return <div className="p-10 text-center">{ko ? "미팅을 열 수 없습니다. 로그인과 참가 권한을 확인하세요." : "Unable to open the meeting. Check your sign-in and access."} <Link href="/" className="text-blue-700">BizConnect</Link></div>;
  if (!room) return <p className="p-10 text-center" role="status">{ko ? "미팅 확인 중…" : "Loading meeting…"}</p>;

  function finish() {
    stop.current();
    setRoom(prev => prev && { ...prev, ended: true });
  }
  async function endForAll() {
    if (!confirm(ko ? "모두의 회의를 종료하고 일지를 작성할까요? 다시 입장할 수 없습니다." : "End for everyone and open the journal? The meeting cannot reopen.")) return;
    try { await request(meetingId, "end"); finish(); }
    catch { alert(ko ? "종료 상태를 확인하지 못했습니다. 새로고침해 주세요." : "Could not confirm the end. Please refresh."); }
  }
  function join(choice:JoinMode){
    setMode(choice);
    setDeviceError(false);
    if(room?.group){setJoined(true);return}
    if(!room)return;
    setVideo(false);setAudio(false);
    const call=startCall(meetingId,room.mentor,local.current!,remote.current!,setStage,finish,devices,setSharing,choice,(audio,video)=>{setAudio(audio);setVideo(video)});
    stop.current=call.stop;
    share.current=call.toggleScreen;
    switchTrack.current=call.toggle;
  }
  async function toggle(kind:"audio"|"video"){
    setChanging(true);setDeviceError(false);
    try{await switchTrack.current(kind)}catch{setDeviceError(true)}finally{setChanging(false)}
  }
  const messages = {
    ready: ko ? "카메라가 없으면 음성으로 참여할 수 있습니다. 듣기 모드에서는 카메라와 마이크를 사용하지 않습니다." : "Join with audio if you have no camera. Listen only keeps both the camera and microphone off.",
    starting: ko ? "장치 연결 중…" : "Starting devices…",
    waiting: ko ? "상대방의 입장을 기다리고 있습니다." : "Waiting for the other participant…",
    connecting: ko ? "연결 중…" : "Connecting…",
    live: ko ? "통화 중" : "Connected",
    failed: ko ? "연결이 끊겼거나 다른 창에서 입장했습니다. 네트워크를 확인하고 다시 입장하세요." : "Connection lost or opened in another tab. Check your network and rejoin.",
    denied: ko ? "선택한 장치와 카메라·마이크 권한, HTTPS 연결을 확인하세요." : "Check the selected devices, permissions and your HTTPS connection.",
  };
  if(room.group && joined && !room.ended) return <GroupCall mode={mode} id={meetingId} ko={ko} devices={devices} onLeave={() => setJoined(false)} tools={{room,id:meetingId,update,endForAll,notes,setNotes}}/>;
  const format = (s: string) => new Date(s).toLocaleString(ko ? "ko-KR" : "en-US", {dateStyle:"medium",timeStyle:"short", timeZone:"UTC"});
  return (
    <div className="room-page mx-auto max-w-5xl space-y-5 p-4 sm:p-8">
      <Link href={meetingId<0?"/":room.invited ? "/" : room.mentor ? (room.ended ? "/buyer?tab=confirmed&filter=past" : "/buyer?tab=confirmed") : "/seller"} className="text-sm font-bold text-blue-700">← {ko ? "대시보드" : "Dashboard"}</Link>
      <header className="account-banner rounded-2xl">
        <span>{room.ended ? (ko ? "미팅 종료" : "Meeting ended") : meetingId<0?(ko?"즉석 미팅":"Instant meeting"): (ko ? "화상 미팅" : "Video meeting")}</span>
        <h1 className="break-words">{room.partner}</h1>
        <p className="text-sm mt-2">{format(room.startTime)} – {format(room.endTime)} UTC</p>
        <p className="text-sm mt-1">{ko ? "내 시간" : "Local time"} · {new Date(room.startTime).toLocaleString(ko ? "ko-KR" : "en-US")}</p>
        <p className="text-sm mt-1">{ko ? "최대 "+room.capacity+(meetingId<0?"명 · ":"명 · 예약 ") : "Up to "+room.capacity+" participants · "}{Math.round((Date.parse(room.endTime) - Date.parse(room.startTime)) / 60000)}{ko ? "분" : " min scheduled"}</p>
      </header>
      {room.ended ? room.mentor ? <JournalForm meetingId={meetingId} journal={room.journal} notes={notes} ko={ko}/> :
        <p className="rounded-xl bg-white p-6">{ko ? "미팅이 종료되었습니다. 참여해 주셔서 감사합니다." : "The meeting has ended. Thank you for joining."}</p>
        : <section className="space-y-5 rounded-2xl bg-white p-4 sm:p-6">
          <MeetingClock room={room} id={meetingId} ko={ko} update={update}/>

          <div hidden={!active} className="relative overflow-hidden rounded-xl bg-slate-950 aspect-video">
            <video autoPlay playsInline ref={remote} controls className="h-full w-full object-contain"/>
            <video muted autoPlay playsInline ref={local} className="absolute right-3 top-3 w-1/4 rounded-lg -scale-x-100"/>
          </div>
          <p role="status" className="text-center text-slate-600">{room.open ? messages[stage] : ko ? "시작 10분 전부터 입장할 수 있습니다." : "You can join 10 minutes before the scheduled start."}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {!active ? <>
              <button disabled={!room.open} className={primary} onClick={()=>join("video")}><Video size={18}/>{ko?"화상 미팅 입장":"Join video meeting"}</button>
              <button disabled={!room.open} className={button+" bg-blue-50 text-blue-800"} onClick={()=>join("audio")}><Mic size={18}/>{ko?"음성으로 입장":"Join with audio"}</button>
              <button disabled={!room.open} className={button+" bg-slate-100 text-slate-800"} onClick={()=>join("listen")}><Headphones size={18}/>{ko?"듣기만 하기":"Listen only"}</button>
            </> : <>
              <button className={button+" bg-slate-100"} disabled={changing||stage==="starting"} aria-pressed={audio} onClick={() => toggle("audio")}>{audio ? <Mic/> : <MicOff/>}{ko ? "마이크" : "Mic"}</button>
              <button className={button+" bg-slate-100"} disabled={changing||stage==="starting"} aria-pressed={video} onClick={() => toggle("video")}>{video ? <Camera/> : <CameraOff/>}{ko ? "카메라" : "Camera"}</button>
              {stage === "live" && typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
                <button className={button+" bg-blue-50 text-blue-800"} aria-pressed={sharing}
                  onClick={() => share.current().catch(() => alert(ko ? "화면 공유를 시작하지 못했습니다." : "Unable to share screen."))}>
                  {sharing ? (ko ? "공유 중지" : "Stop sharing") : (ko ? "화면 공유" : "Share screen")}
                </button>}
              <button className={button+" bg-rose-600 text-white"} onClick={() => { stop.current(); setStage("ready"); }}><PhoneOff size={18}/>{ko ? "나가기" : "Leave"}</button>
            </>}
          </div>
          {active && stage!=="starting" && <p className="text-center text-sm text-slate-600" role="status">{deviceError?(ko?"장치를 켤 수 없습니다. 연결과 권한을 확인하세요.":"Check device access."):!video&&!audio?(ko?"듣기 모드 · 카메라와 마이크 꺼짐":"Listening · Camera and microphone off"):!video?(ko?"음성으로 참여 중":"Audio only"):!audio?(ko?"마이크 꺼짐":"Microphone off"):""}</p>}
          {!active && meetingId>0 && <SoundCheck ko={ko} devices={devices} choose={choose}/>}
          {room.mentor && room.group && <Invitations room={room} id={meetingId} ko={ko} update={update}/>}
          {meetingId<0&&!joined&&<SoundCheck ko={ko} devices={devices} choose={choose}/>}
          {room.mentor && <div className="border-t border-slate-200 pt-4 text-center">
            <button disabled={!room.canEnd} onClick={endForAll} className={button+" text-rose-700 bg-rose-50"}>{ko ? "모두 종료하고 일지 작성" : "End for all and write journal"}</button>
            <p className="mt-2 text-sm text-slate-500">{ko ? "예정 종료 시각에 자동으로 종료됩니다. 대면 미팅도 종료 후 여기서 일지를 작성할 수 있습니다." : "The call ends at the scheduled time. You can also log an in-person meeting here."}</p>
          </div>}
        </section>}
    </div>
  );
}
