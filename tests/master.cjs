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
const baseURL = "http://127.0.0.1:3448";
process.env.LIVEKIT_API_SECRET = require("crypto")
  .randomBytes(32)
  .toString("hex");
assert.ok(process.env.TEST_NODE_IP && process.env.TEST_LIVEKIT);
const lk = spawn(
  process.env.TEST_LIVEKIT,
  [
    "--bind",
    "127.0.0.1",
    "--node-ip",
    process.env.TEST_NODE_IP,
    "--udp-port",
    "7882",
  ],
  {
    env: {
      ...process.env,
      LIVEKIT_KEYS: "devkey: " + process.env.LIVEKIT_API_SECRET,
    },
    stdio: ["ignore", "ignore", "ignore"],
    windowsHide: true,
  },
);
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3448"],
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
  const trial = Date.now();

  const admin = await db.user.create({
    data: {
      email: "master" + trial + "@example.com",
      companyName: "QA" + trial,
      name: "Master",
      password,
      role: "ADMIN",
      jobTitle: "tester",
      phone: "01000000000",
      isMaster: true,
    },
  });
  const other = await db.user.create({
    data: {
      email: "member" + trial + "@example.com",
      companyName: "Member" + trial,
      name: "Member",
      password,
      role: "SELLER",
      jobTitle: "tester",
      phone: "01000000000",
      isMaster: true,
    },
  });
  await db.$executeRaw`DELETE FROM practice."Owner"`;
  await db.$executeRaw`INSERT INTO practice."Owner"(id) VALUES (${admin.id})`;
  browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  await new Promise((r) => setTimeout(r, 900));
  const login = async (account) => {
    const p = await browser.newPage({
      baseURL,
      timezoneId: "Asia/Seoul",
      viewport: { width: 390, height: 900 },
    });
    p.on("pageerror", (e) => console.log("page error", e.message));
    p.on("dialog", (d) => d.accept());
    p.on("response", (r) => {
      if (r.status() >= 400)
        console.log("http", r.status(), new URL(r.url()).pathname);
    });
    p.setDefaultTimeout(13000);
    await p.goto("/login");
    await p.waitForTimeout(400);
    await p.fill("#email", account.email);
    await p.fill("#password", "test-only-password");
    await p.click("form button[type=submit]");
    await p.waitForURL("**/" + account.role.toLowerCase());
    return p;
  };
  const post = (p, path, data) =>
    p.request.post(baseURL + path, { headers: { Origin: baseURL }, data });
  const practice = (p, action, role) =>
    post(p, "/api/practice", { action, role });
  const x = await login(other);
  assert.equal((await practice(x, "switch", "ADMIN")).status(), 403);
  await x
    .context()
    .addCookies([{ name: "biz-practice", value: "ADMIN", url: baseURL }]);
  assert.equal((await practice(x, "solo")).status(), 403);
  assert.equal(
    (await (await x.request.get("/api/auth/session")).json()).user.role,
    "SELLER",
  );
  console.log("PASS ordinary company master denied");
  const home = await browser.newPage({
    viewport: { width: 1440, height: 910 },
  });
  await home.goto(baseURL);
  const logos = home.locator("#references ul");
  const firstKey = await logos.getAttribute("data-direction");
  await home.waitForFunction(
    (k) =>
      document
        .querySelector("#references ul")
        ?.getAttribute("data-direction") !== k,
    firstKey,
  );
  await home.locator("#references button").nth(1).click();
  const visibleNames = async () => {
    await logos.evaluate((el) =>
      Promise.all(el.getAnimations().map((a) => a.finished)),
    );
    return logos.evaluate((el) => {
      const frame = el.parentElement.getBoundingClientRect();
      return [...el.querySelectorAll("li")]
        .filter((li) => {
          const r = li.getBoundingClientRect();
          return r.left >= frame.left - 1 && r.right <= frame.right + 1;
        })
        .map((li) => li.querySelector("span").textContent);
    });
  };
  const current = await visibleNames();
  assert.equal(current.length, 5);
  await home.locator("#references button").last().click();
  assert.deepEqual((await visibleNames()).slice(0, -1), current.slice(1));
  await home.locator("#references button").first().click();
  assert.deepEqual(await visibleNames(), current);
  for (const width of [1440, 390, 320, 768, 1130]) {
    await home.setViewportSize({ width, height: 960 });
    await home.locator("#references").scrollIntoViewIfNeeded();
    assert.equal(
      (await visibleNames()).length,
      width <= 560 ? 2 : width <= 940 ? 3 : width <= 1120 ? 4 : 5,
    );
    await home.waitForFunction(() =>
      Array.from(document.querySelectorAll("#references img")).every(
        (i) => i.naturalWidth,
      ),
    );
    assert((await home.locator("#references li").count()) >= 6);
    assert(
      await home.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await home.evaluate(() => window.scrollTo(0, 0));
    await home.waitForTimeout(420);
    await home.screenshot({ path: "scratch/home" + width + ".png" });
  }
  assert.equal(
    await home.getByText("GLOBAL BUSINESS MATCHING").locator("svg").count(),
    0,
  );
  await home.setViewportSize({ width: 320, height: 720 });
  await home.getByRole("button", { name: "메뉴", exact: true }).click();
  await home.getByRole("link", { name: "자주 묻는 질문" }).click();
  await home.waitForURL("**/#faq");
  assert(!(await home.locator("#guest-sections").isVisible()));
  await home.getByRole("button", { name: "English" }).click();
  await home.getByRole("button", { name: "Menu", exact: true }).click();
  await home.getByRole("link", { name: "Find partners" }).click();
  await home.waitForURL("**/#partners");
  assert(
    await home.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("PASS guest navigation");
  await home.close();
  console.log("PASS event logos");
  const p = await login(admin);
  await p.setViewportSize({ width: 1300, height: 930 });
  await p.screenshot({ path: "scratch/admin-nav.png" });
  await p.setViewportSize({ width: 390, height: 900 });
  const tools = p.locator('aside[aria-label="마스터 테스트"]:visible');
  const press = async (name) =>
    tools.getByRole("button", { name, exact: true }).click();
  const who = async () =>
    (await (await p.request.get("/api/auth/session")).json()).user;
  await press("역할 전환");
  await press("셀러");
  await p.waitForURL("**/seller");
  assert.equal((await who()).role, "SELLER");
  assert.equal((await practice(p, "reset")).status(), 200);
  const up = await p.request.post(baseURL + "/api/seller/upload-deck", {
    multipart: {
      file: {
        name: "sample.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n%%EOF"),
      },
    },
  });
  assert.equal(up.status(), 200);
  assert.equal(
    (await p.request.get(baseURL + "/api/seller/upload-deck")).status(),
    200,
  );
  console.log("PASS practice PDF");
  await p.reload();
  await tools.waitFor();
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  const nav = p.getByRole("navigation", { name: "업무 메뉴" });
  async function checkWorkspace(role) {
    for (const group of ["파트너 찾기", "미팅 요청", "내 일정", "내 정보"]) {
      await nav.getByRole("button", { name: group, exact: true }).click();
      const buttons = nav.locator(".work-actions button");
      const count = await buttons.count();
      for (let i = 0; i < count; i++) {
        if (i >= (await buttons.count())) break;
        await buttons.nth(i).click();
        for (const width of [320, 1280]) {
          await p.setViewportSize({ width, height: 800 });
          const overflow = await p.evaluate(() =>
            [
              ...document.querySelectorAll(
                ".work-content,.work-menu,.member-listing",
              ),
            ]
              .filter((n) => n.scrollWidth > n.clientWidth + 2)
              .map((n) => [n.className, n.scrollWidth, n.clientWidth]),
          );
          assert.deepEqual(
            overflow,
            [],
            role +
              " " +
              group +
              " " +
              i +
              " " +
              width +
              " " +
              JSON.stringify(overflow),
          );
        }
      }
    }
    await nav.getByRole("button", { name: "파트너 찾기", exact: true }).click();
    if (role === "seller") {
      const query = p.getByRole("searchbox", { name: "바이어 검색" });
      await query.fill("no-match-999");
      await p
        .getByText(/검색 결과가 없습니다/)
        .first()
        .waitFor();
      await query.fill("브릿지");
      await p.getByTitle("전체 미팅", { exact: true }).click();
      await p
        .locator("table.member-listing")
        .getByText("브릿지벤처스")
        .first()
        .waitFor();
      await p.setViewportSize({ width: 320, height: 800 });
      assert(
        await p
          .locator("table.member-listing")
          .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
      );
      await p.getByTitle("회사별", { exact: true }).click();
      await query.clear();
    }
    console.log("PASS workspace", role);
  }
  await checkWorkspace("seller");
  for (const width of [390, 1366]) {
    await p.setViewportSize({ width, height: 890 });
    for (const label of [
      "미팅 요청",
      "내 일정",
      "시간 등록",
      "내 정보",
      "파트너 찾기",
    ]) {
      await nav.getByRole("button", { name: label, exact: true }).click();
      await nav.locator("button[aria-pressed=true]").first().waitFor();
      assert(await nav.evaluate((n) => n.scrollWidth <= n.clientWidth));
      if (label === "시간 등록") {
        const form = p
          .locator("form")
          .filter({ has: p.locator("input[type=time]") });
        await form.locator("input[type=time]").fill("23:45");
        await form.getByText("45분", { exact: true }).click();
        await form.getByText(/00:30/).waitFor();
        const date = await form.locator("input[type=date]").inputValue();
        await form.getByPlaceholder(/코엑스/).fill("코엑스 301호");
        assert(await form.evaluate((f) => f.checkValidity()));
        if (width === 1366)
          await form.getByText("화상 미팅", { exact: true }).click();
        await form.locator("textarea").fill("제품 소개 자료를 준비해 주세요.");
        assert(await form.evaluate((f) => f.scrollWidth <= f.clientWidth));
        await form.evaluate((f) => f.scrollIntoView({ block: "center" }));
        await form.screenshot({ path: "scratch/slot" + width + ".png" });
        await form.locator("[type=submit]").click();
        await form.waitFor({ state: "hidden" });
        const rows =
          await db.$queryRaw`SELECT * FROM practice."TimeSlot" WHERE description='제품 소개 자료를 준비해 주세요.' AND location=${width === 1366 ? "BizConnect Video" : "코엑스 301호"}`;
        assert.equal(rows.length, 1);
        assert.equal(rows[0].startTime.toISOString(), date + "T14:45:00.000Z");
        assert.equal(+rows[0].endTime - rows[0].startTime, 45 * 60000);
        console.log("PASS slot", width);
      }
      if (label === "내 정보" && width === 390)
        await nav.getByText("기업 소개", { exact: false }).waitFor();
    }
    await p.waitForTimeout(320);
    await p.locator("header.account-banner").scrollIntoViewIfNeeded();
    await p.screenshot({ path: "scratch/nav" + width + ".png" });
    if (width === 390) {
      await press("바이어 · 멘토");
      await p.waitForURL("**/buyer");
      await checkWorkspace("buyer");
    }
  }
  console.log("PASS nav");
  await db.$executeRaw`UPDATE practice."OnePager" SET "companyNameEn"='Lumen Works International Manufacturing Technology', "solutionSummary"='Computer vision for production teams. Identify defects, trace their causes and coordinate quality reviews across multiple factories.' WHERE "companyNameEn"='Lumen Works'`;
  await p.reload();
  await p.getByRole("button", { name: "English", exact: true }).click();
  for (const width of [1250, 768, 390]) {
    await p.setViewportSize({ width, height: 950 });
    for (const mode of ["Table", "Card"]) {
      await p.getByTitle(mode, { exact: true }).first().click();
      const entry = p
        .getByRole("button", { name: /Lumen Works International/ })
        .first();
      await entry.waitFor();
      assert(
        await entry.evaluate(
          (n) =>
            [n, ...n.querySelectorAll("span")].every(
              (e) => !e.clientWidth || e.scrollWidth <= e.clientWidth + 1,
            ) && n.getBoundingClientRect().right <= innerWidth,
        ),
      );
      await entry.scrollIntoViewIfNeeded();
      await p.screenshot({ path: "scratch/" + mode + width + ".png" });
    }
    await p
      .getByRole("button", { name: /Lumen Works International/ })
      .first()
      .click();
    const dialog = p.getByRole("dialog", { name: /Lumen Works International/ });
    await dialog.waitFor();
    assert(await dialog.evaluate((n) => n.scrollWidth <= n.clientWidth));
    await dialog.screenshot({ path: "scratch/profile" + width + ".png" });
    await p.keyboard.press("Escape");
  }
  await p.getByRole("button", { name: "한국어", exact: true }).click();
  console.log("PASS directory");

  await press("셀러");
  await p.waitForURL("**/seller");
  assert.equal(
    (await post(p, "/api/payments", { action: "start" })).status(),
    403,
  );
  const search = await post(p, "/api/ai-search", {
    query: "AI",
    searchRole: "BUYER",
  });
  assert.equal((await search.json()).results[0].companyName, "브릿지벤처스");
  await press("혼자 미팅 열기");
  await p.waitForURL("**/instant/*");
  const id = Number(p.url().split("/").pop());
  assert(id >= 1100000000);
  await p.getByText("듣기만 하기", { exact: true }).click();
  await p.getByText("참여자 · 1 / 6", { exact: true }).waitFor();
  await p.getByText("모두 종료하고 일지 작성").click();
  await p.fill("[name=topic]", "혼자 실습 " + trial);
  await p.fill("[name=advice]", "의견");
  await p.fill("[name=nextSteps]", "다음");
  await p.getByText("일지 제출", { exact: true }).click();
  await p.getByText(/제출 완료/).waitFor();
  console.log("PASS solo open, join, end and journal");
  await press("혼자 미팅 열기");
  await p.waitForURL(
    (url) =>
      url.pathname.startsWith("/instant/") && !url.pathname.endsWith("/" + id),
  );
  const second = Number(p.url().split("/").pop());
  assert.equal(
    (
      await post(p, "/api/instant", {
        meetingId: second,
        action: "invite",
        userId: 1000000002,
      })
    ).status(),
    200,
  );
  await press("바이어 · 멘토");
  await p.getByText("테스트 중 · 바이어 · 멘토").waitFor();
  assert(p.url().endsWith("/instant/" + second));
  console.log("PASS invited role opens same room");
  await press("테스트 관리자");
  await p.waitForURL("**/admin");
  await p.goto("/admin/journals");
  await p.getByText("혼자 실습 " + trial, { exact: false }).waitFor();
  await press("매칭된 미팅 열기");
  await p.waitForURL("**/meetings/*");
  const meetingId = Number(p.url().split("/").pop());
  assert.equal((await who()).role, "BUYER");
  assert.equal(
    (
      await post(p, "/api/messages", { meetingId, content: "바이어 실습" })
    ).status(),
    200,
  );
  await press("셀러");
  await p.getByText("테스트 중 · 셀러", { exact: true }).waitFor();
  assert(p.url().endsWith("/meetings/" + meetingId));
  await p.goto("/chat/" + meetingId);
  await p.getByText("바이어 실습").waitFor();
  assert.equal(
    (
      await post(p, "/api/messages", { meetingId, content: "셀러 실습" })
    ).status(),
    200,
  );
  await press("바이어 · 멘토");
  await p.getByText("테스트 중 · 바이어 · 멘토").waitFor();
  await p.goto("/chat/" + meetingId);
  await p.getByText("셀러 실습").waitFor();
  await press("테스트 도구");
  await press("19,900원 모의 결제");
  await p.waitForURL("**/billing");
  await press("운영 복귀");
  await p.waitForURL("**/admin");
  assert.equal(Number((await who()).id), admin.id);
  assert.equal(await db.message.count({ where: { meetingId } }), 0);
  assert.equal(await db.instantRoom.count({ where: { id } }), 0);
  assert.equal(await db.appNotice.count({ where: { userId: admin.id } }), 0);
  assert.equal(await db.purchase.count({ where: { userId: 1000000002 } }), 0);
  console.log(
    "PASS roles, simulated AI & payment, two-way chat, admin review and live isolation",
  );
})()
  .catch(async (e) => {
    console.error(e);
    process.exitCode = 1;
    for (const ctx of browser?.contexts() ?? []) {
      const p = ctx.pages()[0];
      console.log(
        p.url(),
        (
          await p
            .locator("body")
            .innerText()
            .catch(() => "")
        ).slice(0, 380),
      );
    }
  })
  .finally(async () => {
    await browser?.close();
    await db.$disconnect();
    server.kill();
    lk.kill();
  });
