require("./mock.cjs");
const assert = require("node:assert/strict");
assert.equal(
  process.env.DATABASE_URL,
  "postgresql://biztest@127.0.0.1:55486/postgres",
);
const original = global.fetch;
const ledger = new Map();
global.fetch = async (input, opts) => {
  const url = String(input.url || input);
  if (!url.startsWith("https://api.tosspayments.com/"))
    return original(input, opts);
  const headers = new Headers(opts.headers);
  assert.equal(
    headers.get("authorization"),
    "Basic " +
      Buffer.from(process.env.TOSS_SECRET_KEY + ":").toString("base64"),
  );
  if (opts.method === "POST") {
    const { paymentKey, orderId, amount } = JSON.parse(opts.body);
    assert.equal(amount, 19900);
    assert.equal(headers.get("idempotency-key"), orderId);
    if (paymentKey.startsWith("decline"))
      return Response.json({ code: "REJECT_CARD_PAYMENT" }, { status: 403 });
    const remote = {
      paymentKey,
      orderId,
      totalAmount: amount,
      balanceAmount: amount,
      currency: "KRW",
      status: "DONE",
      approvedAt: new Date().toISOString(),
    };
    ledger.set(orderId, remote);
    if (paymentKey.startsWith("network")) throw Error("timeout");
    if (paymentKey.startsWith("wrong"))
      return Response.json({ ...remote, totalAmount: 1 });
    return Response.json(remote);
  }
  const remote = ledger.get(url.split("/").pop());
  if (!remote) return Response.json({}, { status: 404 });
  if (remote.paymentKey.startsWith("refund"))
    return Response.json({ ...remote, status: "CANCELED", balanceAmount: 0 });
  return Response.json(remote);
};
