import { practiceRole, actors, practiceClient, reviewClient, reviewEmail, reviewId, isReviewer, reviewActors } from "./practice";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Naver from "next-auth/providers/naver";
import { db } from "./db";
import { clearSocial, pendingSocial, rememberSocial } from "./social";
import bcrypt from "bcryptjs";

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  NAVER_CLIENT_ID,
  NAVER_CLIENT_SECRET,
} = process.env;
const fields = {
  id: true,
  email: true,
  name: true,
  role: true,
  companyName: true,
  approvalStatus: true,
} as const;

function approval(user: { role: string; approvalStatus: string }) {
  if (user.role === "ADMIN" || user.approvalStatus === "APPROVED") return null;
  // Rejected startups use their existing dashboard to correct and resubmit.
  if (user.role === "SELLER" && user.approvalStatus === "REJECTED") return null;
  return user.approvalStatus === "PENDING"
    ? "PendingApproval"
    : "RejectedAccount";
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    ...(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
      ? [
          Google({
            clientId: GOOGLE_CLIENT_ID,
            clientSecret: GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    ...(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET
      ? [
          Naver({
            clientId: NAVER_CLIENT_ID,
            clientSecret: NAVER_CLIENT_SECRET,
          }),
        ]
      : []),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        connect: { type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password)
          throw new Error("MissingCredentials");
        const review = credentials.email.trim().toLowerCase() === reviewEmail;
        if (review && credentials.connect === "yes") throw new Error("SocialConflict");
        const user = await (review ? reviewClient() : db).user.findUnique({
          where: { email: review ? reviewEmail : credentials.email.trim() },
          select: { ...fields, password: true, isMaster: true },
        });
        if (!user) throw new Error("UserNotFound");
        if (review && (user.id !== reviewId || user.role !== "BUYER" || user.isMaster))
          throw new Error("InvalidAccount");
        if (
          user.password === "!social" ||
          !(await bcrypt.compare(credentials.password, user.password))
        )
          throw new Error("IncorrectPassword");
        const blocked = approval(user);
        if (blocked) throw new Error(blocked);
        if (credentials.connect === "yes") {
          const social = await pendingSocial();
          if (
            !social ||
            social.purpose !== "connect" ||
            social.email.toLowerCase() !== user.email.toLowerCase()
          )
            throw new Error("SocialExpired");
          try {
            await db.socialIdentity.create({
              data: {
                userId: user.id,
                provider: social.provider,
                subject: social.subject,
              },
            });
          } catch {
            throw new Error("SocialConflict");
          }
        }
        await clearSocial();
        return {
          review,
          id: String(user.id),
          email: user.email,
          name: user.name,
          role: user.role,
          companyName: user.companyName,
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, user, profile }) {
      if (account?.type !== "oauth") return true;
      const { provider, providerAccountId: subject } = account;
      if (
        !["google", "naver"].includes(provider) ||
        !subject ||
        subject === "undefined"
      )
        return false;
      const linked = await db.socialIdentity.findUnique({
        where: { provider_subject: { provider, subject } },
        select: { user: { select: fields } },
      });
      if (linked) {
        const blocked = approval(linked.user);
        if (blocked) return "/login?error=" + blocked;
        Object.assign(user, linked.user, { id: String(linked.user.id) });
        await clearSocial();
        return true;
      }
      if (
        !user.email ||
        (provider === "google" &&
          (profile as { email_verified?: boolean })?.email_verified !== true)
      )
        return "/login?error=SocialEmail";
      const email = user.email.trim().toLowerCase();
      const existing = await db.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { email: true },
      });
      const started =
        !existing &&
        (await db.signupAccount.findUnique({
          where: { provider_subject: { provider, subject } },
          select: { email: true },
        }));
      if (
        !existing &&
        !started &&
        (await db.signupAccount.findUnique({ where: { email } }))
      )
        return "/login?error=SocialConflict";
      const member = started && started.email === email;
      await rememberSocial({
        purpose: existing ? "connect" : member ? "member" : "signup",
        provider,
        subject,
        email: existing?.email ?? email,
      });
      return existing ? "/login?connect=1" : "/welcome";
    },
    async jwt({ token, user }) {
      if (user) {
        const member = user as typeof user & {
          role: string;
          companyName: string;
        };
        if (!member.role || !Number.isInteger(Number(member.id)))
          throw new Error("InvalidAccount");
        token.id = token.sub = member.id;
        token.review = (member as { review?: boolean }).review === true;
        token.role = member.role;
        token.companyName = member.companyName;
      }
      return token;
    },
    async session({ session, token }) {
      if (token.review && !(await isReviewer())) throw new Error("Invalid review session");
      if (session.user)
        Object.assign(session.user, {
          id: token.id,
          role: token.role,
          companyName: token.companyName,
        });
      if(session.user && token.review) {
        const role = await practiceRole();
        if (!role) throw new Error("Invalid review role");
        const actor = await reviewClient().user.findUniqueOrThrow({
          where: { id: reviewActors[role], role }, select: fields,
        });
        Object.assign(session.user,actor,{id:String(actor.id),practice:true,review:true});
      } else if(session.user && token.role==="ADMIN"){
        const role=await practiceRole();
        if(role){
          const actor=await practiceClient().user.findUniqueOrThrow({where:{id:actors[role],role},select:fields});
          Object.assign(session.user,actor,{id:String(actor.id),practice:true});
        }
      }
      return session;
    },
  },
};
