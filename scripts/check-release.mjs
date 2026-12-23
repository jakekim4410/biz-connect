// Read-only checks for the requested production feature set.
import { PrismaClient } from "@prisma/client";
import { getVapidHeaders } from "web-push";
const env = process.env;
const groups = {
  "인증 및 DB": [
    "NEXTAUTH_SECRET",
    "NEXTAUTH_URL",
    "DATABASE_URL",
    "DIRECT_URL",
  ],
  Google: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  NAVER: ["NAVER_CLIENT_ID", "NAVER_CLIENT_SECRET"],
  LiveKit: ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"],
  Push: ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"],
  "메일·예약 작업": ["RESEND_API_KEY", "CRON_SECRET"],
};
function fail(reason) {
  console.error(reason);
  process.exitCode = 1;
}
for (const [group, names] of Object.entries(groups)) {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length) fail(group + " 설정 누락 · " + missing.join(", "));
}
if (env.NEXTAUTH_URL && !/^https:\/\//.test(env.NEXTAUTH_URL))
  fail("NEXTAUTH_URL에 HTTPS 주소가 필요합니다.");
if (env.LIVEKIT_URL && !/^wss:\/\//.test(env.LIVEKIT_URL))
  fail("LIVEKIT_URL에 wss 주소가 필요합니다.");
if (groups.Push.every((key) => env[key])) {
  try {
    getVapidHeaders(
      "https://fcm.googleapis.com",
      env.VAPID_SUBJECT,
      env.VAPID_PUBLIC_KEY,
      env.VAPID_PRIVATE_KEY,
      "aes128gcm",
    );
  } catch {
    fail("VAPID 설정을 확인하세요.");
  }
}
if (env.DATABASE_URL && env.DIRECT_URL) {
  const db = new PrismaClient();
  try {
    await Promise.all(
      [
        "user",
        "meeting",
        "timeSlot",
        "onePager",
        "message",
        "socialIdentity",
        "signupAccount","purchase",
        "memberAccess","interest","program","enrollment","slotOffer","outcome",
        "appNotice",
        "pushDevice",
        "videoRoom",
        "videoInvite",
        "mentoringJournal",
      ].map(async (name) => {
        try {
          await db[name].findFirst({ take: 1, where: { AND: [], OR: [] } });
        } catch {
          fail("DB 연결 또는 스키마 확인 필요 · " + name);
        }
      }),
    );
  } finally {
    await db.$disconnect();
  }
}
if (!process.exitCode)
  console.log(
    "환경변수와 스키마 확인 완료. 외부 서비스의 실계정 및 실기기 검증은 별도로 진행하세요.",
  );
