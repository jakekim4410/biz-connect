import {practiceRole} from "@/lib/practice";
import { db } from "@/lib/db";
import { currentId } from "@/lib/currentId";
import { confirm, paymentConfig, startOrder, reconcile } from "@/lib/payments";
import { orderPattern } from "@/lib/pass";
export const maxDuration = 70;
function error(status: number) {
  return Response.json({ error: status }, { status });
}
export async function POST(req: Request) {
  if(await practiceRole())return new Response(null,{status:403});
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("origin") !== new URL(process.env.NEXTAUTH_URL || req.url).origin
  )
    return error(403);
  const id = await currentId();
  if (!id) return error(401);
  const user = await db.user.findFirst({
    where: { id, approvalStatus: "APPROVED" },
    select: { role: true },
  });
  if (!user) return error(403);
  const config = paymentConfig();
  if (!config) return error(503);
  if (config.sandbox && user.role !== "ADMIN") return error(403);
  const body = await req.json().catch(() => null);
  if (!body) return error(400);
  try {
    if (body.action === "start") {
      const order = await startOrder(id);
      return order ? Response.json(order) : error(409);
    }
    if (typeof body.orderId !== "string" || !orderPattern.test(body.orderId))
      return error(400);
    const order = await db.purchase.findUnique({ where: { id: body.orderId } });
    if (!order || order.sandbox !== config.sandbox) return error(404);
    if (
      body.action === "refresh" &&
      (order.userId === id || user.role === "ADMIN")
    ) {
      return Response.json({
        status: await reconcile(order),
        sandbox: order.sandbox,
      });
    }
    if (order.userId !== id) return error(403);
    if (
      body.action !== "confirm" ||
      body.amount !== order.amount ||
      typeof body.paymentKey !== "string" ||
      !/^[-_a-zA-Z0-9]{1,200}$/.test(body.paymentKey)
    )
      return error(400);
    return Response.json({
      status: await confirm(order, body.paymentKey),
      sandbox: order.sandbox,
    });
  } catch {
    return error(502);
  }
}
