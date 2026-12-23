import { redirect } from "next/navigation";
import { pendingSocial } from "@/lib/social";
import { db } from "@/lib/db";
import Welcome from "./Welcome";

export default async function Page() {
  const identity = await pendingSocial();
  if (!identity || identity.purpose === "connect") redirect("/login");
  const { provider, subject, email } = identity;
  const member = identity.purpose === "member";
  const account = member
    ? await db.signupAccount.findUnique({
        where: { provider_subject: { provider, subject } },
      })
    : null;
  if (member && account?.email !== email)
    redirect("/login?error=SocialExpired");
  return (
    <Welcome
      member={member}
      email={email}
      provider={provider}
      role={account?.role ?? null}
    />
  );
}
