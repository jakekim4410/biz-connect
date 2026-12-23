const nock = require("nock");
nock.disableNetConnect();
nock.enableNetConnect(/^(127\.0\.0\.1|localhost)/);
const trial = process.env.TRIAL;
const google = "https://accounts.google.com";
const { generateKeyPairSync, sign } = require("crypto");
const { publicKey, privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const enc = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const token =
  enc({ kid: "test", alg: "RS256" }) +
  "." +
  enc({
    iss: google,
    aud: "test",
    sub: "sub" + trial,
    iat: now,
    exp: now + 3600,
    email_verified: true,
    email: "b" + trial + "@example.com",
    name: "Test",
  });
nock(google)
  .persist()
  .get("/.well-known/openid-configuration")
  .reply(200, {
    issuer: google,
    authorization_endpoint: google + "/auth",
    token_endpoint: google + "/token",
    jwks_uri: google + "/keys",
    id_token_signing_alg_values_supported: ["RS256"],
  })
  .get("/keys")
  .reply(200, {
    keys: [
      {
        ...publicKey.export({ format: "jwk" }),
        kid: "test",
        alg: "RS256",
        use: "sig",
      },
    ],
  })
  .post("/token")
  .reply(200, {
    token_type: "Bearer",
    access_token: "mock",
    id_token:
      token +
      "." +
      sign("RSA-SHA256", Buffer.from(token), privateKey).toString("base64url"),
  });
nock("https://nid.naver.com")
  .persist()
  .post("/oauth2.0/token")
  .reply(200, { access_token: "mock", token_type: "Bearer" });
nock("https://openapi.naver.com")
  .persist()
  .get("/v1/nid/me")
  .reply(200, {
    response: {
      id: "n" + trial,
      nickname: "test",
      email: "s" + trial + "@example.com",
    },
  });
nock("https://api.resend.com").persist().post(/.*/).reply(200, { id: "mock" });
const realFetch = global.fetch;
global.fetch = (input, ...args) =>
  String(input.url || input).startsWith("https://api.resend.com/")
    ? Promise.resolve(Response.json({ id: "mock" }))
    : realFetch(input, ...args);
nock("https://fcm.googleapis.com")
  .post("/fcm/send/" + trial)
  .reply(410, "gone");
