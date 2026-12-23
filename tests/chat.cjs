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
process.env.LIVEKIT_URL = "ws://127.0.0.1:7880";
process.env.LIVEKIT_API_KEY = "devkey";
const db = new PrismaClient();
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const baseURL = "http://127.0.0.1:3437";
process.env.LIVEKIT_API_SECRET = require("crypto")
  .randomBytes(32)
  .toString("hex");
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3437"],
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
    ["BUYER", "SELLER", "ADMIN", "BUYER"].map((role, i) =>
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
  const make = (from, to, status = "CONFIRMED") =>
    db.meeting.create({
      data: {
        status,
        buyer: { connect: { id: buyer.id } },
        seller: { connect: { id: seller.id } },
        timeSlot: {
          create: {
            buyerId: buyer.id,
            status: "CLOSED",
            startTime: new Date(
              Math.floor(trial / 60000) * 60000 + from * 60000,
            ),
            endTime: new Date(Math.floor(trial / 60000) * 60000 + to * 60000),
          },
        },
      },
    });
  const m = await make(60, 90);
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
      const p = await browser.newPage({
        baseURL,
        viewport: { width: i === 1 ? 375 : 1200, height: 900 },
      });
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
      await p.goto("/login");
      await p.waitForTimeout(350);
      await p.fill("#email", person.email);
      await p.fill("#password", "test-only-password");
      await p.click("form button[type=submit]");
      await p.waitForURL("**/" + person.role.toLowerCase());
      return p;
    }),
  );
  const [b, s, a, x] = pages;

  const chat = "/chat/" + m.id;
  const send = async (p, body) => {
    const field = p.locator("textarea").last();
    await field.fill(body);
    await field.press("Enter");
  };
  const seen = async (p, body) => p.getByText(body, { exact: true }).waitFor();
  const inbox = async (p) =>
    await (await p.request.get(baseURL + "/api/notifications")).json();
  const waitDB = async (verify) => {
    for (let i = 0; i < 60; i++) {
      if (await verify()) return;
      await b.waitForTimeout(150);
    }
    throw Error("DB timeout");
  };
  assert.equal(
    (await x.request.get(baseURL + "/api/messages?meetingId=" + m.id)).status(),
    403,
  );
  assert.equal(
    (
      await x.request.post(baseURL + "/api/messages", {
        data: { meetingId: m.id, content: "invalid" },
      })
    ).status(),
    403,
  );
  await b.goto(chat);
  await b.getByRole("log").waitFor();
  let start = Date.now();
  await send(b, "첫 대화");
  const toast = s.locator('a[role=status][href="' + chat + '"]');
  await toast.waitFor();
  console.log("PASS message toast ms", Date.now() - start);
  await toast.click();
  await seen(s, "첫 대화");
  await waitDB(async () => !(await inbox(s)).unread);
  const times = [];
  for (let i = 0; i < 5; i++) {
    const t = Date.now(),
      body = "속도 측정 " + i;
    await send(b, body);
    await seen(s, body);
    times.push(Date.now() - t);
  }
  console.log("PASS end to end ms", times);
  assert(Math.max(...times) < 4000);
  await s.context().setOffline(true);
  for (let i = 0; i < 3; i++) await send(s, "연결 복구 " + i);
  await seen(s, "연결 복구 2");
  await s.context().setOffline(false);
  await seen(b, "연결 복구 2");
  console.log("PASS offline queue");
  let lost = false;
  await b.route("**/api/messages", async (route) => {
    const payload = route.request().postDataJSON();
    if (!lost && payload?.content === "응답 유실") {
      lost = true;
      await route.fetch();
      return route.abort();
    }
    return route.continue();
  });
  await send(b, "응답 유실");
  await seen(s, "응답 유실");
  await b.locator('[data-pending="0"]').waitFor();
  assert(lost);
  assert.equal(
    await db.message.count({
      where: { meetingId: m.id, content: "응답 유실" },
    }),
    1,
  );
  assert.equal(
    await db.appNotice.count({ where: { meetingId: m.id, kind: "message" } }),
    10,
  );
  console.log("PASS retry without duplication");
  for (let i = 0; i < 14; i++) await send(s, "대화 " + i);
  await seen(b, "대화 13");
  await b.getByRole("log").evaluate((el) => (el.scrollTop = 0));
  await b.locator('[data-bottom="false"]').waitFor();
  await send(s, "스크롤 확인");
  await seen(b, "새로 도착한 메시지");
  assert((await inbox(b)).chats.includes(m.id));
  await b.getByText("새로 도착한 메시지").click();
  await waitDB(async () => !(await inbox(b)).unread);
  console.log("PASS scroll and read receipt");
  await a.goto("/admin?tab=matches");
  const edit = () =>
    a
      .locator("article")
      .filter({ hasText: seller.companyName })
      .getByText("매칭 수정")
      .click();
  await edit();
  await a.getByLabel("장소", { exact: true }).fill("Hall B");
  await a.getByLabel("장소", { exact: true }).press("Enter");
  await waitDB(async () =>
    (await inbox(s)).items.some((n) => n.kind === "location"),
  );
  await b.locator("a[role=status]").filter({ hasText: "장소" }).waitFor();
  await edit();
  await a.getByLabel("장소", { exact: true }).press("Enter");
  await a.waitForTimeout(1500);
  assert.equal(
    await db.appNotice.count({ where: { meetingId: m.id, kind: "location" } }),
    2,
  );
  assert.equal((await inbox(x)).unread, 0);
  console.log("PASS location change, no duplicates and no bystander notices");
  await edit();
  await a.locator("form input[type=time]").fill("18:15");
  await a.getByLabel("장소", { exact: true }).press("Enter");
  await waitDB(async () =>
    (await inbox(s)).items.some((n) => n.kind === "schedule"),
  );
  await edit();
  await a
    .locator("form select")
    .filter({ has: a.locator('option[value="CANCELLED"]') })
    .selectOption("CANCELLED");
  await a.getByLabel("장소", { exact: true }).press("Enter");
  await waitDB(async () =>
    (await inbox(s)).items.some(
      (n) => n.kind === "canceled" && n.url === "/seller?tab=rejected",
    ),
  );
  console.log("PASS schedule and cancellation");
  const sw = s.context().serviceWorkers()[0];
  assert(sw);
  const refreshed = s.waitForRequest((r) =>
    r.url().endsWith("/api/notifications"),
  );
  await s.evaluate(() =>
    window.addEventListener(
      "chatRefresh",
      () => (document.body.dataset.refresh = "yes"),
      { once: true },
    ),
  );
  const push = await sw.evaluate(async (url) => {
    let payload, work;
    self.registration.showNotification = async (title, options) => {
      payload = { title, ...options };
    };
    const evt = new Event("push");
    evt.data = {
      json: () => ({
        body: "새 미팅 메시지가 있습니다",
        tag: "message-1",
        url,
      }),
    };
    evt.waitUntil = (p) => (work = p);
    self.dispatchEvent(evt);
    await work;
    return payload;
  }, chat);
  assert.equal(push.data.url, chat);
  assert.equal(push.title, "BizConnect");
  await refreshed;
  await s.waitForSelector('body[data-refresh="yes"]');
  console.log("PASS simulated service worker push destination");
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
