import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getToken } from "next-auth/jwt";
import { PrismaClient, Prisma } from "@prisma/client";
import { db as live } from "./db";

export const selection = "biz-practice";
export const actors = {
  ADMIN: 1000000001,
  BUYER: 1000000002,
  SELLER: 1000000003,
} as const;
export type Persona = keyof typeof actors;
export function isPersona(value: string): value is Persona {
  return Object.hasOwn(actors, value);
}
const shared = globalThis as typeof globalThis & {
  practiceClient?: PrismaClient;
  reviewClient?: PrismaClient;
};
export const reviewEmail = "play-review@bizconnect.team";
export const reviewId = 1500000001;
export const reviewActors = { BUYER: reviewId, SELLER: 1500000002, ADMIN: 1500000003 } as const;
export const reviewSelection = "biz-review-role";
export function reviewClient() {
  if (!shared.reviewClient) {
    const url = new URL(process.env.DATABASE_URL!);
    url.searchParams.set("schema", "play_review");
    url.searchParams.set("connection_limit", "2");
    shared.reviewClient = new PrismaClient<Prisma.PrismaClientOptions>({
      datasourceUrl: url.toString(),
      omit: { user: { password: true, resetToken: true, resetTokenExpires: true } },
    });
  }
  return shared.reviewClient;
}
export function practiceClient() {
  if (!shared.practiceClient) {
    const url = new URL(process.env.DATABASE_URL!);
    url.searchParams.set("schema", "practice");
    url.searchParams.set("connection_limit", "3");
    shared.practiceClient = new PrismaClient<Prisma.PrismaClientOptions>({
      datasourceUrl: url.toString(),
      omit: {
        user: { password: true, resetToken: true, resetTokenExpires: true },
      },
      log: ["error"],
    });
  }
  return shared.practiceClient;
}
export const isPractice = (client: typeof live) => client !== live;
export function table(
  client: typeof live,
  name: "User" | "InstantRoom" | "Meeting" | "Presence",
) {
  // Raw SQL must not depend on search_path when using a transaction pooler.
  return Prisma.raw(
    (client === shared.reviewClient ? '"play_review".' : isPractice(client) ? '"practice".' : '"public".') + '"' + name + '"',
  );
}
const sessionToken = cache(async () => {
  const jar = await cookies();
  return getToken({
    req: {
      cookies: Object.fromEntries(jar.getAll().map((c) => [c.name, c.value])),
      headers: {},
    } as Parameters<typeof getToken>[0]["req"],
  });
});
export const isReviewer = cache(async () => {
  const token = await sessionToken();
  return token?.review === true && Number(token.id) === reviewId && token.role === "BUYER";
});
export const master = cache(async () => {
  const token = await sessionToken();
  const id = Number(token?.id);
  if (!id || token?.role !== "ADMIN") return null;
  const admin = await live.user.findFirst({
    where: { id, role: "ADMIN", isMaster: true, approvalStatus: "APPROVED" },
    select: { id: true },
  });
  if (!admin) return null;
  const [owner] = await live.$queryRaw<
    { id: number }[]
  >`SELECT id FROM practice."Owner" WHERE id=${id}`.catch((e) => {
    if (e.code === "P2010" && e.meta?.code === "42P01") return [];
    throw e;
  });
  return owner?.id ?? null;
});
export const practiceRole = cache(async () => {
  if (await isReviewer()) {
    const role = (await cookies()).get(reviewSelection)?.value;
    return role && isPersona(role) ? role : "BUYER" as const;
  }
  const value = (await cookies()).get(selection)?.value;
  if (!value || !isPersona(value)) return null;
  return (await master()) ? value : null;
});
export async function activeDb(): Promise<typeof live> {
  if (await isReviewer()) return reviewClient();
  return (await practiceRole()) ? practiceClient() : live;
}
