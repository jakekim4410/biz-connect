const nock = require("nock");
nock.disableNetConnect();
nock.enableNetConnect(/^(127\.0\.0\.1|localhost)/);
for (const host of [
  "https://web.push.apple.com",
  "https://fcm.googleapis.com",
]) {
  nock(host)
    .persist()
    .post(/.*/)
    .matchHeader("urgency", "high")
    .matchHeader("ttl", "120")
    .reply(201, "");
}
