import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { activeDb } from "@/lib/practice";

export async function isCurrentAdmin() {
  const db = await activeDb();
  const session = await getServerSession(authOptions);
  const id = Number((session?.user as { id?: string })?.id);
  if (!id) return false;
  const user = await db.user.findUnique({ where: { id }, select: { role: true } });
  return user?.role === "ADMIN";
}
