import "server-only";
import { db } from "./db";
import { days, price, product } from "./pass";
import type { Purchase } from "@prisma/client";
import { paidMember } from "./plan";

export function paymentConfig() {
  const {
    TOSS_MODE: mode,
    TOSS_CLIENT_KEY: client,
    TOSS_SECRET_KEY: secret,
  } = process.env;
  if ((mode !== "test" && mode !== "live") || !client || !secret) return null;
  const individual =
    client.startsWith(mode + "_ck_") && secret.startsWith(mode + "_sk_");
  const widget =
    client.startsWith(mode + "_gck_") && secret.startsWith(mode + "_gsk_");
  if (!individual && !widget) return null;
  if (
    mode === "live" &&
    process.env.VERCEL_ENV &&
    process.env.VERCEL_ENV !== "production"
  )
    return null;
  return { client, secret, sandbox: mode === "test" };
}
// Serialize only the public checkout state, never the credential pair.
export function checkoutMode(admin: boolean, practice: boolean) {
  if (practice) return "practice";
  const config = paymentConfig();
  if (!config) return "off";
  if (!config.sandbox) return "live";
  return admin ? "test" : "preview";
}
const day = 86400000;
export async function startOrder(userId: number) {
  const config = paymentConfig();
  if (!config || (await paidMember(userId))) return null;
  const pendingFor = (config.sandbox ? "test:" : "live:") + userId;
  const order = await db.purchase.upsert({
    where: { pendingFor },
    create: { pendingFor, userId, amount: price, sandbox: config.sandbox },
    update: {},
  });
  if (order.status !== "CREATED" || order.amount !== price) return null;
  return {
    orderId: order.id,
    amount: order.amount,
    orderName: product,
    clientKey: config.client,
    sandbox: order.sandbox,
  };
}
type TossResult = {
  orderId: string;
  paymentKey: string;
  totalAmount: number;
  balanceAmount: number;
  status: string;
  currency: string;
  approvedAt?: string;
  code?: string;
};
async function request(order: Purchase, key?: string): Promise<TossResult> {
  const cfg = paymentConfig();
  if (!cfg || cfg.sandbox !== order.sandbox) throw Error("MODE");
  const r = await fetch(
    "https://api.tosspayments.com/v1/payments/" +
      (key ? "confirm" : "orders/" + order.id),
    {
      method: key ? "POST" : "GET",
      headers: {
        Authorization:
          "Basic " + Buffer.from(cfg.secret + ":").toString("base64"),
        "Content-Type": "application/json",
        ...(key ? { "Idempotency-Key": order.id } : {}),
      },
      body: key
        ? JSON.stringify({
            paymentKey: key,
            orderId: order.id,
            amount: order.amount,
          })
        : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!r.ok) {
    const data = await r.json().catch(() => null);
    if (
      key &&
      [
        "NOT_FOUND_PAYMENT_SESSION",
        "REJECT_CARD_PAYMENT",
        "REJECT_CARD_COMPANY",
        "INVALID_REJECT_CARD",
        "INVALID_STOPPED_CARD",
      ].includes(data?.code)
    ) {
      return {
        orderId: order.id,
        paymentKey: key,
        currency: "KRW",
        totalAmount: order.amount,
        balanceAmount: 0,
        status:
          data.code === "NOT_FOUND_PAYMENT_SESSION" ? "EXPIRED" : "ABORTED",
      } satisfies TossResult;
    }
    throw Error("GATEWAY");
  }
  return (await r.json()) as TossResult;
}
async function settle(order: Purchase, remote: TossResult) {
  if (
    remote.orderId !== order.id ||
    remote.currency !== "KRW" ||
    remote.totalAmount !== order.amount ||
    order.amount !== price ||
    !remote.paymentKey ||
    remote.paymentKey !== order.paymentKey
  )
    throw Error("MISMATCH");
  const checkedAt = new Date();
  if (remote.status === "DONE") {
    if (
      remote.balanceAmount !== order.amount ||
      !remote.approvedAt ||
      !Number.isFinite(Date.parse(remote.approvedAt))
    )
      throw Error("MISMATCH");
    const approvedAt = new Date(remote.approvedAt);
    // Terminal cancellations cannot be reopened by a delayed success callback.
    await db.purchase.updateMany({
      where: {
        id: order.id,
        status: "CONFIRMING",
        paymentKey: remote.paymentKey,
      },
      data: {
        status: "DONE",
        approvedAt,
        validUntil: order.sandbox ? null : new Date(+approvedAt + days * day),
        pendingFor: null,
        checkedAt,
      },
    });
  } else if (
    ["CANCELED", "EXPIRED", "ABORTED", "PARTIAL_CANCELED"].includes(
      remote.status,
    )
  ) {
    const partial = remote.status === "PARTIAL_CANCELED";
    await db.purchase.updateMany({
      where: {
        id: order.id,
        status: {
          in: ["CONFIRMING", "DONE", ...(partial ? [] : ["PARTIAL_CANCELED"])],
        },
      },
      data: {
        status: remote.status,
        pendingFor: null,
        validUntil: null,
        checkedAt,
      },
    });
  }
  await db.purchase.updateMany({
    where: { id: order.id },
    data: { checkedAt },
  });
  return (await db.purchase.findUniqueOrThrow({ where: { id: order.id } }))
    .status;
}
export async function reconcile(order: Purchase) {
  if (
    !order.paymentKey ||
    !["CONFIRMING", "DONE", "PARTIAL_CANCELED"].includes(order.status)
  )
    return order.status;
  return settle(order, await request(order));
}
export async function confirm(order: Purchase, key: string) {
  if (order.status === "DONE" && key === order.paymentKey) return "DONE";
  if (order.status === "CREATED") {
    if (await paidMember(order.userId!)) throw Error("ACTIVE");
    const claim = await db.purchase.updateMany({
      where: { id: order.id, status: "CREATED" },
      data: { status: "CONFIRMING", paymentKey: key },
    });
    if (!claim.count) return "CONFIRMING";
  }
  const current = await db.purchase.findUniqueOrThrow({
    where: { id: order.id },
  });
  if (current.paymentKey !== key) throw Error("MISMATCH");
  if (current.status !== "CONFIRMING") return current.status;
  if (order.status === "CONFIRMING") return reconcile(current);
  let remote: TossResult;
  try {
    remote = await request(current, key);
  } catch {
    return reconcile(current);
  }
  return settle(current, remote);
}
export async function checkPending() {
  const config = paymentConfig();
  if (!config) return;
  const orders = await db.purchase.findMany({
    where: {
      sandbox: config.sandbox,
      OR: [
        { status: "CONFIRMING" },
        { status: "DONE", validUntil: { gt: new Date() } },
      ],
    },
    orderBy: { checkedAt: { sort: "asc", nulls: "first" } },
    take: 20,
  });
  await Promise.allSettled(orders.map((order) => reconcile(order)));
}
