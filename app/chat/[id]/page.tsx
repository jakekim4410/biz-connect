import { currentId } from "@/lib/currentId";
import { activeDb } from "@/lib/practice";
import { notFound, redirect } from "next/navigation";
import MeetingChat from "@/components/MeetingChat";
export default async function Chat({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const db = await activeDb();
  const uid = await currentId();
  if (!uid) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) notFound();
  const company = { select: { companyName: true, companyNameEn: true } };
  const meeting = await db.meeting.findFirst({
    where: { id, OR: [{ buyerId: uid }, { sellerId: uid }, { picId: uid }] },
    select: {
      buyer: company,
      seller: company,
      pic: { select: { name: true, nameEn: true } },
    },
  });
  if (!meeting) notFound();
  return (
    <section className="mx-auto max-w-2xl p-3">
      <MeetingChat meetingId={id} currentUser={{ id: uid }} meeting={meeting} />
    </section>
  );
}
