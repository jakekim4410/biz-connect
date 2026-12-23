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
const baseURL = "http://127.0.0.1:3443";
const trial = Date.now(),
  vapid = require("web-push").generateVAPIDKeys();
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
    "3443",
  ],
  {
    env: {
      ...process.env,
      TRIAL: trial,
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
  async function oauth(p, id, entry = "/login") {
    await p.goto(entry);
    if (process.env.TEST_SIGNUP_SHOTS && entry.includes("SELLER")) {
      await p
        .getByText(/네이버로/)
        .first()
        .waitFor();
      await p.screenshot({ path: "scratch/join.png" });
    }
    await p.route("https://**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.searchParams.has("state"))
        return r.fulfill({
          contentType: "text/html",
          body:
            '<a href="' +
            baseURL +
            "/api/auth/callback/" +
            id +
            "?code=mock&state=" +
            u.searchParams.get("state") +
            '">Callback</a>',
        });
      return r.abort();
    });
    await p
      .getByText(id === "google" ? /Google로/ : /네이버로/)
      .first()
      .click();
    await p.getByText("Callback").click();
    await p.waitForTimeout(700);
    console.log(id, p.url());
  }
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
  async function signup(p, role, company) {
    if (role === "SELLER") {
      await p.goto("/register?role=SELLER");
      await p.getByText("이메일로 가입하기").click();
      await p.waitForTimeout(400);
      await p.fill("[name=email]", "s" + trial + "@example.com");
    }
    await p.fill("input[type=tel]", "01012345678");
    if (p.url().includes("social=1"))
      assert.equal(await p.locator("input[type=password]").count(), 0);
    else
      for (const field of ["password", "confirmPassword"])
        await p.fill("[name=" + field + "]", "test-only-password");
    await p.fill("[name=companyName]", company);
    if (role === "SELLER")
      await p.fill("[name=businessNumber]", String(trial).slice(-10));
    await p.waitForTimeout(1100);
    for (const field of await p
      .locator("form input:visible,form select:visible")
      .all()) {
      const [, placeholder, type, required, value] = await field.evaluate(
        (e) => [e.name, e.placeholder, e.type, e.required, e.value],
      );
      if (value || !required) continue;
      if (type === "select-one") {
        await field.selectOption({ index: 1 });
        continue;
      }
      await field.fill(
        placeholder?.includes("2024")
          ? "2024"
          : type === "number"
            ? "2024"
            : "Test",
      );
    }
    if (role === "SELLER") await p.locator("#privacyConsent").last().click();
    await p.waitForTimeout(500);
    assert.equal(await p.locator("form :invalid").count(), 0);
    await p.click("form button[type=submit]");
    await p.waitForURL("**/login");
    console.log("signup", role);
  }
  await a.setViewportSize({ width: 320, height: 780 });
  await a.goto("/login");
  await a.waitForTimeout(450);
  assert.ok(
    await a.evaluate(() => document.querySelector("nav").scrollWidth <= 320),
  );
  await a.setViewportSize({ width: 1280, height: 930 });
  await a.goto("/privacy");
  await a.getByText(/LiveKit Cloud/).waitFor();
  await s.setViewportSize({ width: 390, height: 844 });
  await oauth(s, "naver", "/register?role=SELLER");
  await s.getByText("동의하고 가입 완료").click();
  await s.getByText("가입이 완료됐습니다").waitFor();
  if (process.env.TEST_SIGNUP_SHOTS)
    await s.screenshot({ path: "scratch/welcome.png" });
  const naverKey = { provider: "naver", subject: "n" + trial };
  assert.equal(
    (await db.signupAccount.findFirstOrThrow({ where: naverKey })).role,
    "SELLER",
  );
  await s.getByText("계정 삭제").click();
  await s.waitForURL(baseURL + "/");
  assert.equal(await db.signupAccount.count({ where: naverKey }), 0);
  await s.setViewportSize({ width: 1280, height: 930 });
  await oauth(b, "google", "/register");
  await b.waitForURL("**/welcome");
  assert.equal(await b.locator("input:visible").count(), 0);
  await b.getByText("동의하고 가입 완료").click();
  await b.getByText("가입이 완료됐습니다").waitFor();
  const signupKey = { provider: "google", subject: "sub" + trial };
  assert.equal(await db.signupAccount.count({ where: signupKey }), 1);
  assert.equal(
    await db.user.count({ where: { email: "b" + trial + "@example.com" } }),
    0,
  );
  assert.equal((await b.request.get("/api/notifications")).status(), 401);
  await b.getByText(/나중에 작성/).click();
  await b.waitForURL("**/#guide");
  await b.getByText("내 계정").click();
  await b.getByText("로그아웃").click();
  await b.waitForURL(baseURL + "/");
  await oauth(b, "google");
  await b.getByText("매칭 프로필 작성").click();
  await b.waitForURL("**/register?social=1");
  console.log("Deferred signup, sign out, return and access checks passed");
  await b.locator("[name=companyName]").fill("Draft" + trial);
  await b.getByText("저장 후 나가기").click();
  await b.waitForURL("**/welcome");
  await b.getByText("매칭 프로필 작성").click();
  await b.locator("[name=companyName]").waitFor();
  await b.waitForFunction(
    (v) => document.querySelector("[name=companyName]")?.value === v,
    "Draft" + trial,
  );
  console.log("social draft restored");
  await signup(b, "BUYER", "QAInvestor" + trial);
  assert.equal(await db.signupAccount.count({ where: signupKey }), 0);
  await signup(s, "SELLER", "QAStartup" + trial);
  await oauth(b, "google");
  assert.ok(b.url().includes("PendingApproval"));
  await login(a, admin.email, "admin");
  await a.goto("/admin?tab=users");
  await a
    .locator("article")
    .filter({ hasText: "QAInvestor" + trial })
    .getByText("즉시 승인")
    .click();
  await a.waitForTimeout(700);
  await oauth(b, "google");
  await b.waitForURL("**/buyer");
  await oauth(s, "naver");
  await login(s, "s" + trial + "@example.com", "seller", true);
  const seller = await db.user.findUniqueOrThrow({
    where: { email: "s" + trial + "@example.com" },
  });
  const buyer = await db.user.findUniqueOrThrow({
    where: { email: "b" + trial + "@example.com" },
  });
  const ns = await page();
  await oauth(ns, "naver");
  await ns.waitForURL("**/seller");
  console.log("social verified");
  await b.goto("/buyer?tab=generator");
  const form = b.locator("form:has(input[type=time])").first();
  await b.waitForTimeout(450);
  await form.locator("input[type=date]").fill("2035-01-05");
  await form.locator("input[type=time]").fill("12:00");
  await form.getByText("60분", { exact: true }).click();
  await form.locator("input[name=location]").fill("Online");
  await form.locator("button").last().click();
  await form.waitFor({ state: "detached" });
  await s.goto("/seller");
  await s.waitForTimeout(600);

  const crypto = require("crypto");
  const device = {
    endpoint: "https://fcm.googleapis.com/fcm/send/" + trial,
    keys: {
      auth: crypto.randomBytes(16).toString("base64url"),
      p256dh: crypto
        .createECDH("prime256v1")
        .generateKeys()
        .toString("base64url"),
    },
  };
  assert.equal(
    (await b.request.post(baseURL + "/api/push", { data: device })).status(),
    204,
  );
  await s
    .getByText("QAInvestor" + trial, { exact: true })
    .first()
    .click();
  await s.getByText("미팅 신청", { exact: true }).last().click();
  const checkDialog = async (page, name) => {
    const modal = page.locator("dialog.work-dialog[open]");
    await modal.waitFor();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      assert(
        await modal.evaluate((d) => {
          const body = d.querySelector(".work-body");
          const close = d
            .querySelector("header button")
            .getBoundingClientRect();
          const submit = d
            .querySelector("footer button:last-child")
            .getBoundingClientRect();
          return (
            body.clientWidth >= body.scrollWidth &&
            d.scrollHeight <= d.clientHeight + 1 &&
            close.top > 0 &&
            close.right <= innerWidth &&
            submit.bottom <= innerHeight &&
            submit.right <= innerWidth
          );
        }),
        name + " dialog overflow " + width,
      );
      await page.screenshot({ path: "scratch/" + name + width + ".png" });
    }
    await page.setViewportSize({ width: 1280, height: 930 });
  };
  await checkDialog(s, "request");
  await s.fill("textarea[name=proposal]", "QA Meeting proposal");
  await s.getByText("이 내용으로 신청하기").click();
  await s.waitForTimeout(800);
  assert.equal(
    await db.pushDevice.count({ where: { endpoint: device.endpoint } }),
    0,
    "mock 410 must remove device",
  );
  await b.bringToFront();
  await b.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await b.locator('a[role=status][href*="pending"]').waitFor();
  await b.locator('a[role=status][href*="pending"]').click();
  await b.getByText("상세 검토", { exact: true }).first().click();
  await checkDialog(b, "review");
  await b.getByText("매칭 확정", { exact: true }).click();
  await b.waitForTimeout(850);
  const m = await db.meeting.findFirstOrThrow({
    where: { buyerId: buyer.id, sellerId: seller.id, status: "CONFIRMED" },
  });
  console.log("match + toast passed");
  const notice = async (p, kind) => {
    const res = await (
      await p.request.get(baseURL + "/api/notifications")
    ).json();
    assert.ok(
      res.items.some((n) => n.kind === kind),
      kind,
    );
  };
  await notice(a, "registration");
  await notice(b, "approved");
  await notice(s, "confirmed");
  await s.reload();
  await s.locator('button[aria-label="알림"]').click();
  await s.getByText("모두 읽음").click();
  await s.waitForTimeout(500);
  assert.equal(
    (await (await s.request.get(baseURL + "/api/notifications")).json()).unread,
    0,
  );
  assert.equal(
    (
      await b.request.post(baseURL + "/api/messages", {
        data: { meetingId: m.id, content: "test" },
      })
    ).status(),
    200,
  );
  await s.waitForTimeout(400);
  await notice(s, "message");
  assert.equal(
    (await a.request.get(baseURL + "/api/messages?meetingId=" + m.id)).status(),
    403,
  );
  await db.timeSlot.update({
    where: { id: m.timeSlotId },
    data: {
      startTime: new Date(Date.now() - 60000),
      endTime: new Date(Date.now() + 59 * 60000),
    },
  });
  console.log("notifications passed");
  const api = async (p, action, id = m.id, data = {}) =>
    p.request.post(baseURL + "/api/mentoring", {
      data: { action, meetingId: id, ...data },
    });
  const check = async (p, action, expect, id, data) =>
    assert.equal((await api(p, action, id, data)).status(), expect, action);
  await b.goto("/buyer?tab=confirmed");
  await b
    .locator('a[href="/meetings/' + m.id + '"]')
    .first()
    .click();
  await s.goto("/meetings/" + m.id);
  for (const p of [b, s])
    await p.getByText("화상 미팅 입장", { exact: true }).click();
  for (const p of [b, s]) {
    await p.getByText("통화 중", { exact: true }).waitFor({ timeout: 35000 });
    await p.waitForFunction(
      () => document.querySelector("video").videoWidth > 0,
    );
    assert.equal(
      await p.evaluate(
        () => document.querySelector("video").srcObject.getAudioTracks().length,
      ),
      1,
    );
  }
  await b.getByText("화면 공유", { exact: true }).click();
  await b.getByText("공유 중지", { exact: true }).waitFor();
  await s.waitForFunction(
    () => document.querySelector("video").videoWidth > 640,
  );
  await b.getByText("공유 중지", { exact: true }).click();
  await b.getByText("화면 공유", { exact: true }).waitFor();
  console.log("1:1 screen share passed");
  await s.getByText("마이크", { exact: true }).click();
  assert.equal(
    await s.evaluate(
      () =>
        document.querySelectorAll("video")[1].srcObject.getAudioTracks()[0]
          .enabled,
    ),
    false,
  );
  await s.getByText("나가기", { exact: true }).click();
  await s.getByText("화상 미팅 입장", { exact: true }).click();
  await s.getByText("통화 중", { exact: true }).waitFor({ timeout: 35000 });
  console.log("rejoin passed");
  await s.getByText("나가기", { exact: true }).click();
  await s.evaluate(() => {
    window.camCalls = 0;
    const gum = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = (opts) => {
      if (opts.video) {
        window.camCalls++;
        return Promise.reject(new DOMException("No camera", "NotFoundError"));
      }
      return gum(opts);
    };
  });
  await s.getByText("음성으로 입장", { exact: true }).click();
  await s.getByText("통화 중", { exact: true }).waitFor({ timeout: 35000 });
  assert.equal(await s.evaluate(() => window.camCalls), 0);
  await s.waitForFunction(() => document.querySelector("video").videoWidth > 0);
  await s.getByText("화면 공유", { exact: true }).click();
  await b.waitForFunction(
    () => document.querySelector("video").videoWidth > 640,
  );
  await s.getByText("공유 중지", { exact: true }).click();
  await s.getByText("나가기", { exact: true }).click();
  await s.getByText("듣기만 하기", { exact: true }).click();
  await s.getByText("통화 중", { exact: true }).waitFor({ timeout: 35000 });
  await s.waitForFunction(() => document.querySelector("video").videoWidth > 0);
  assert.equal(
    await s.evaluate(
      () => document.querySelectorAll("video")[1].srcObject.getTracks().length,
    ),
    0,
  );
  console.log("PASS 1:1 audio-only, sharing and listen-only");

  await b.getByText("모두 종료하고 일지 작성").click();
  await s.getByText(/미팅이 종료되었습니다/).waitFor();
  await b.fill("[name=topic]", "신규 시장 진출 " + trial);
  await b.getByText("임시저장", { exact: true }).click();
  await b.getByText("임시저장했습니다.").waitFor();
  await a.goto("/admin/journals");
  assert.equal(await a.getByText("신규 시장 진출 " + trial).count(), 0);
  assert.equal((await (await api(s, "load")).json()).journal, null);
  await b.reload();
  await b.waitForSelector("[name=topic]");
  assert.equal(await b.inputValue("[name=topic]"), "신규 시장 진출 " + trial);
  await b.fill("[name=advice]", "현지 파트너 인터뷰");
  await b.fill("[name=nextSteps]", "2주 내 인터뷰 결과 공유");
  await b.getByText("일지 제출", { exact: true }).click();
  await b.getByText(/제출 완료/).waitFor();
  await check(b, "submit", 409, m.id, {
    topic: "a",
    advice: "b",
    nextSteps: "c",
  });
  await a.reload();
  await a
    .getByText("신규 시장 진출 " + trial, { exact: false })
    .first()
    .click();
  await a
    .getByText("2주 내 인터뷰 결과 공유", { exact: true })
    .first()
    .waitFor();
  assert.equal(
    (await db.videoRoom.findUnique({ where: { meetingId: m.id } })).offer,
    null,
  );
  console.log(
    "draft privacy, submission, admin review and duplicate prevention passed",
  );

  await notice(a, "journal");
  assert.equal(
    await b.evaluate(
      async () => !!(await navigator.serviceWorker.ready).active,
    ),
    true,
  );
  assert.equal(
    (await (await s.request.get(baseURL + "/manifest.webmanifest")).json())
      .display,
    "standalone",
  );
  console.log("PASS signup through admin journal and PWA");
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
  });
