import { pendingSocial } from "@/lib/social";

export async function GET() {
  const identity = await pendingSocial();
  return Response.json(identity ? { email: identity.email, provider: identity.provider, purpose:identity.purpose } : null,
    { headers: { "Cache-Control": "no-store" } });
}
