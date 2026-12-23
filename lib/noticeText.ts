export const labels = {
  reminder: ["24시간 이내 미팅이 있습니다", "A meeting starts within 24 hours"],
  followup: [
    "오늘까지 진행할 후속 조치가 있습니다",
    "You have a follow-up due today",
  ],
  offer: ["일정 제안이 도착했습니다", "New schedule proposal"],
  declined: ["일정 제안이 종료됐습니다", "Schedule proposal closed"],
  retry: ["다른 미팅 시간을 확인해 보세요", "Find another meeting time"],
  registration: ["새 회원 승인 요청", "New member approval request"],
  approved: ["가입이 승인되었습니다", "Account approved"],
  request: ["새 미팅 요청이 도착했습니다", "New meeting request"],
  direct: ["새 미팅 제안이 도착했습니다", "New meeting proposal"],
  confirmed: ["미팅 일정이 확정되었습니다", "Meeting confirmed"],
  instant: [
    "지금 화상 미팅에 초대됐습니다 · 참여하기",
    "Instant meeting invitation · Join now",
  ],
  invitation: ["화상 미팅에 초대되었습니다", "Video meeting invitation"],
  schedule: [
    "미팅 일정 또는 세부 정보가 변경됐습니다",
    "Meeting schedule or details updated",
  ],
  location: ["미팅 장소가 변경됐습니다", "Meeting location updated"],
  venueRequest: [
    "미팅 장소 변경 요청이 있습니다",
    "Meeting location change requested",
  ],
  venueDeclined: ["장소 변경 요청이 거절됐습니다", "Location change declined"],
  removed: ["운영자가 미팅 일정을 삭제했습니다","An organizer removed a meeting"],
  canceled: ["미팅이 취소됐습니다", "Meeting cancelled"],
  rejected: ["미팅 요청이 거절됐습니다", "Meeting request declined"],
  changed: ["미팅 상태가 변경됐습니다", "Meeting status updated"],
  account: [
    "관리자가 회원 정보를 변경했습니다",
    "Account details updated by an administrator",
  ],
  message: ["새 미팅 메시지가 있습니다", "New meeting message"],
  journal: ["멘토링 일지가 제출되었습니다", "Mentoring journal submitted"],
  extended: ["미팅이 15분 연장되었습니다", "Meeting extended by 15 minutes"],
};
export type Kind = keyof typeof labels;

export function destination(
  kind: Kind,
  meetingId: number | null,
  role: string,
) {
  if (kind === "message" && meetingId) return "/chat/" + meetingId;
  if (kind === "account") return "/profile";
  if (
    [
      "schedule",
      "location",
      "venueRequest",
      "venueDeclined",
      "changed",
      "rejected",
      "canceled",
    ].includes(kind)
  )
    return (
      "/" +
      role.toLowerCase() +
      "?tab=" +
      (["rejected", "canceled"].includes(kind) ? "rejected" : "confirmed")
    );
  if (kind === "instant" && meetingId) return "/instant/" + meetingId;
  if (kind === "followup") return "/hub?view=results";
  if (kind === "reminder") return "/hub?view=offers";
  if (kind === "offer" || kind === "declined" || kind === "retry")
    return "/hub?view=offers";
  if (kind === "registration") return "/admin?tab=users";
  if (kind === "journal") return "/admin/journals";
  if (meetingId && ["confirmed", "invitation", "extended"].includes(kind))
    return "/meetings/" + meetingId;
  const tab =
    kind === "direct"
      ? role === "BUYER"
        ? "direct"
        : "received-requests"
      : kind === "message"
        ? "confirmed"
        : kind === "request"
          ? role === "BUYER"
            ? "pending"
            : "my-slots"
          : "";
  return tab ? "/" + role.toLowerCase() + "?tab=" + tab : "/";
}
