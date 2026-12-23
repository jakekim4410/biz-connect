"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pendingSocial, rememberSocial, clearSocial } from "@/lib/social";

export async function createAccount(form: FormData) {
  const identity = await pendingSocial();
  if (
    !identity ||
    identity.purpose !== "signup" ||
    form.get("consent") !== "yes"
  )
    redirect("/login?error=SocialExpired");
  const { provider, subject, email } = identity;
  const requested = form.get("role");
  const role =
    requested === "BUYER" || requested === "SELLER" ? requested : null;
  await db.$transaction(async (tx) => {
    if (
      await tx.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      })
    )
      redirect("/login?error=SocialConflict");
    await tx.signupAccount.upsert({
      where: { provider_subject: { provider, subject } },
      create: { provider, subject, email, role },
      update: { email, role, consentAt: new Date() },
    });
  });
  await rememberSocial({ ...identity, purpose: "member" });
  redirect("/welcome");
}

export async function leaveAccount() {
  await clearSocial();
  redirect("/");
}
export async function deleteAccount() {
  const identity = await pendingSocial();
  if (!identity || identity.purpose !== "member")
    redirect("/login?error=SocialExpired");
  const { provider, subject, email } = identity;
  await db.signupAccount.deleteMany({ where: { provider, subject, email } });
  await leaveAccount();
}
