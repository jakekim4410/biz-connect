"use server";

import { changed, activeMeetings, participants } from "@/lib/meetingChanges";
import { notify } from "@/lib/notify";
import { isCurrentAdmin } from "@/lib/adminAccess";
import { slotEnd, minutesBetween } from "@/lib/meetingTime";
import { activeDb,isPractice,actors,reviewActors,isReviewer } from "@/lib/practice";
import { revalidatePath } from "next/cache";
import { sendMeetingConfirmationEmails, sendApprovalCompletedEmail, sendJoinRejectedEmail } from "@/lib/email";

// --- 1. 유저 관련 액션 ---

export async function updateUserAdmin(id: number, data: any) {
  if (await isReviewer() && Object.values(reviewActors).some(actor=>actor===id)) return {success:false,error:"Demo accounts are protected."};
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  if(isPractice(db) && Object.values(actors).some(actor=>actor===id && (actors[data.role as keyof typeof actors]!==id||data.approvalStatus!=="APPROVED"||!data.isMaster)))return {success:false,error:"테스트 역할의 권한은 유지해야 합니다."};
  try {
    const previous = await db.user.findUnique({where:{id},select:{approvalStatus:true,name:true,email:true,phone:true,companyName:true,jobTitle:true,role:true,isMaster:true}});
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
    if(previous && !(data.approvalStatus==="APPROVED" && previous.approvalStatus!=="APPROVED")){
      if(Object.entries(previous).some(([key,value])=>data[key]!==undefined && data[key]!==value)) notify("account",[id]);
    }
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
  const db = await activeDb();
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
  if (await isReviewer() && Object.values(reviewActors).some(actor=>actor===userId)) return {success:false,error:"Demo accounts are protected."};
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  if(isPractice(db)&&Object.values(actors).some(actor=>actor===userId))return {success:false,error:"테스트 역할은 삭제할 수 없습니다."};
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
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const before=await db.timeSlot.findUniqueOrThrow({where:{id:slotId}});
    if((before.location??"")===location)return {success:true};
    await db.timeSlot.update({
      where: { id: slotId },
      data: { location },
    });
    for(const m of await activeMeetings(slotId)) changed("location",m);
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "슬롯 장소 수정 실패" };
  }
}

export async function deleteTimeSlot(slotId: number) {
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const affected=await activeMeetings(slotId);
    await db.timeSlot.delete({ where: { id: slotId } });
    for(const m of affected) changed("removed",m);
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "슬롯 삭제 실패" };
  }
}

// --- 3. 매칭(미팅) 관련 액션 ---

export async function updateMeetingStatus(id: number, status: string) {
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const before=await db.meeting.findUniqueOrThrow({where:{id},select:{status:true}});
    if(before.status===status)return {success:true};
    const updatedMeeting = await db.meeting.update({
      where: { id },
      data: { status },
      include: {
        buyer: true,
        seller: true,
        timeSlot: true,
      },
    });

    if(status!=="CONFIRMED") changed(status==="REJECTED"?"rejected":status.startsWith("CANCEL")?"canceled":"changed",updatedMeeting);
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
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const before=await db.meeting.findUniqueOrThrow({where:{id:meetingId},select:{...participants,location:true}});
    if((before.location??"")===location)return {success:true};
    await db.meeting.update({where:{id:meetingId},data:{location}});
    changed("location",before);
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    return { success: false, error: "미팅 장소 수정 실패" };
  }
}

export async function updateMeetingDateTime(slotId: number, dateStr: string, timeStr: string, duration: number) {
  const db = await activeDb();
  if (!await isCurrentAdmin()) return { success: false, error: "관리자 권한이 필요합니다." };
  try {
    const newDateTime = new Date(`${dateStr}T${timeStr}:00Z`);

    const current = await db.timeSlot.findUniqueOrThrow({ where: { id: slotId } });
    const endTime = slotEnd(newDateTime, duration) ?? (duration === minutesBetween(current.startTime, current.endTime)
      ? new Date(newDateTime.getTime() + duration * 60000) : null);
    if (!endTime) return { success: false, error: "유효하지 않은 미팅 시간입니다." };
    if(+current.startTime===+newDateTime && +current.endTime===+endTime)return {success:true};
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
    for(const m of await activeMeetings(slotId)) changed("schedule",m);
    revalidatePath("/admin");
    return { success: true };
  } catch (e) {
    console.error("DateTime Update Error:", e);
    return { success: false, error: "시간 업데이트 실패" };
  }
}
