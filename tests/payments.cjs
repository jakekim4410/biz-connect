const assert = require("node:assert/strict");
assert.equal(
  process.env.DATABASE_URL,
  "postgresql://biztest@127.0.0.1:55486/postgres",
);
const { PrismaClient } = require("@prisma/client");
assert.equal(process.env.DIRECT_URL, process.env.DATABASE_URL);
process.env.RESEND_API_KEY = "re_test";
process.env.VAPID_PRIVATE_KEY = "";
process.env.TURN_URL = "";
process.env.LIVEKIT_URL = "";
process.env.LIVEKIT_API_KEY = "";
const db = new PrismaClient();
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const baseURL = "http://127.0.0.1:3440";
const trial = Date.now(),
  vapid = require("web-push").generateVAPIDKeys();

const individual = ["individual", "individual-live"].includes(process.argv[2]);
const mode =
  process.argv[2] === "individual-live"
    ? "live"
    : individual
      ? "test"
      : process.argv[2] || "test";
const secret = mode + (individual ? "_sk_qa" : "_gsk_qa");
const server = spawn(
  process.execPath,
  [
    "-r",
    "./tests/payment-mock.cjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3440",
  ],
  {
    env: {
      ...process.env,
      TRIAL: trial,
      TOSS_MODE: mode,
      TOSS_CLIENT_KEY: mode + (individual ? "_ck_qa" : "_gck_qa"),
      TOSS_SECRET_KEY: secret,
      VERCEL_ENV: "production",
      VAPID_SUBJECT: "mailto:local@example.com",
      VAPID_PRIVATE_KEY: vapid.privateKey,
      VAPID_PUBLIC_KEY: vapid.publicKey,
      RESEND_API_KEY: "re_test",
      GOOGLE_CLIENT_ID: "test",
      GOOGLE_CLIENT_SECRET: "test",
      NAVER_CLIENT_ID: "test",
      NAVER_CLIENT_SECRET: "test",
      NEXTAUTH_SECRET: require("crypto").randomUUID(),
      NEXTAUTH_URL: baseURL,
      STUN_URL: "stun:127.0.0.1:3478",
    },
    stdio: "inherit",
  },
);
let browser;
(async () => {
  const password = await require("bcryptjs").hash("test-only-password", 5);
  const admin = await db.user.create({
    data: {
      role: "ADMIN",
      companyName: "Ops" + trial,
      email: "ops" + trial + "@example.com",
      password,
      name: "QA",
      jobTitle: "tester",
      phone: "01000000000",
      isMaster: true,
    },
  });
  browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });

  await new Promise((r) => setTimeout(r, 1600));
  async function page() {
    const p = await browser.newPage({
      baseURL,
      viewport: { width: 1280, height: 930 },
    });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("dialog", (d) => {
      console.log(d.message().slice(0, 45));
      d.accept();
    });
    return p;
  }
  const b = await page(),
    s = await page(),
    a = await page();
  async function login(p, email, role, link = false) {
    if (!link) {
      await p.goto("/login");
      await p.waitForTimeout(400);
      await p.fill("#email", email);
    }
    await p.fill("#password", "test-only-password");
    await p.click("form button[type=submit]");
    await p.waitForURL("**/" + role);
  }
  const create = (role) =>
    db.user.create({
      data: {
        role,
        password,
        companyName:
          (role === "BUYER" ? "North Capital " : "Blue Lab ") + trial,
        name: "QA",
        phone: "01000000000",
        jobTitle: "QA",
        isMaster: true,
        email: role + trial + "@example.com",
        preferredPartners: "robotics",
        industrySector: "AI",
        primaryTech: "Robotics",
      },
    });
  const buyer = await create("BUYER"),
    seller = await create("SELLER");

  const post = (p, data, path = "/api/payments") =>
    p.request.post(baseURL + path, { data, headers: { origin: baseURL } });
  const start = (p) => post(p, { action: "start" });
  assert.equal((await start(b)).status(), 401);
  await Promise.all([
    login(b, buyer.email, "buyer"),
    login(s, seller.email, "seller"),
    login(a, admin.email, "admin"),
  ]);
  if (mode === "off") {
    assert.equal((await start(b)).status(), 503);
    await b.goto("/billing");
    await b.getByText("온라인 결제 준비 중").waitFor();
    console.log("PASS disabled checkout");
    return;
  }
  const test = mode === "test",
    p = test ? a : b;
  if (test) {
    assert.equal((await start(b)).status(), 403);
    await b.goto("/hub?view=access");
    await b.getByText(/현재 AI 이용권 판매 준비/).waitFor();
    await b.screenshot({ path: "scratch/account.png" });
    await b.locator('a[href="/billing"]').first().click();
    await b.getByText(/현재 관리자만 테스트/).waitFor();
    assert.equal(
      await b.getByRole("button", { name: "테스트 결제" }).count(),
      0,
    );
    await b.screenshot({ path: "scratch/billing.png" });
    await b.setViewportSize({ width: 360, height: 820 });
    assert(
      await b.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await b.getByText("무료 파트너 검색으로 이동").click();
    await b.waitForURL("**/buyer");
  }
  const o = await (await start(p)).json();
  assert.equal(o.amount, 19900);
  assert.equal(o.sandbox, test);
  assert.equal((await (await start(p)).json()).orderId, o.orderId);
  const confirm = (u, o, key, amount = 19900) =>
    post(u, { orderId: o.orderId, action: "confirm", amount, paymentKey: key });
  assert.equal((await confirm(s, o, "forbidden")).status(), 403);
  assert.equal((await confirm(p, o, "low", 50)).status(), 400);
  assert.equal(
    (await (await confirm(p, o, "decline" + trial)).json()).status,
    "ABORTED",
  );
  const purchase = await (await start(p)).json();
  assert.notEqual(purchase.orderId, o.orderId);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.route("https://js.tosspayments.com/**", (r) =>
    r.fulfill({
      contentType: "application/javascript",
      body: individual
        ? 'window.TossPayments=()=>({payment:()=>({requestPayment:async o=>{if(o.method==="CARD"&&o.amount.value===19900)location.href=o.successUrl+"&paymentKey=refund"+o.orderId+"&orderId="+o.orderId+"&amount=19900"}})})'
        : 'window.TossPayments=()=>({widgets:()=>({setAmount:async()=>{},renderPaymentWindow:async()=>({on:(k,f)=>{if(k==="paymentRequest")f({paymentInfo:{method:"CARD"}})}}),requestPayment:async o=>{location.href=o.successUrl+"&paymentKey=refund"+o.orderId+"&orderId="+o.orderId+"&amount=19900"}})})',
    }),
  );
  await p.goto("/billing");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "scratch/pay-" + mode + ".png" });
  await p
    .getByRole("button", { name: test ? "테스트 결제" : "19,900원 카드 결제" })
    .click();
  await p
    .locator("[role=status]")
    .filter({ hasText: test ? "테스트 결제 확인 완료" : "결제 완료" })
    .first()
    .waitFor({ timeout: 10000 });
  await p.waitForURL(baseURL + "/billing");
  assert.ok(!p.url().includes("paymentKey"));
  const id = purchase.orderId,
    key = "refund" + id;
  const get = () => db.purchase.findUniqueOrThrow({ where: { id } });
  const row = await get();
  assert.equal(row.status, "DONE");
  assert.equal(test ? row.validUntil : null, null);
  if (!test) assert.equal(+row.validUntil - +row.approvedAt, 30 * 86400000);
  assert.equal((await (await confirm(p, purchase, key)).json()).status, "DONE");
  assert.equal(+(await get()).approvedAt, +row.approvedAt);
  const gate = () =>
    post(p, { query: "", searchRole: "SELLER" }, "/api/ai-search").then((r) =>
      r.status(),
    );
  assert.equal(await gate(), test ? 403 : 400);
  if (!test) assert.equal((await start(p)).status(), 409);
  const hook = (k) =>
    post(
      s,
      {
        eventType: "PAYMENT_STATUS_CHANGED",
        data: { orderId: id, status: "CANCELED", paymentKey: k },
      },
      "/api/payments/webhook",
    );
  await hook("wrong");
  assert.equal((await get()).status, "DONE");
  await hook(key);
  assert.equal((await get()).status, "CANCELED");
  assert.equal(await gate(), 403);
  await confirm(p, purchase, key);
  assert.equal((await get()).status, "CANCELED");
  const retry = await (await start(p)).json();
  assert.equal(
    (await (await confirm(p, retry, "network" + trial)).json()).status,
    "DONE",
  );
  const another = await (await start(test ? p : s)).json();
  assert.equal(
    (await confirm(test ? p : s, another, "wrong" + trial)).status(),
    502,
  );
  assert.equal(
    (await db.purchase.findUniqueOrThrow({ where: { id: another.orderId } }))
      .status,
    "CONFIRMING",
  );
  console.log(
    "PASS",
    mode,
    "checkout, ownership, amount, expiry, duplicate, refunds, recovery, response mismatch",
  );
})()
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
    for (const c of browser?.contexts() || []) {
      const p = c.pages()[0];
      console.log(
        p.url().split("?")[0],
        (
          await p
            .locator("body")
            .innerText({ timeout: 1000 })
            .catch(() => "")
        ).slice(-450),
      );
    }
  })
  .finally(async () => {
    await browser?.close();
    await db.$disconnect();
    server.kill();
  });
