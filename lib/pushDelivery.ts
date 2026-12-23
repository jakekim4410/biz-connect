import * as webpush from "web-push";
import { createECDH } from "node:crypto";
import { db } from "./db";
import type { PushDevice } from "@prisma/client";

function configure() {
  const {
    VAPID_SUBJECT: subject,
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
  } = process.env;
  if (!subject || !publicKey || !privateKey) return;
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(Buffer.from(privateKey, "base64url"));
    if (pair.getPublicKey().toString("base64url") !== publicKey) return;
    return { subject, publicKey, privateKey };
  } catch {
    return;
  }
}
const vapidDetails = configure();
export const publicKey = vapidDetails?.publicKey;
type Payload = {
  body: string;
  url: string;
  tag: string;
  testId?: string;
  sample?: "chat" | "invite";
};
export async function deliver(
  device: PushDevice,
  payload: Payload,
  urgent: boolean,
  storage = db,
) {
  if (!vapidDetails) return "failed";
  const { endpoint, p256dh, auth, userId } = device;
  try {
    await webpush.sendNotification(
      { endpoint, keys: { p256dh, auth } },
      JSON.stringify(payload),
      {
        vapidDetails,
        TTL: payload.testId ? 120 : 1800,
        urgency: urgent ? "high" : "normal",
        timeout: 8000,
      },
    );
    return "accepted";
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      await storage.pushDevice.deleteMany({ where: { endpoint, userId, auth } });
    } else console.warn("Push delivery unavailable", status ?? "network");
    return "failed";
  }
}
