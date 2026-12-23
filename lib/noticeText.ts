export const labels = {
  registration: ["새 회원 승인 요청", "New member approval request"],
  approved: ["가입이 승인되었습니다", "Account approved"],
  request: ["새 미팅 요청이 도착했습니다", "New meeting request"],
  direct: ["새 미팅 제안이 도착했습니다", "New meeting proposal"],
  confirmed: ["미팅 일정이 확정되었습니다", "Meeting confirmed"],
  invitation: ["화상 미팅에 초대되었습니다", "Video meeting invitation"],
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
