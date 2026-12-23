const assert = require("node:assert/strict");
assert.equal(
  process.env.DATABASE_URL,
  "postgresql://biztest@127.0.0.1:55486/postgres",
);
const { PrismaClient } = require("@prisma/client");
assert.equal(process.env.DIRECT_URL, process.env.DATABASE_URL);
process.env.RESEND_API_KEY = "re_test";
const keys = require("web-push").generateVAPIDKeys();
Object.assign(process.env, {
  VAPID_PRIVATE_KEY: keys.privateKey,
  VAPID_PUBLIC_KEY: keys.publicKey,
  VAPID_SUBJECT: "mailto:local@example.com",
});
process.env.TURN_URL = "";
process.env.LIVEKIT_URL = "ws://127.0.0.1:7880";
process.env.LIVEKIT_API_KEY = "devkey";
const db = new PrismaClient();
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const baseURL = "http://127.0.0.1:3438";
process.env.LIVEKIT_API_SECRET = require("crypto")
  .randomBytes(32)
  .toString("hex");
const server = spawn(
  process.execPath,
  [
    "-r",
    "./tests/push-mock.cjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3438",
  ],
  {
    env: {
      ...process.env,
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
  const trial =
    Math.floor(Date.now() / 60000) * 60000 + Math.floor(Math.random() * 50000);
  const people = await Promise.all(
    ["BUYER", "SELLER"].map((role, i) =>
      db.user.create({
        data: {
          role,
          companyName:
            [
              "투자사",
              "테스트 스타트업",
              "운영팀",
              "통역",
              "참여사",
              "멘토",
              "운영자",
            ][i] + trial,
          email: trial + i + "@example.com",
          password,
          name: "테스트" + i + "-" + trial,
          jobTitle: "tester",
          phone: "01000000000",
          isMaster: true,
        },
      }),
    ),
  );
  const [buyer, seller] = people;
  await db.onePager.create({
    data: { userId: seller.id, companyNameKr: seller.companyName },
  });
  browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER,
    args: [
      "--allow-loopback-in-peer-connection",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  const pages = await Promise.all(
    people.map(async (person, i) => {
      const ctx = await browser.newContext({
        baseURL,
        viewport: { width: i === 1 ? 375 : 1200, height: 900 },
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(14000);
      if (i === 0)
        p.on("console", (e) => {
          if (e.type() === "error") console.log(e.text().slice(0, 150));
        });
      p.on("pageerror", (err) => console.log("page error", err.message));
      p.on("dialog", (d) => {
        if (i === 0) console.log(d.message());
        d.accept();
      });
      await p
        .context()
        .grantPermissions(["notifications"], { origin: baseURL });
      await p.goto("/login");
      await p.waitForTimeout(350);
      await p.fill("#email", person.email);
      await p.fill("#password", "test-only-password");
      await p.click("form button[type=submit]");
      await p.waitForURL("**/" + person.role.toLowerCase());
      return p;
    }),
  );

  const devices = [
    "https://web.push.apple.com/QATest" + trial,
    "https://fcm.googleapis.com/fcm/send/QATest" + trial,
  ];
  const post = (p, endpoint, action) =>
    p.request.post(baseURL + "/api/push/test", { data: { action, endpoint } });
  assert(
    (await (await pages[0].request.get(baseURL + "/api/push")).json())
      .configured,
  );
  for (const [i, p] of pages.entries()) {
    const crypto = require("crypto");
    const endpoint = devices[i];
    const sub = {
      endpoint,
      keys: {
        auth: crypto.randomBytes(16).toString("base64url"),
        p256dh: crypto
          .createECDH("prime256v1")
          .generateKeys()
          .toString("base64url"),
      },
    };
    assert.equal(
      (await p.request.post(baseURL + "/api/push", { data: sub })).status(),
      204,
    );
    assert.equal((await post(pages[1 - i], endpoint, "start")).status(), 409);
    await p.evaluate((sub) => {
      PushManager.prototype.getSubscription = async () => sub;
    }, sub);
    await p.getByRole("button", { name: "알림", exact: true }).click();
    await p.getByRole("button",{name:/알림 설정/}).click();
    await p.getByText("테스트 알림 보내기").click();
    await p.getByText(/테스트를 시작했습니다/).waitFor();
    assert.equal((await post(p, endpoint, "start")).status(), 409);
    await p
      .getByText(/전송 대기/)
      .first()
      .waitFor();
  }
  console.log("PASS device ownership, double-start and UI");
  const contexts = pages.map((p) => p.context());
  for (const p of pages) await p.close();
  await new Promise((r) => setTimeout(r, 28500));
  for (const [i, context] of contexts.entries()) {
    const endpoint = devices[i];
    const device = await db.pushDevice.findUniqueOrThrow({
      where: { endpoint },
    });
    assert.equal(device.testChat, "accepted");
    assert.equal(device.testInvite, "accepted");
    console.log("PASS both high-priority mock sends after page close", i);
    assert.equal(context.pages().length, 0);
    const worker = context.serviceWorkers()[0];
    for (const sample of ["chat", "invite"]) {
      await worker.evaluate(
        async ({ testId, sample }) => {
          const e = new Event("push");
          let work;
          e.data = {
            json: () => ({
              body: "BizConnect QA",
              url: "/",
              tag: "test-" + sample,
              sample,
              testId,
            }),
          };
          e.waitUntil = (v) => (work = v);
          self.dispatchEvent(e);
          await work;
        },
        { sample, testId: device.testId },
      );
    }
    const saved = await db.pushDevice.findUniqueOrThrow({
      where: { endpoint },
    });
    assert.equal(saved.testChat, "shown");
    assert.equal(saved.testInvite, "shown");
    console.log("PASS Chrome service worker display + receipt", i);
    await worker.evaluate(async () => {
      const sw = self.registration;
      for (const n of await sw.getNotifications()) n.close();
    });
    await db.pushDevice.delete({ where: { endpoint } });
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await browser?.close();
    await db.$disconnect();
    server.kill();
  });
