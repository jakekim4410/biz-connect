import { db } from '@/lib/db'

export async function GET(request: Request) {
  try {
    // Perform a simple query to keep Supabase active
    await db.user.count()
    // Clear stale signaling after the daily scheduled health check.
    if (process.env.CRON_SECRET && request.headers.get("authorization") === "Bearer " + process.env.CRON_SECRET) {
      await db.videoRoom.updateMany({
        where: {
          OR: [{ mentorKey: { not: null } }, { guestKey: { not: null } }],
          meeting: { OR: [
            { status: { notIn: ["CONFIRMED", "ACCEPTED"] } },
            { timeSlot: null },
            { timeSlot: { endTime: { lte: new Date() } } },
          ] },
        },
        data: { mentorKey: null, guestKey: null, offer: null, answer: null },
      })
    }
    return Response.json({ status: 'ok', database: 'connected' })
  } catch (error) {
    console.error('Health check database error:', error)
    return Response.json(
      { status: 'error', message: 'Database connection failed' },
      { status: 500 }
    )
  }
}