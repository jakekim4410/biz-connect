import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

export async function currentId() {
  const session = await getServerSession(authOptions);
  return Number((session?.user as {id?:string})?.id) || 0;
}
