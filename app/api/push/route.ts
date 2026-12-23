import {activeDb, isReviewer, practiceRole} from "@/lib/practice";
import { currentId } from "@/lib/currentId";
import { publicKey } from "@/lib/notify";

export async function GET() {
  return Response.json(
    { configured: !!publicKey },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if(await practiceRole() && !await isReviewer())return new Response(null,{status:403});
  const db = await activeDb();
  const userId = await currentId();
  if (!userId) return new Response(null, { status: 401 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const { endpoint, keys, remove } = await req.json().catch(() => ({}));
  const bad = () => new Response(null, { status: 400 });
  if (typeof endpoint !== "string" || endpoint.length > 2048) return bad();
  if (remove) {
    await db.pushDevice.deleteMany({ where: { userId, endpoint } });
  } else {
    if (!publicKey || !URL.canParse(endpoint)) return bad();
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.port ||
      url.username ||
      url.password ||
      !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
        url.hostname,
      )
    )
      return bad();
    if (
      typeof keys?.p256dh !== "string" ||
      typeof keys?.auth !== "string" ||
      !/^[A-Za-z0-9_-]{87}$/.test(keys.p256dh) ||
      !/^[A-Za-z0-9_-]{22}$/.test(keys.auth)
    )
      return bad();
    const data = { userId, p256dh: keys.p256dh, auth: keys.auth };
    const previous = await db.pushDevice.findUnique({
      where: { endpoint },
      select: { userId: true },
    });
    await db.pushDevice.upsert({
      where: { endpoint },
      create: { ...data, endpoint },
      update:
        previous?.userId === userId
          ? data
          : {
              ...data,
              testId: null,
              testChat: null,
              testInvite: null,
              testAt: null,
            },
    });
  }
  return new Response(null, { status: 204 });
}
