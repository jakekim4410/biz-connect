import type { Devices } from "./SoundCheck";

export type Journal = {
  topic: string;
  advice: string;
  nextSteps: string;
  updatedAt: string;
  submittedAt: string | null;
};

export type Room = {
  practice?: boolean;
  mentor: boolean;
  group: boolean;
  invited: boolean;
  capacity: number;
  guests: {id:number; name:string; company:string}[];
  now: string;
  received: number;
  startTime: string;
  endTime: string;
  partner: string;
  ended: boolean;
  open: boolean;
  canEnd: boolean;
  journal: Journal | null;
};

export async function request<T>(meetingId: number, action: string, data: object = {}): Promise<T> {
  const result = await fetch(meetingId<0?"/api/instant":"/api/mentoring", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, meetingId:Math.abs(meetingId), action }),
    keepalive: action === "leave", signal: AbortSignal.timeout(15000),
  });
  if (!result.ok) throw new Error(String(result.status));
  return result.json();
}

type Signal = { peer?: string; sdp?: string; ended?: boolean };
type Entry = { key: string; iceServers: RTCIceServer[]; ended?: boolean };
export type JoinMode = "video" | "audio" | "listen";
export type Stage = "ready" | "starting" | "waiting" | "connecting" | "live" | "failed" | "denied";

// Send one complete SDP per side, including gathered ICE candidates.
async function describe(pc: RTCPeerConnection, mentor: boolean) {
  await pc.setLocalDescription(mentor ? await pc.createOffer() : await pc.createAnswer());
  if (pc.iceGatheringState !== "complete") {
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, 5000);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === "complete") {
          clearTimeout(timer);
          resolve();
        }
      };
    });
  }
  return pc.localDescription?.sdp;
}

export function startCall(meetingId: number, mentor: boolean, local: HTMLVideoElement,
  remote: HTMLVideoElement, stage: (stage: Stage) => void, ended: () => void, devices: Devices,
  shared: (enabled: boolean) => void, mode: JoinMode, media: (audio:boolean,video:boolean)=>void) {
  let stream: MediaStream | undefined;
  let screen: MediaStreamTrack | undefined;
  let picking = false;
  function releaseScreen() {
    if (!screen) return;
    screen.stop();
    screen = undefined;
    shared(false);
  }
  async function toggleScreen() {
    const sender = pc?.getTransceivers().find(t => t.receiver.track.kind === "video")?.sender;
    const camera = stream?.getVideoTracks()[0];
    if (stopped || !sender || picking) return;
    if (screen) {
      releaseScreen();
      await sender.replaceTrack(camera??null);
      return;
    }
    picking = true;
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = display.getVideoTracks()[0];
      if (stopped || !pc?.getSenders().includes(sender)) { track.stop(); return; }
      screen = track;
      await sender.replaceTrack(track);
      if (track !== screen) return;
      shared(true);
      track.onended = () => { if (screen === track) void toggleScreen().catch(fail); };
    } catch (e) {
      releaseScreen();
      throw e;
    } finally { picking = false; }
  }
  let pc: RTCPeerConnection | undefined;
  let key = "";
  let peer = "";
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  let deadline: ReturnType<typeof setTimeout>;

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(deadline);
    releaseScreen();
    pc?.close();
    stream?.getTracks().forEach(track => track.stop());
    local.srcObject = remote.srcObject = null;
    if (key) void request(meetingId, "leave", { key }).catch(() => {});
  }

  function fail() {
    if (stopped) return;
    stop();
    stage("failed");
  }

  async function poll(iceServers: RTCIceServer[]) {
    const state = await request<Signal>(meetingId, "poll", { key });
    if (stopped) return;
    if (state.ended) { stop(); ended(); return; }
    if (state.peer !== peer) {
      releaseScreen();
      pc?.close();
      pc = undefined;
      clearTimeout(deadline);
      remote.srcObject = null;
      peer = state.peer || "";
      stage(peer ? "connecting" : "waiting");
    }
    if (peer && stream && !pc && (mentor || state.sdp)) {
      const connection = new RTCPeerConnection({ iceServers });
      pc = connection;
      deadline = setTimeout(fail, 45000);
      const incoming=new MediaStream();
      connection.ontrack = event => {
        if(stopped||pc!==connection)return;
        incoming.addTrack(event.track);
        remote.srcObject = incoming;
      };
      connection.onconnectionstatechange = () => {
        if (stopped || pc !== connection) return;
        if (connection.connectionState === "connected") {
          clearTimeout(deadline);
          stage("live");
        } else if (connection.connectionState === "failed") fail();
        else if (connection.connectionState === "disconnected") {
          stage("connecting");
          clearTimeout(deadline);
          deadline = setTimeout(fail, 15000);
        }
      };
      if (!mentor) await connection.setRemoteDescription({ type: "offer", sdp: state.sdp });
      // Keep both media channels negotiated even when neither device is present.
      for(const kind of ["audio","video"] as const){
        const t=connection.getTransceivers().find(t=>t.receiver.track.kind===kind) ?? connection.addTransceiver(kind,{direction:"sendrecv"});
        t.direction="sendrecv";
        const track=stream.getTracks().find(t=>t.kind===kind);
        if(track)await t.sender.replaceTrack(track);
      }
      const sdp = await describe(connection, mentor);
      if (stopped) return;
      await request(meetingId, "signal", { key, peer, sdp });
    } else if (mentor && state.sdp && pc && !pc.remoteDescription) {
      await pc.setRemoteDescription({ type: "answer", sdp: state.sdp });
    }
    if (!stopped) timer = setTimeout(() => poll(iceServers).catch(fail), pc?.connectionState === "connected" ? 4000 : 1100);
  }

  async function acquire(kind:"audio"|"video", preferred=false){
    const input=await navigator.mediaDevices.getUserMedia(kind==="video"?{video:true}:{audio: preferred && devices.mic ? {deviceId:{exact:devices.mic}}:true});
    const track=input.getTracks()[0];
    if(stopped){track?.stop();return}
    if(!track || !stream)return;
    stream.addTrack(track);
    try{
      const sender=pc?.getTransceivers().find(t=>t.receiver.track.kind===kind)?.sender;
      if(sender && !(screen && kind==="video")) await sender.replaceTrack(track);
    }catch(e){stream.removeTrack(track);track.stop();throw e}
  }
  function report(){
    if(stream&&!stopped)media(stream.getAudioTracks().some(t=>t.enabled&&t.readyState==="live"),stream.getVideoTracks().some(t=>t.enabled&&t.readyState==="live"));
  }
  async function toggle(kind:"audio"|"video"){
    if(!stream || stopped)return;
    const track=stream.getTracks().find(t=>t.kind===kind&&t.readyState==="live");
    if(track)track.enabled=!track.enabled;
    else await acquire(kind);
    report();
  }
  async function join() {
    stage("starting");
    stream=new MediaStream();
    if (typeof remote.setSinkId === "function" && remote.sinkId !== devices.speaker) {
      await remote.setSinkId(devices.speaker).catch(()=>{});
    }
    if(stopped)return;
    await Promise.allSettled([mode!=="listen"&&acquire("audio",true),mode==="video"&&acquire("video")]);
    if(stopped)return;
    local.srcObject=stream;
    report();
    const entry = await request<Entry>(meetingId, "join");
    if (stopped) {
      if (entry.key) void request(meetingId, "leave", { key: entry.key }).catch(() => {});
      return;
    }
    if (entry.ended) { stop(); ended(); return; }
    key = entry.key;
    stage("waiting");
    await poll(entry.iceServers);
  }
  void join().catch(fail);
  return { stop, toggleScreen, toggle };
}
