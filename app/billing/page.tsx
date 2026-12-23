import { redirect } from "next/navigation";
import { activeDb,isPractice } from "@/lib/practice";
import { currentId } from "@/lib/currentId";
import { paidMember } from "@/lib/plan";
import { paymentConfig } from "@/lib/payments";
import Checkout from "./Checkout";
export const metadata = { referrer: "same-origin" as const };
export default async function Page() {
  const db = await activeDb();
  const id = await currentId();
  const member = await db.user.findFirst({
    where: { id, approvalStatus: "APPROVED" },
    select: { role: true },
  });
  if (!member) redirect("/login");
  const admin = member.role === "ADMIN";
  const config = isPractice(db)?null:paymentConfig();
  const mode =
    !config || (config.sandbox && !admin)
      ? "off"
      : config.sandbox
        ? "test"
        : "live";
  const [orders, active] = await Promise.all([
    db.purchase.findMany({
      where: admin ? {} : { userId: id },
      select: {
        id: true,
        status: true,
        sandbox: true,
        createdAt: true,
        amount: true,
        validUntil: true,
        ...(admin ? { user: { select: { companyName: true, id: true } } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    paidMember(id),
  ]);
  return (
    <Checkout
      mode={mode}
      admin={admin}
      active={!!active}
      orders={orders.map((o) => ({
        ...o,
        owner: admin ? o.user?.companyName + " #" + o.user?.id : "",
        mine: !admin || o.user?.id === id,
      }))}
    />
  );
}
