"use client";

import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useLocalParticipant,
  useParticipants,
  useTracks,
  VideoTrack,
  useIsMuted,
  useIsSpeaking,
} from "@livekit/components-react";
import { ConnectionState, Track, type Participant } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Camera,
  CameraOff,
  MonitorUp,
  PhoneOff,
} from "lucide-react";
import { request, type JoinMode } from "./call";
import type { Devices } from "./SoundCheck";
import { capacity } from "@/lib/meetingTime";

function Tile({ person }: { person: Participant }) {
  const micOff = useIsMuted({
    participant: person,
    source: Track.Source.Microphone,
  });
  const cameraOff = useIsMuted({
    participant: person,
    source: Track.Source.Camera,
  });
  const speaking = useIsSpeaking(person);
  const camera = person.getTrackPublication(Track.Source.Camera);
  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-xl bg-slate-900 text-white ${speaking ? "ring-2 ring-emerald-400" : ""}`}
    >
      {!cameraOff && camera ? (
        <VideoTrack
          trackRef={{
            participant: person,
            source: Track.Source.Camera,
            publication: camera,
          }}
          className="size-full object-cover"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-2xl">
          {person.name?.[0]}
        </span>
      )}
      <span className="absolute bottom-1 left-1 max-w-[95%] truncate rounded-lg bg-black/65 px-2 py-1 text-xs">
        {micOff && <MicOff size={13} className="inline mr-1" />}
        {person.name}
      </span>
    </div>
  );
}

const control =
  "flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold disabled:opacity-50";
function Conference({
  ko,
  exit,
  mode,
  devices,
}: {
  ko: boolean;
  exit: () => void;
  mode: JoinMode;
  devices: Devices;
}) {
  const participants = useParticipants();
  const shares = useTracks([Track.Source.ScreenShare]);
  const {
    localParticipant: me,
    isMicrophoneEnabled: mic,
    isCameraEnabled: cam,
    isScreenShareEnabled: sharing,
  } = useLocalParticipant();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const state = useConnectionState();
  const started = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // LiveKit otherwise reserves an audio publication before permission is known.
  async function enableMic(preferred?: string) {
    if (me.getTrackPublication(Track.Source.Microphone))
      return me.setMicrophoneEnabled(true);
    const [track] = await me.createTracks({
      audio: preferred ? { deviceId: { exact: preferred } } : true,
      video: false,
    });
    if (!track) throw Error("No microphone");
    if (!mounted.current) {
      track.stop();
      return;
    }
    try {
      return await me.publishTrack(track);
    } catch (error) {
      track.stop();
      throw error;
    }
  }
  useEffect(() => {
    if (state !== ConnectionState.Connected || started.current) return;
    started.current = true;
    if (mode === "listen") return;
    setBusy(true);
    // Publish independently so a missing device never tears down the room.
    void Promise.allSettled([
      enableMic(devices.mic),
      mode === "video"
        ? me.setCameraEnabled(true, {
            resolution: { width: 640, height: 360, frameRate: 24 },
          })
        : Promise.resolve(),
    ])
      .then(([audio, video]) => {
        if (
          audio.status === "rejected" &&
          (mode === "audio" || video.status === "rejected")
        )
          setError(
            ko
              ? "마이크를 사용할 수 없어 듣기 모드로 참여 중입니다."
              : "Microphone unavailable. Joined in listen-only mode.",
          );
        else if (video.status === "rejected")
          setError(
            ko
              ? "카메라를 사용할 수 없어 음성으로 참여 중입니다."
              : "Camera unavailable. Joined with audio only.",
          );
        else if (audio.status === "rejected")
          setError(
            ko
              ? "마이크를 사용할 수 없습니다. 상대방의 소리는 들을 수 있습니다."
              : "Microphone unavailable. You can still hear others.",
          );
      })
      .finally(() => setBusy(false));
  }, [state, me, mode, devices.mic, ko]);
  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(
        ko
          ? "장치 또는 화면 공유 권한을 확인해 주세요."
          : "Check your device or screen sharing permissions.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <RoomAudioRenderer />
      <StartAudio
        className={control}
        label={ko ? "통화 소리 켜기" : "Enable sound"}
      />
      <p className="text-sm font-bold text-slate-700">
        {ko ? "참여자" : "Participants"} · {participants.length} / {capacity}
      </p>
      {shares.map((track) => (
        <div key={track.publication.trackSid}>
          <p className="text-sm">
            {track.participant.name} · {ko ? "공유 화면" : "Shared screen"}
          </p>
          <VideoTrack
            trackRef={track}
            controls
            className="w-full max-h-[66vh] rounded-xl bg-slate-950 object-contain"
          />
        </div>
      ))}
      <div
        className={`grid gap-2 ${shares.length ? "grid-cols-3 sm:grid-cols-6" : participants.length > 2 ? "grid-cols-2 md:grid-cols-3" : "sm:grid-cols-2"}`}
      >
        {participants.map((p) => (
          <Tile key={p.identity} person={p} />
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          className={control}
          disabled={busy}
          aria-pressed={mic}
          onClick={() =>
            change(() => (mic ? me.setMicrophoneEnabled(false) : enableMic()))
          }
        >
          {mic ? <Mic size={18} /> : <MicOff size={18} />}
          {ko ? "마이크" : "Mic"}
        </button>
        <button
          className={control}
          disabled={busy}
          aria-pressed={cam}
          onClick={() => change(() => me.setCameraEnabled(!cam))}
        >
          {cam ? <Camera size={18} /> : <CameraOff size={18} />}
          {ko ? "카메라" : "Camera"}
        </button>
        {typeof navigator.mediaDevices?.getDisplayMedia === "function" && (
          <button
            className={control}
            disabled={busy || (!sharing && shares.length > 0)}
            aria-pressed={sharing}
            onClick={() =>
              change(() => me.setScreenShareEnabled(!sharing, { audio: false }))
            }
          >
            <MonitorUp size={18} />
            {sharing
              ? ko
                ? "공유 중지"
                : "Stop sharing"
              : ko
                ? "화면 공유"
                : "Share screen"}
          </button>
        )}
        <button className={control + " text-rose-700"} onClick={exit}>
          <PhoneOff size={18} />
          {ko ? "나가기" : "Leave"}
        </button>
      </div>
      <p role="status" className="text-center text-sm text-slate-600">
        {state !== ConnectionState.Connected
          ? ko
            ? "회의 연결 중…"
            : "Connecting…"
          : error ||
            (!cam && !mic
              ? ko
                ? "듣기 모드 · 카메라와 마이크 꺼짐"
                : "Listening · Camera and microphone off"
              : !cam
                ? ko
                  ? "음성으로 참여 중"
                  : "Audio only"
                : "")}
      </p>
    </div>
  );
}

type Entry = { token: string; url: string; ended?: boolean };
export default function GroupCall({
  id,
  ko,
  devices,
  mode,
  onLeave,
}: {
  id: number;
  ko: boolean;
  devices: Devices;
  mode: JoinMode;
  onLeave: () => void;
}) {
  const [entry, setEntry] = useState<Entry>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let disposed = false;
    request<Entry>(id, "entry")
      .then((data) => {
        if (!disposed) {
          if (data.token) setEntry(data);
          else setError(true);
        }
      })
      .catch(() => {
        if (!disposed) setError(true);
      });
    return () => {
      disposed = true;
    };
  }, [id]);
  if (error)
    return (
      <div role="alert" className="text-center">
        {ko
          ? "회의 연결이 종료됐습니다. 네트워크와 입장 권한을 확인해 주세요."
          : "Disconnected. Check your connection and meeting access."}
        <button className={control + " mx-auto mt-3"} onClick={onLeave}>
          {ko ? "입장 화면으로" : "Back to lobby"}
        </button>
      </div>
    );
  if (!entry)
    return <p role="status">{ko ? "회의 연결 중…" : "Connecting…"}</p>;
  return (
    <LiveKitRoom
      serverUrl={entry.url}
      token={entry.token}
      audio={false}
      video={false}
      options={{
        audioOutput: devices.speaker
          ? { deviceId: devices.speaker }
          : undefined,
        dynacast: true,
      }}
      onDisconnected={() => setError(true)}
      onError={() => setError(true)}
    >
      <Conference ko={ko} mode={mode} devices={devices} exit={onLeave} />
    </LiveKitRoom>
  );
}
