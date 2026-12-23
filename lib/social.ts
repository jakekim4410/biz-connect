import { cookies } from "next/headers";
import { decode, encode } from "next-auth/jwt";

const key = "biz-social";

const salt = "bizconnect.pending-social";
type Pending = {
  provider: string;
  subject: string;
  email: string;
  purpose: "connect" | "signup" | "member";
};

export async function rememberSocial(identity: Pending) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Missing auth secret");
  const maxAge = identity.purpose === "member" ? 7 * 86400 : 1800;
  const token = await encode({ token: identity, secret, salt, maxAge });
  (await cookies()).set(key, token, {
    maxAge,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure:
      process.env.NEXTAUTH_URL?.startsWith("https:") ??
      process.env.NODE_ENV === "production",
  });
}

export async function pendingSocial(): Promise<Pending | null> {
  const token = (await cookies()).get(key)?.value;
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || !token) return null;
  const data = await decode({ token, secret, salt }).catch(() => null);
  if (
    !data ||
    (data.provider !== "google" && data.provider !== "naver") ||
    typeof data.subject !== "string" ||
    (data.purpose !== "connect" &&
      data.purpose !== "signup" &&
      data.purpose !== "member") ||
    !data.email
  )
    return null;
  return {
    provider: data.provider,
    subject: data.subject,
    email: data.email,
    purpose: data.purpose,
  };
}

export async function clearSocial() {
  (await cookies()).delete(key);
}
