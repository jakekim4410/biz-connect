import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import { capacity } from "./meetingTime";

const { LIVEKIT_URL: url, LIVEKIT_API_KEY: key, LIVEKIT_API_SECRET: secret } = process.env;
export const media = url && key && secret
  ? new RoomServiceClient(url.replace(/^ws/, "http"), key, secret)
  : null;

export function roomName(id: number, practice=false) {
  return (practice?"practice-bizconnect-":"bizconnect-") + id;
}

export async function issueEntry(id: number, uid: number, name: string, endTime: Date, practice=false) {
  if (!media) throw new Error("Missing media server");
  const room = roomName(id,practice);
  await media.createRoom({ name: room, maxParticipants: capacity, emptyTimeout: 120, departureTimeout: 15 });
  const ttl = Math.min(60, Math.floor((endTime.getTime() - Date.now()) / 1000));
  if (ttl <= 0) throw new Error("Meeting ended");
  const token = new AccessToken(key, secret, { identity: String(uid), name, ttl });
  token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false });
  return { url, token: await token.toJwt() };
}

export async function closeRoom(id: number, practice=false) {
  if (!media) return;
  try { await media.deleteRoom(roomName(id,practice)); }
  catch (e) {
    if ((e as { code?: string }).code !== "not_found") console.warn("Media room close failed", id);
  }
}
