import Link from "next/link";
import { activeDb } from "@/lib/practice";

export default async function InvitedMeetings({ userId }: {userId: number}) {
  const db = await activeDb();
  if (!process.env.LIVEKIT_URL || !process.env.LIVEKIT_API_KEY || !process.env.LIVEKIT_API_SECRET) return null;
  const list = await db.meeting.findMany({
    where: {
      videoInvites: { some: { userId } }, status: {in:["ACCEPTED","CONFIRMED"]},
      timeSlot: {endTime: {gt:new Date()}},
      OR: [{videoRoom: null}, {videoRoom: {endedAt: null}}],
    },
    select: {id:true, timeSlot:{select:{startTime:true}}, buyer:{select:{companyName:true}}, seller:{select:{companyName:true}}},
    orderBy: {timeSlot: {startTime:"asc"}},
  });
  if (!list.length) return null;
  return <section className="mx-auto max-w-6xl p-4 space-y-2">
    <h2 className="font-bold">초대받은 화상 미팅 · Video invitations</h2>
    {list.map(m => <Link href={`/meetings/${m.id}`} key={m.id} className="block rounded-xl bg-indigo-900 text-white p-4">
      {m.buyer.companyName} · {m.seller.companyName} · {m.timeSlot?.startTime.toISOString().slice(0,16).replace("T"," ")} UTC ↗
    </Link>)}
  </section>;
}
