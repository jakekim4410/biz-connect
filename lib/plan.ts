import { db } from "./db";
export async function paidMember(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return db.user.findFirst({
    where: {
      id,
      approvalStatus: "APPROVED",
      OR: [
        { access: { paidUntil: { gt: new Date() } } },
        {
          purchases: {
            some: {
              sandbox: false,
              status: "DONE",
              validUntil: { gt: new Date() },
            },
          },
        },
      ],
    },
    select: { role: true },
  });
}
