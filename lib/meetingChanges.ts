import { activeDb } from "@/lib/practice";
import { notify } from "./notify";
import { type Kind } from "./noticeText";

export const participants = {
  id: true,
  buyerId: true,
  sellerId: true,
  picId: true,
} as const;
export function changed(
  kind: Kind,
  m: {
    id: number;
    buyerId: number;
    sellerId: number | null;
    picId: number | null;
  },
  actor?: number | null,
) {
  const ids = [m.buyerId, m.sellerId, m.picId].filter(
    (id) => id && id !== actor,
  );
  if (ids.length) notify(kind, ids, m.id);
}
export async function activeMeetings(slotId: number) {
  const db = await activeDb();
  return db.meeting.findMany({
    where: { timeSlotId: slotId, status: { in: ["PENDING", "CONFIRMED"] } },
    select: participants,
  });
}
