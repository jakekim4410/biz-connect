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
const baseURL = "http://127.0.0.1:3431";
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
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3431"],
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
  const people = await Promise.all(
    ["BUYER", "SELLER", "ADMIN", "BUYER", "BUYER", "BUYER", "BUYER"].map(
      (role, i) =>
        db.user.create({
          data: {
            role,
            companyName: [
              "투자사",
              "테스트 스타트업" + trial,
              "운영팀",
              "통역",
              "참여사",
              "멘토",
              "운영자",
            ][i],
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
    data: {
      userId: seller.id,
      companyNameEn: "Lumen Works",
      companyNameKr: "루멘워크스",
      ceoName: "김서준",
      investmentStage: "Pre-Seed",
      yearFounded: "2025",
      industrySector: "산업 자동화",
      productType: "제조 현장 품질 분석 플랫폼",
      solutionSummary:
        "생산 라인에서 불량 원인을 추적하고 작업자가 조치할 항목을 안내합니다.",
      problem: "공장마다 검사 기록 양식이 달라 원인 분석에 시간이 걸립니다.",
      solution:
        "검사 데이터를 표준화하고 설비별 품질 변화를 한 화면에 보여 줍니다.",
      bizModel: "제조사 대상 구독형 소프트웨어",
      traction: "국내 부품 제조사와 현장 실증 진행",
      contactEmail: "contact@example.com",
      pitchDeckUrl: "https://example.com/deck.pdf",
    },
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
            startTime: new Date(trial + from * 60000),
            endTime: new Date(trial + to * 60000),
          },
        },
      },
    });
  const m = await make(-26, 4),
    past = await make(-90, -30),
    future = await make(60, 90),
    cancelled = await make(-130, -100, "CANCELLED");
  browser = await chromium.launch({
    executablePath: process.env.TEST_BROWSER,
    args: [
      "--allow-loopback-in-peer-connection",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  const pageErrors = [];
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
      p.on("pageerror", (err) => {
        pageErrors.push(err.message);
        console.log("page error", err.message);
      });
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
  const quick = (p, action, meetingId, data = {}) =>
    p.request.post(baseURL + "/api/instant", {
      data: { action, meetingId, ...data },
    });
  await a.goto("/admin?tab=users");
  await a.getByRole("searchbox", { name: "회원 검색" }).fill(seller.email);
  await a.getByText(seller.email, { exact: false }).first().waitFor();
  await a.screenshot({ path: "scratch/directory.png" });
  const brief = async (label) => {
    await a
      .locator("article:visible")
      .filter({ hasText: seller.email })
      .getByText("기업 소개", { exact: true })
      .click();
    const dialog = a.getByRole("dialog", { name: "루멘워크스" });
    await dialog.waitFor();
    assert(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth));
    await dialog.screenshot({ path: "scratch/brief-" + label + ".png" });
    await a.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  };
  await brief("desktop");
  await a.setViewportSize({ width: 375, height: 850 });
  assert(
    await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await a.screenshot({ path: "scratch/directory-mobile.png" });
  await brief("mobile");
  await s.goto("/seller/one-pager");
  await s.getByRole("heading", { name: "기업 소개 원페이저 관리" }).waitFor();
  assert(
    await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await s.screenshot({ path: "scratch/brief-edit.png" });
  await s.goto("/seller");
  await b.goto("/buyer?tab=directory");
  await b
    .getByPlaceholder("회사명, 제품, 산업 키워드 검색...")
    .filter({ visible: true })
    .fill(seller.companyName);
  await b
    .getByRole("button", { name: /기업 소개/ })
    .filter({ hasText: seller.companyName })
    .first()
    .click();
  await b.getByRole("dialog", { name: "루멘워크스" }).waitFor();
  await b.getByText("다이렉트 미팅 제안", { exact: true }).last().click();
  await b
    .getByRole("dialog", { name: "루멘워크스" })
    .waitFor({ state: "hidden" });
  await b.goto("/buyer");
  console.log(
    "PASS mobile editor, buyer profile and admin desktop/mobile one-pager",
  );
  await b.request.post(baseURL + "/api/notifications", {
    data: { sync: true },
  });
  await s.getByText("지금 미팅 열기", { exact: true }).click();
  await s.waitForURL("**/instant/*");
  const instant = Number(s.url().split("/").pop());
  assert.equal((await (await quick(s, "create")).json()).id, instant);
  assert.equal((await quick(x, "entry", instant)).status(), 403);
  await s.getByPlaceholder("이름 또는 회사 검색").fill(buyer.name);
  await s
    .getByText(buyer.name + " · " + buyer.companyName, { exact: true })
    .locator("..")
    .getByRole("button", { name: "바로 초대" })
    .click();
  await s.getByText("초대 취소", { exact: true }).waitFor();
  await s.screenshot({ path: "scratch/instant.png" });
  assert.equal((await quick(b, "end", instant)).status(), 403);
  assert.equal((await quick(b, "online", instant)).status(), 403);
  assert.equal(
    (await quick(s, "invite", instant, { userId: buyer.id })).status(),
    409,
  );
  const call = b.getByRole("dialog").filter({has: b.locator('a[href="/instant/' + instant + '"]')});
  const invitation = call.getByRole("link", {name: /수락|Accept/});
  await invitation.waitFor({ timeout: 18000 });
  await call.getByRole("button", {name: /벨소리 끄기|Mute/i}).click();
  await call.getByRole("button", {name: /벨소리 켜기|Unmute/i}).waitFor();
  await invitation.click();
  await b.waitForURL("**/instant/" + instant);
  await s.evaluate(() => {
    const gum = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = (opts) =>
      opts.video
        ? Promise.reject(new DOMException("Camera missing", "NotFoundError"))
        : gum(opts);
  });
  await b.evaluate(() => {
    window.attempts = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      window.attempts++;
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await Promise.all(
    [s, b].map((p) =>
      p
        .getByText(p === b ? "듣기만 하기" : "화상 미팅 입장", { exact: true })
        .click(),
    ),
  );
  await Promise.all(
    [s, b].map((p) =>
      p
        .getByText("참여자 · 2 / 6", { exact: true })
        .waitFor({ timeout: 30000 }),
    ),
  );
  await s.getByText(/카메라를 사용할 수 없어 음성/).waitFor();
  await b.waitForFunction(() =>
    [...document.querySelectorAll("audio")].some(
      (el) => el.srcObject?.getAudioTracks().length,
    ),
  );
  assert.equal(await b.evaluate(() => window.attempts), 0);
  const click = (page, name) =>
    page
      .getByRole("button", { name, exact: true })
      .first()
      .click({ timeout: 7000 });
  await s.setViewportSize({ width: 1366, height: 768 });
  await click(s, "참여자");
  await s.locator("dialog aside li").nth(1).waitFor({ timeout: 5000 });
  if (process.env.TEST_SCREENSHOT)
    await s.screenshot({ path: "scratch/stage.png" });
  await click(s, "닫기");
  await click(s, "크게 보기");
  assert.equal(await s.locator("dialog article:visible").count(), 1);
  await click(s, "모두 보기");
  await click(s, "전체 화면");
  await click(s, "전체 화면 종료");
  await click(s, "채팅");
  await s.getByLabel("메시지", { exact: true }).fill("회의실 테스트");
  await click(s, "전송");
  await b.getByRole("button", { name: /^채팅/ }).click();
  await b
    .getByText("회의실 테스트", { exact: true })
    .waitFor({ timeout: 8000 });
  await click(b, "닫기");
  await click(s, "일지 메모");
  await s.locator("dialog textarea").fill("상담 메모");
  await click(s, "닫기");
  console.log("PASS roster, focus, fullscreen, room chat");
  await s.getByText("화면 공유", { exact: true }).click();
  await b.waitForFunction(
    () => document.querySelector("video[controls]")?.videoWidth > 0,
  );
  await s.getByText("공유 중지", { exact: true }).click();
  await b.locator("video[controls]").waitFor({ state: "detached" });
  await b.getByText("나가기", { exact: true }).click();
  await b.getByText("화상 미팅 입장", { exact: true }).click();
  await b.getByText(/마이크를 사용할 수 없어 듣기 모드/).waitFor();
  await b.waitForFunction(() =>
    [...document.querySelectorAll("audio")].some(
      (el) => el.srcObject?.getAudioTracks().length,
    ),
  );
  assert.deepEqual(pageErrors, []);
  console.log("PASS no camera, listen only, denied both and screen share");
  await s.getByText("모두 종료하고 일지 작성").click();
  await b.getByText(/미팅이 종료되었습니다/).waitFor();
  await s.fill("[name=topic]", "즉석 테스트 " + trial);
  assert.equal(await s.inputValue("[name=advice]"), "상담 메모");
  await s.fill("[name=advice]", "상담");
  await s.fill("[name=nextSteps]", "추가 상담");
  await s.getByText("일지 제출", { exact: true }).click();
  await s.getByText(/제출 완료/).waitFor();
  assert.equal((await quick(b, "entry", instant)).status(), 403);
  assert.equal((await (await quick(b, "load", instant)).json()).journal, null);
  await a.goto("/admin/journals");
  await a.getByText("즉석 테스트 " + trial, { exact: false }).waitFor();
  const second = (await (await quick(b, "create")).json()).id;
  assert.ok(second && second !== instant);
  for (const guest of people.slice(1, 6))
    assert.equal(
      (await quick(b, "invite", second, { email: guest.email })).status(),
      200,
    );
  assert.equal(
    (await quick(b, "invite", second, { email: people[6].email })).status(),
    400,
  );
  await quick(b, "uninvite", second, { userId: seller.id });
  assert.equal((await quick(s, "load", second)).status(), 403);
  await quick(b, "end", second);
  console.log(
    "PASS instant creation, presence, in-app invitation, live media, both host roles, limit, removal, journal",
  );
  const api = async (p, action, id = m.id, data = {}) =>
    p.request.post(baseURL + "/api/mentoring", {
      data: { action, meetingId: id, ...data },
    });
  const check = async (p, action, expect, id, data) =>
    assert.equal((await api(p, action, id, data)).status(), expect, action);
  await check(x, "load", 403);
  await check(a, "load", 403);
  await check(b, "load", 403, cancelled.id);
  await check(b, "join", 403, future.id);
  await check(b, "submit", 403);
  await check(s, "draft", 403, past.id);
  await check(b, "submit", 400, past.id, {
    topic: " ",
    advice: "x",
    nextSteps: "y",
  });
  console.log("permissions and timing passed");
  for (const [i, d] of [30, 45, 60, 90, 120].entries()) {
    await b.goto("/buyer?tab=generator");
    const form = b.locator("form:has(input[type=time])").first();
    await b.waitForTimeout(450);
    await form.locator("input[type=date]").fill("2035-01-0" + (i + 1));
    await form.locator("input[type=time]").fill("12:00");
    await form.getByText(d + "분", { exact: true }).click();
    await form.locator("input[name=location]").fill("Test");
    await form.locator("button").last().click();
    await form.waitFor({ state: "detached" });
    const slot = await db.timeSlot.findFirstOrThrow({
      where: { buyerId: buyer.id, location: "Test" },
      orderBy: { id: "desc" },
    });
    assert.equal((slot.endTime - slot.startTime) / 60000, d);
  }
  console.log("all five durations saved in PostgreSQL");
  await b.goto("/buyer?tab=confirmed");
  await b
    .locator('a[href="/meetings/' + m.id + '"]')
    .first()
    .click();
  await s.goto("/meetings/" + m.id);
  const guests = pages.slice(3);
  await check(s, "invite", 403, m.id, { email: people[3].email });
  for (const person of people.slice(3))
    await check(b, "invite", 200, m.id, { email: person.email });
  await check(b, "invite", 400, m.id, { email: people[2].email });
  await check(a, "entry", 403);
  await check(x, "end", 403);
  await check(x, "extend", 403);
  await check(x, "draft", 403);
  await x.goto("/buyer");
  await x
    .locator('a[href="/meetings/' + m.id + '"]')
    .first()
    .click();
  await Promise.all(guests.slice(1).map((p) => p.goto("/meetings/" + m.id)));
  const notified = async (kind) =>
    assert.ok(
      (
        await (await s.request.get(baseURL + "/api/notifications")).json()
      ).items.some((n) => n.kind === kind),
    );
  assert.ok(
    (
      await (await x.request.get(baseURL + "/api/notifications")).json()
    ).items.some((n) => n.kind === "invitation"),
  );
  await b.getByText("15분 연장", { exact: true }).waitFor();
  const conflict = await make(10, 40);
  await check(b, "extend", 409, m.id, {
    expectedEnd: new Date(trial + 4 * 60000).toISOString(),
  });
  await db.timeSlot.update({
    where: { id: conflict.timeSlotId },
    data: { status: "CANCELLED" },
  });
  await b.getByText("15분 연장", { exact: true }).click();
  await b.getByText("15분 연장했습니다.", { exact: true }).waitFor();
  await s.getByText(/예약 45분/).waitFor();
  await notified("extended");
  console.log(
    "6 participant cap, invitations, guest permissions, overlap, extension passed",
  );
  const all = [b, s, ...guests];
  await Promise.all(
    all.map((p) => p.getByText("화상 미팅 입장", { exact: true }).click()),
  );
  await Promise.all(
    all.map((p) =>
      p
        .getByText("참여자 · 6 / 6", { exact: true })
        .waitFor({ timeout: 30000 }),
    ),
  );
  await b.waitForFunction(
    () =>
      [...document.querySelectorAll("video")].filter((v) => v.videoWidth > 0)
        .length >= 6,
    null,
    { timeout: 30000 },
  );
  await b.waitForFunction(
    () =>
      [...document.querySelectorAll("audio")].filter(
        (v) => v.srcObject?.getAudioTracks().length,
      ).length >= 5,
    null,
    { timeout: 20000 },
  );
  await click(b, "확대");
  await b.getByText("125%", { exact: true }).waitFor();
  await click(b, "축소");
  const size = b.viewportSize();
  await b.setViewportSize({ width: 390, height: 844 });
  if (process.env.TEST_SCREENSHOT)
    await b.screenshot({ path: "scratch/mobile.png" });
  assert.ok(
    await b
      .locator("dialog[open]")
      .evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.scrollHeight <= el.clientHeight,
      ),
  );
  await b.setViewportSize(size);
  console.log("6 videos and 5 remote audio tracks passed");
  if (process.env.TEST_SCREENSHOT)
    await b.screenshot({ path: process.env.TEST_SCREENSHOT, fullPage: true });
  await b.getByText("화면 공유", { exact: true }).click();
  await s.getByText(/· 공유 화면/).waitFor({ timeout: 15000 });
  await s.waitForFunction(
    () => document.querySelector("video[controls]")?.videoWidth > 0,
  );
  await b.getByText("공유 중지", { exact: true }).click();
  await s.getByText(/· 공유 화면/).waitFor({ state: "hidden" });
  console.log("screen share passed");
  await check(b, "uninvite", 200, m.id, { userId: people[3].id });
  await check(x, "entry", 403);
  await b.getByText("참여자 · 5 / 6", { exact: true }).waitFor();
  await b
    .getByRole("status")
    .filter({ hasText: /님이 나갔습니다/ })
    .waitFor({ timeout: 3000 });
  console.log("removal passed");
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
        ).slice(0, 220),
      );
    }
  })
  .finally(async () => {
    await browser?.close();
    await db.$disconnect();
    server.kill();
    lk.kill();
  });
