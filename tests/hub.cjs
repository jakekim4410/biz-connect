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
const baseURL = "http://127.0.0.1:3435";
const trial = Date.now(),
  vapid = require("web-push").generateVAPIDKeys();
const cron = require("node:crypto").randomUUID();
let tokens = 0;
const mockApi = require("node:http")
  .createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.url.startsWith("/v1/messages")) {
      tokens++;
      res.end(
        JSON.stringify({
          type: "message",
          content: [
            {
              type: "text",
              text: JSON.stringify({ results: [{ companyName: "QA" }] }),
            },
          ],
        }),
      );
    } else res.end("[]");
  })
  .listen(3436, "127.0.0.1");
const server = spawn(
  process.execPath,
  [
    "-r",
    "./tests/mock.cjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3435",
  ],
  {
    env: {
      ...process.env,
      TRIAL: trial,
      ANTHROPIC_API_KEY: "test-only",
      ANTHROPIC_BASE_URL: "http://127.0.0.1:3436",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:3436",
      SUPABASE_SERVICE_ROLE_KEY: "test-only",
      CRON_SECRET: cron,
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
  const ai = async (p, query = "robotics") =>
    (
      await p.request.post(baseURL + "/api/ai-search", {
        data: { query, searchRole: "SELLER" },
      })
    ).status();
  assert.equal(await ai(b), 401);
  await Promise.all([
    login(b, buyer.email, "buyer"),
    login(s, seller.email, "seller"),
    login(a, admin.email, "admin"),
  ]);
  for (const p of [a, s, b]) assert.equal(await ai(p), 403);
  const adminNav = a.locator('nav[aria-label="관리자 메뉴"]');
  await a.getByRole("heading", { name: "운영 도구" }).waitFor();
  assert.equal(await a.getByText("플랫폼 유저 분포").count(), 0);
  for (const width of [390, 1440]) {
    await a.setViewportSize({ width, height: 920 });
    assert(
      await a.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await a.screenshot({ path: "scratch/ops" + width + ".png" });
  }
  for (const [label, title] of [
    ["회원 관리", "가입 회원 관리"],
    ["슬롯 관리", "상담 슬롯 관리"],
    ["매칭 관리", "미팅 매칭 관리"],
  ]) {
    await adminNav.getByText(label, { exact: true }).click();
    await a.getByRole("heading", { name: title }).waitFor();
    const [file] = await Promise.all([
      a.waitForEvent("download"),
      a.getByRole("button", { name: /EXCEL/ }).click(),
    ]);
    assert(file.suggestedFilename().endsWith(".xlsx"));
  }
  await adminNav.getByText("성과 보고서").click();
  await a.locator(".hub nav").waitFor();
  const waitForView = async (v) =>
    a
      .locator('.hub nav a[href="/hub?view=' + v + '"][aria-current=page]')
      .waitFor();
  await a.locator('.hub nav [href="/hub?view=access"]').click();
  await waitForView("access");
  await a.goBack();
  await waitForView("report");
  console.log("PASS operations, Excel and hub navigation");
  const go = async (p, v) => {
    await p.goto("/hub?view=" + v);
    await p.locator(".hub nav").waitFor();
    await p.waitForTimeout(500);
  };
  const click = async (f, selector = "button") => {
    await f.locator(selector).first().click();
    await f.locator("small.ok").first().waitFor({ timeout: 8000 });
  };
  await go(a, "access");
  await a.locator(".hub input[type=search]").fill(buyer.email);
  const roles = a.locator(".member-search select");
  await roles.selectOption("SELLER");
  await a.getByRole("button", { name: "조건 초기화" }).waitFor();
  assert.equal(await a.locator("[data-op=access]").count(), 0);
  await a.getByRole("button", { name: "조건 초기화" }).click();
  await roles.selectOption("BUYER");
  await a.locator(".hub input[type=search]").fill(buyer.email);
  await a.setViewportSize({ width: 390, height: 844 });
  assert(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await a.screenshot({path:"scratch/access-mobile.png"});
  await a.setViewportSize({ width: 1280, height: 930 });
  await a.screenshot({path:"scratch/access-desktop.png"});
  const grant = a.locator("[data-op=access]").first();
  await grant.locator("input[type=date]").fill("2036-12-31");
  await grant.locator("input[type=checkbox]").check();
  await click(grant);
  assert.equal(tokens, 0);
  assert.equal(await ai(b, ""), 400);
  await db.onePager.create({
    data: { userId: seller.id, companyNameKr: seller.companyName },
  });
  assert.equal(await ai(b), 200);
  assert.equal(tokens, 1);
  await db.memberAccess.update({
    where: { userId: buyer.id },
    data: { paidUntil: new Date(0) },
  });
  assert.equal(await ai(b), 403);
  assert.equal(tokens, 1);
  console.log("PASS paid only, free admin denied and expiry");
  await go(a, "programs");
  const program = a.locator("[data-op=program]").first();
  const title = "Summit " + trial;
  await program.locator("[name=title]").fill(title);
  await click(program);
  const prog = await db.program.findFirstOrThrow({ where: { title } });
  for (const p of [b, s]) {
    await go(p, "programs");
    assert.equal(await p.getByText(title).count(), 0);
    const join = p.locator("[data-op=join]");
    await join.locator("[name=code]").fill(prog.code);
    await click(join);
  }
  await go(a, "programs");
  const box = a.locator("article").filter({ hasText: title });
  await box.locator("summary").click();
  for (const id of [buyer.id, seller.id]) {
    const form = box.locator("[data-op=approve]").filter({ hasText: "#" + id });
    await click(form);
  }
  console.log("PASS private programs and approvals");
  const start = new Date(Date.now() + 7 * 86400000),
    end = new Date(+start + 3600000);
  const slot = await db.timeSlot.create({
    data: {
      buyerId: buyer.id,
      startTime: start,
      endTime: end,
      status: "OPEN",
      slotOwner: "BUYER",
      location: "Online",
    },
  });
  const pair = { buyerId: buyer.id, sellerId: seller.id };
  await db.meeting.create({
    data: { ...pair, status: "REJECTED", rejectionReason: "EXPIRED_SCHEDULE" },
  });
  await go(b, "home");
  await b.locator(".hub input[type=search]").fill(seller.companyName);
  const card = b
    .locator("article")
    .filter({ hasText: seller.companyName })
    .first();
  await click(card.locator("[data-op=interest]"));
  assert.equal(
    await db.interest.count({
      where: { ownerId: buyer.id, targetId: seller.id, state: "SAVE" },
    }),
    1,
  );
  await b.screenshot({ path: "scratch/hub.png" });
  await go(s, "offers");
  await s.getByText(buyer.companyName, { exact: true }).first().waitFor();
  await go(s, "programs");
  const sc = s.locator("article").filter({ hasText: buyer.companyName }).last();
  await sc.locator("summary").first().click();
  await sc.locator('input[name=slot][value="' + slot.id + '"]').check();
  await sc.locator("details details summary").click();
  await sc
    .locator('input[type="datetime-local"]')
    .first()
    .fill("2037-08-02T15:30");
  await sc.locator("textarea").fill("Schedule QA");
  await click(sc.locator("[data-op=offer]"));
  assert.equal(
    (await db.slotOffer.findFirstOrThrow({ where: { senderId: seller.id } }))
      .options.length,
    2,
  );
  await b.setViewportSize({ width: 390, height: 844 });
  await go(b, "offers");
  assert.ok(await b.evaluate(() => document.body.scrollWidth <= 390));
  await b.screenshot({ path: "scratch/offer.png" });
  await b.locator("[data-op=accept] button").first().click();
  await b.locator('a[download$=".ics"]').first().waitFor();
  const meeting = await db.meeting.findFirstOrThrow({
    where: { ...pair, status: "CONFIRMED", timeSlotId: slot.id },
  });
  assert.equal(
    await db.slotOffer.count({
      where: { programId: prog.id, meetingId: meeting.id },
    }),
    1,
  );
  console.log("PASS offer, single confirmation and calendar");
  await db.videoRoom.create({
    data: { meetingId: meeting.id, endedAt: new Date() },
  });
  await go(b, "results");
  const outcome = b.locator("[data-op=outcome]").first();
  await outcome.locator("[name=stage]").selectOption("poc");
  await outcome.locator("[name=rating]").selectOption("5");
  await outcome.locator("textarea").fill("Private goal " + trial);
  await outcome
    .locator("[name=due]")
    .fill(new Date().toISOString().slice(0, 10));
  await click(outcome);
  await go(s, "results");
  assert.ok(!(await s.content()).includes("Private goal " + trial));
  await go(a, "report");
  await a.locator(".toolbar select").selectOption(String(prog.id));
  await a
    .getByText("Private goal " + trial, { exact: false })
    .first()
    .waitFor();
  const file = a.waitForEvent("download", { timeout: 9000 });
  await a.getByText("Excel ↓").click();
  assert.ok((await file).suggestedFilename().endsWith(".xlsx"));
  console.log("PASS private outcomes and reports");
  await a.screenshot({ path: "scratch/report.png" });
  const daycheck = async () => {
    const r = await a.request.get(baseURL + "/api/health", {
      headers: { Authorization: "Bearer " + cron },
    });
    assert.equal(r.status(), 200);
    await a.waitForTimeout(800);
  };
  await daycheck();
  await daycheck();
  assert.equal(
    await db.appNotice.count({ where: { kind: "followup", userId: buyer.id } }),
    1,
  );
  await go(s, "programs");
  await sc.locator("summary").first().click();
  const custom = sc.locator('input[type="datetime-local"]').first();
  if (!(await custom.isVisible()))
    await sc.locator("details details summary").click();
  await custom.fill("2037-08-02T15:30");
  await click(sc.locator("[data-op=offer]"));
  await go(b, "offers");
  await b.locator("[data-op=accept] button").first().click();
  await b.locator('a[download$=".ics"]').first().waitFor();
  assert.equal(
    await db.meeting.count({ where: { ...pair, status: "CONFIRMED" } }),
    2,
  );
  console.log("PASS private time proposal and daily reminder deduplication");
})()
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
    for (const c of browser?.contexts() || []) {
      const p = c.pages()[0];
      console.log(
        p.url(),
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
    mockApi.close();
  });
