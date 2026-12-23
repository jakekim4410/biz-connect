import { db } from "@/lib/db";
import { orderPattern } from "@/lib/pass";
import { paymentConfig, reconcile } from "@/lib/payments";
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const id = body?.data?.orderId;
  if (
    body?.eventType !== "PAYMENT_STATUS_CHANGED" ||
    typeof id !== "string" ||
    !orderPattern.test(id)
  )
    return new Response(null, { status: 204 });
  const order = await db.purchase.findUnique({ where: { id } });
  // A notification alone is never proof of payment or cancellation.
  if (
    order?.paymentKey &&
    order.paymentKey === body.data.paymentKey &&
    order.sandbox === paymentConfig()?.sandbox
  ) {
    try {
      await reconcile(order);
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  return new Response(null, { status: 204 });
}
