"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Play, Volume2 } from "lucide-react";

export type Devices = { mic: string; speaker: string };
type Mode = "idle" | "asking" | "recording" | "tone" | "replay";
const btn = "inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold bg-blue-50 text-blue-800 hover:bg-blue-100 disabled:opacity-50";
const select = "block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-sm";

export default function SoundCheck({ ko, devices, choose }: {
  ko: boolean;
  devices: Devices;
  choose: (value: Devices) => void;
}) {
  const [list, setList] = useState<MediaDeviceInfo[]>([]);
  const [mode, setMode] = useState<Mode>("idle");
  const [clip, setClip] = useState("");
  const [message, setMessage] = useState("");
  const [level, setLevel] = useState(0);
  const [seconds, setSeconds] = useState(5);
  const player = useRef<HTMLAudioElement>(null);
  const cancel = useRef<() => void>(() => {});
  const currentURL = useRef("");
  const t = (kr: string, en: string) => ko ? kr : en;

  function discard() {
    if (currentURL.current) URL.revokeObjectURL(currentURL.current);
    currentURL.current = "";
  }

  useEffect(() => {
    const media = navigator.mediaDevices;
    const audio = player.current;
    async function refresh() {
      const all = await media?.enumerateDevices().catch(() => []);
      if (all) setList(all.filter(d => d.deviceId && d.deviceId !== "default"));
    }
    function cleanup() {
      cancel.current();
      audio?.pause();
      audio?.removeAttribute("src");
      audio?.load();
      discard();
    }
    function reset() {
      cleanup();
      setClip("");
      setLevel(0);
      setMode("idle");
    }
    void refresh();
    media?.addEventListener("devicechange", refresh);
    window.addEventListener("pagehide", reset);
    return () => {
      media?.removeEventListener("devicechange", refresh);
      window.removeEventListener("pagehide", reset);
      cleanup();
    };
  }, []);

  async function record() {
    cancel.current();
    discard();
    setClip("");
    setMessage("");
    setSeconds(5);
    setMode("asking");
    let disposed = false;
    let stream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let context: AudioContext | undefined;
    let interval: number;
    let timeout: number;
    function release() {
      clearInterval(interval);
      clearTimeout(timeout);
      if (recorder?.state === "recording") recorder.stop();
      stream?.getTracks().forEach(track => track.stop());
      if (context && context.state !== "closed") void context.close();
      context = undefined;
    }
    cancel.current = () => { disposed = true; release(); };
    try {
      context = new AudioContext();
      void context.resume().catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({
        audio: devices.mic ? { deviceId: { exact: devices.mic } } : true,
      });
      if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
      void navigator.mediaDevices.enumerateDevices().then(all => {
        if (!disposed) setList(all.filter(d => d.deviceId && d.deviceId !== "default"));
      }).catch(() => {});
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const chunks: Blob[] = [];
      let peak = 0;
      if (typeof MediaRecorder !== "undefined") {
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = () => {
          if (disposed) return;
          if (!chunks.length) {
            setMessage(t("녹음된 소리가 없습니다. 다시 시도하세요.", "No recording was captured. Try again."));
            return;
          }
          currentURL.current = URL.createObjectURL(new Blob(chunks, { type: chunks[0].type }));
          setClip(currentURL.current);
        };
        recorder.start();
      }
      setMode("recording");
      const started = performance.now();
      interval = window.setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, n) => sum + n*n, 0) / samples.length);
        peak = Math.max(peak, rms);
        setLevel(Math.min(100, Math.round(rms * 500)));
        setSeconds(Math.max(1, Math.ceil(5 - (performance.now() - started) / 1000)));
      }, 65);
      timeout = window.setTimeout(() => {
        release();
        setLevel(0);
        setMode("idle");
        setMessage(peak < 0.005
          ? t("입력이 약합니다. 음소거와 마이크 선택을 확인하세요.", "Low signal. Check your microphone and mute settings.")
          : recorder ? t("입력이 감지됐습니다. 내 목소리를 들어보세요.", "Sound detected. Play your sample.")
          : t("입력이 감지됐습니다. 이 브라우저는 녹음을 지원하지 않습니다.", "Sound detected. Recording is unavailable in this browser."));
      }, 5000);
    } catch {
      if (disposed) return;
      cancel.current();
      setMode("idle");
      setMessage(t("마이크를 사용할 수 없습니다. 권한과 연결 상태를 확인한 뒤 다시 시도하세요.", "Check microphone permissions and the selected device, then retry."));
    }
  }

  async function play(kind: "tone" | "replay") {
    const audio = player.current!;
    let stopped = false;
    cancel.current = () => { stopped = true; audio.pause(); };
    setMode(kind);
    setMessage("");
    try {
      if (typeof audio.setSinkId === "function") await audio.setSinkId(devices.speaker);
      if (stopped) return;
      audio.src = kind === "tone" ? "/speaker-check.wav" : clip;
      await audio.play();
    } catch {
      if (stopped) return;
      setMode("idle");
      setMessage(t("재생할 수 없습니다. 기본 스피커를 선택하고 다시 시도하세요.", "Playback failed. Try the default output."));
    }
  }

  const inputs = list.filter(d => d.kind === "audioinput");
  const outputs = list.filter(d => d.kind === "audiooutput");
  const busy = mode !== "idle";
  const canChoose = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;
  return (
    <div className="rounded-2xl border border-slate-200 p-4 space-y-4">
      <audio ref={player} onEnded={() => {
        setMode("idle");
        setMessage(t("소리가 들리지 않으면 출력 장치와 볼륨을 확인하세요.", "No sound? Check your output device and volume."));
      }}/>
      <h2 className="font-bold text-lg">{t("입장 전 음향 테스트", "Check your audio")}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <label className="flex items-center gap-2 font-semibold" htmlFor="mic"><Mic size={18}/>{t("마이크", "Microphone")}</label>
          <select id="mic" className={select} disabled={busy} value={devices.mic} onChange={e => {
            cancel.current(); discard(); setClip(""); setMessage(""); choose({...devices, mic: e.target.value});
          }}>
            <option value="">{t("기본 마이크", "Default microphone")}</option>
            {devices.mic && !inputs.some(d => d.deviceId === devices.mic) && <option value={devices.mic} disabled>{t("마이크를 다시 선택하세요", "Reselect microphone")}</option>}
            {inputs.map((d,i) => <option key={d.deviceId} value={d.deviceId}>{d.label || "Mic "+(i+1)}</option>)}
          </select>
          <div role="meter" aria-label={t("입력 크기","Input level")} aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} className="h-2 bg-slate-100 overflow-hidden rounded-full">
            <div className="h-full bg-emerald-500 transition-[width] duration-75" style={{width: level+"%"}}/>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={btn} disabled={busy} onClick={record}>{t("5초 마이크 테스트", "Test mic for 5s")}</button>
            {clip && <button className={btn} disabled={busy} onClick={() => play("replay")}><Play size={15}/>{t("다시 듣기", "Play recording")}</button>}
          </div>
        </div>
        <div className="min-w-0 space-y-3">
          <label className="flex items-center gap-2 font-semibold" htmlFor="speaker"><Volume2 size={18}/>{t("스피커", "Speaker")}</label>
          <select id="speaker" disabled={!canChoose || busy} className={select} value={devices.speaker}
            onChange={e => { setMessage(""); choose({...devices, speaker: e.target.value}); }}>
            <option value="">{t("기본 스피커", "Default speaker")}</option>
            {devices.speaker && !outputs.some(d => d.deviceId === devices.speaker) && <option value={devices.speaker} disabled>{t("스피커를 다시 선택하세요", "Reselect speaker")}</option>}
            {canChoose && outputs.map((d,i) => <option key={d.deviceId} value={d.deviceId}>{d.label || "Speaker "+(i+1)}</option>)}
          </select>
          <button className={btn} disabled={busy} onClick={() => play("tone")}><Volume2 size={16}/>{t("시험음 재생", "Play test sound")}</button>
          {!canChoose && <p className="text-xs text-slate-600">{t("출력 장치는 기기 설정에서 변경하세요.", "Choose the output in system settings.")}</p>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm text-blue-800 has-[span:empty]:hidden">
        <span role="status">{mode === "asking" ? t("마이크 사용을 허용하세요.", "Allow microphone access.")
          : mode === "recording" ? t("말씀해 주세요. 녹음 중 · ", "Speak now. Recording · ")+seconds+"s"
          : mode === "tone" ? t("세 가지 높이의 소리가 들리나요?", "Can you hear three notes?")
          : mode === "replay" ? t("녹음 재생 중…", "Playing recording…") : message}</span>
        {busy && <button className={btn+" shrink-0"} onClick={() => { cancel.current(); setLevel(0); setMode("idle"); }}>{t("중지", "Stop")}</button>}
      </div>
      <p className="text-xs text-slate-600">{t("테스트 녹음은 이 기기에서만 재생되며 입장하거나 페이지를 떠나면 삭제됩니다.", "Your test recording stays on this device and is discarded when you join or leave this page.")}</p>
    </div>
  );
}
