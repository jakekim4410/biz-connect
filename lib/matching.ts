import {notify} from "./notify";
import { currentId } from "./currentId";
import { activeDb } from "@/lib/practice";

type Role = "BUYER" | "SELLER";

export async function authorized(
  role: Role,
  owner: number | null,
  masterOnly = false,
) {
  const db = await activeDb();
  const id = await currentId();
  if (!id || !owner) return false;
  const user = await db.user.findFirst({
    where: { id, role, approvalStatus: "APPROVED" },
  });
  if (!user) return false;
  if (id === owner) return !masterOnly;
  return (
    user.isMaster &&
    !!(await db.user.findFirst({
      where: { id: owner, role, companyName: user.companyName },
    }))
  );
}

export async function ownsSlot(role: Role, id: number) {
  const db = await activeDb();
  const slot = await db.timeSlot.findUnique({ where: { id } });
  return (
    slot?.slotOwner === role &&
    authorized(role, role === "BUYER" ? slot.buyerId : slot.sellerId)
  );
}

export async function ownsMeeting(role: Role, id: number, direct = false) {
  const db = await activeDb();
  const m = await db.meeting.findUnique({ where: { id } });
  if (
    !m ||
    (direct &&
      (m.meetingType !== "DIRECT_REQUEST" ||
        m.requestedByRole === role ||
        m.status !== "PENDING"))
  )
    return false;
  return authorized(role, role === "BUYER" ? m.buyerId : m.sellerId);
}

export async function confirmSlot(
  slotId: number,
  id: number,
  picId: number,
  rejectionReason: string,
) {
  const db = await activeDb();
  return db.$transaction(async (tx) => {
    const slot = await tx.timeSlot.update({
      where: { id: slotId, status: "OPEN" },
      data: { status: "CLOSED" },
    });
    const meeting = await tx.meeting.update({
      where: { id, timeSlotId: slotId, status: "PENDING" },
      data: { status: "CONFIRMED", location: slot.location, picId },
      include: { buyer: true, seller: true, timeSlot: true },
    });
    const lost=await tx.meeting.updateManyAndReturn({
      where: { timeSlotId: slotId, status: "PENDING" },
      data: { status: "REJECTED", picId, rejectionReason },
    });
    if(lost.length) notify("retry",lost.map(m=>slot.slotOwner==="SELLER"?m.buyerId:m.sellerId));
    return meeting;
  });
}
