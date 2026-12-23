import { notify } from "@/lib/notify";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

import { currentId } from "@/lib/currentId";

async function members(id: number, uid: number) {
  if (!uid || !Number.isSafeInteger(id) || id < 1) return null;
  const meeting = await db.meeting.findUnique({where:{id},select:{buyerId:true,sellerId:true,picId:true}});
  if (!meeting) return null;
  const ids = [meeting.buyerId,meeting.sellerId,meeting.picId];
  return ids.includes(uid) ? ids.filter(i=>i !== uid) : null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const meetingId = searchParams.get('meetingId');

  if (!meetingId) return NextResponse.json([], { status: 400 });

  try {
    if (!await members(Number(meetingId), await currentId())) return new Response(null,{status:403});
    const messages = await db.message.findMany({
      where: { meetingId: Number(meetingId) },
      orderBy: { createdAt: 'asc' },
      include: { 
        sender: { 
          select: { id: true, name: true, nameEn: true, companyName: true, role: true } 
        } 
      }
    });
    return NextResponse.json(messages);
  } catch (error) {
    return NextResponse.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = Number((session.user as any).id);
  const body = await req.json();
  const { meetingId, content } = body;

  if (!meetingId || !content) return NextResponse.json({ error: "Bad request" }, { status: 400 });

  try {
    const others = await members(Number(meetingId), userId);
    if (!others) return new Response(null,{status:403});
    const msg = await db.message.create({
      data: {
        meetingId: Number(meetingId),
        senderId: userId,
        content,
      },
      include: { 
        sender: { 
          select: { id: true, name: true, nameEn: true, companyName: true, role: true } 
        } 
      }
    });
    notify("message",others,Number(meetingId));
    return NextResponse.json(msg);
  } catch (error) {
    return NextResponse.json({ error: "Failed to save message" }, { status: 500 });
  }
}
