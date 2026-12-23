// The installed Android app still uses the original production host.
const productionOrigins = new Set([
  "https://bizconnect.team",
  "https://www.bizconnect.team",
  "https://biz-connect-two.vercel.app",
]);

export function isAppOrigin(req: Request) {
  const current = new URL(req.url).origin;
  const configured = new URL(process.env.NEXTAUTH_URL || req.url).origin;
  return req.headers.get("origin") === current &&
    (current === configured ||
      (productionOrigins.has(configured) && productionOrigins.has(current)));
}
