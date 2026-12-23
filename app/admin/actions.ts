"use server";

import { notify } from "@/lib/notify";
import { isCurrentAdmin } from "@/lib/adminAccess";
import { slotEnd, minutesBetween } from "@/lib/meetingTime";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { sendMeetingConfirmationEmails, sendApprovalCompletedEmail, sendJoinRejectedEmail } from "@/lib/email";

// --- 1. 유저 관련 액션 ---

export async function updateUserAdmin(id: number, data: any) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const previous = await db.user.findUnique({where:{id},select:{approvalStatus:true}});
    await db.user.update({
      where: { id },
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        companyName: data.companyName,
        jobTitle: data.jobTitle,
        role: data.role,
        isMaster: data.isMaster,
        approvalStatus: data.approvalStatus,
      },
    });
    if (data.approvalStatus === "APPROVED" && previous?.approvalStatus !== "APPROVED") {
      notify("approved",[id]);
      const user = await db.user.findUnique({ where: { id } });
      if (user) {
        await sendApprovalCompletedEmail(user.email, user.name, (user as any).preferredLanguage || "ko");
      }
    } else if (data.approvalStatus === "REJECTED") {
      const user = await db.user.findUnique({ where: { id } });
      if (user) {
        // 어드민이 거절할 때는 마스터 이름을 "Administrator"로 표시하거나 회사명을 사용
        await sendJoinRejectedEmail(
          user.email,
          user.name,
          "Administrator",
          user.companyName || "BizConnect",
          "Requirements not met or profile incomplete.",
          (user as any).preferredLanguage || "ko"
        );
      }
    }

    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    console.error("Admin User Update Error:", error);
    return { success: false, error: "유저 정보 업데이트에 실패했습니다." };
  }
}

export async function approveUserQuickly(id: number) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    await db.user.update({
      where: { id },
      data: { approvalStatus: "APPROVED" },
    });
    notify("approved",[id]);
    if (id) {
      const user = await db.user.findUnique({ where: { id } });
      if (user) {
        await sendApprovalCompletedEmail(user.email, user.name, (user as any).preferredLanguage || "ko");
      }
    }

    revalidatePath("/admin");
    return { success: true };
  } catch (error) {
    console.error("Quick Approval Error:", error);
    return { success: false, error: "승인 처리에 실패했습니다." };
  }
}

export async function deleteUser(userId: number) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    await db.user.delete({ where: { id: userId } });
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    console.error("Delete User Error:", e);
    return { success: false, error: "유저 삭제 실패" };
  }
}

// --- 2. 슬롯 관련 액션 ---

export async function updateTimeSlotLocation(slotId: number, location: string) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    await db.timeSlot.update({
      where: { id: slotId },
      data: { location },
    });
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "슬롯 장소 수정 실패" };
  }
}

export async function deleteTimeSlot(slotId: number) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    await db.timeSlot.delete({ where: { id: slotId } });
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "슬롯 삭제 실패" };
  }
}

// --- 3. 매칭(미팅) 관련 액션 ---

export async function updateMeetingStatus(id: number, status: string) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const updatedMeeting = await db.meeting.update({
      where: { id },
      data: { status },
      include: {
        buyer: true,
        seller: true,
        timeSlot: true,
      },
    });

    // 관리자가 상태를 CONFIRMED로 바꾼 경우에만 이메일 발송
    if (status === "CONFIRMED" && updatedMeeting.timeSlot?.startTime) {
      const meetingDateStr = new Intl.DateTimeFormat("ko-KR", {
        timeZone: "UTC",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(updatedMeeting.timeSlot.startTime);

      notify("confirmed", [updatedMeeting.buyerId, updatedMeeting.sellerId, updatedMeeting.picId], updatedMeeting.id);
      await sendMeetingConfirmationEmails({
        buyerEmail: updatedMeeting.buyer?.email || "",
        buyerName: updatedMeeting.buyer?.companyName || updatedMeeting.buyer?.name || "바이어",
        sellerEmail: updatedMeeting.seller?.email || "",
        sellerName: updatedMeeting.seller?.companyName || updatedMeeting.seller?.name || "셀러",
        meetingDate: meetingDateStr,
        location: updatedMeeting.location || updatedMeeting.timeSlot.location || "미지정",
        startTimeIso: updatedMeeting.timeSlot.startTime.toISOString(),
        endTimeIso: updatedMeeting.timeSlot.endTime.toISOString(),
        buyerLocale: updatedMeeting.buyer?.preferredLanguage || "ko",
        sellerLocale: updatedMeeting.seller?.preferredLanguage || "ko",
      });
    }

    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "상태 변경 실패" };
  }
}

export async function updateMeetingLocation(meetingId: number, location: string) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    await db.meeting.update({
      where: { id: meetingId },
      data: { location },
    });
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "미팅 장소 수정 실패" };
  }
}

export async function updateMeetingDateTime(slotId: number, dateStr: string, timeStr: string, duration: number) {
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const newDateTime = new Date(`${dateStr}T${timeStr}:00Z`);

    const current = await db.timeSlot.findUniqueOrThrow({ where: { id: slotId } });
    const endTime = slotEnd(newDateTime, duration) ?? (duration === minutesBetween(current.startTime, current.endTime)
      ? new Date(newDateTime.getTime() + duration * 60000) : null);
    if (!endTime) return { success: false, error: "유효하지 않은 미팅 시간입니다." };
    const conflict = await db.timeSlot.findFirst({ where: {
      id: { not: slotId }, buyerId: current.buyerId, sellerId: current.sellerId,
      status: { notIn: ["CANCELED", "CANCELLED"] },
      startTime: { lt: endTime }, endTime: { gt: newDateTime },
    } });
    if (conflict) return { success: false, error: "다른 일정과 겹칩니다." };
    await db.timeSlot.update({
      where: { id: slotId },
      data: {
        startTime: newDateTime,
        endTime,
      },
    });
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    console.error("DateTime Update Error:", e);
    return { success: false, error: "시간 업데이트 실패" };
  }
}