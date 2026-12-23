export const stages = {
  follow: ["후속 상담", "Follow-up"],
  review: ["투자 검토", "Investment review"],
  poc: ["기술 실증", "Proof of concept"],
  mou: ["업무 협약", "Partnership"],
  deal: ["계약 체결", "Contract"],
  funded: ["투자 유치", "Funding"],
  goal: ["멘토링 과제", "Mentoring task"],
  closed: ["종료", "Closed"],
  missed: ["미진행", "Did not meet"],
} as const;
export type Option = {
  id: number;
  start: string;
  end: string;
  location: string;
};
export const confirmed = ["CONFIRMED", "ACCEPTED"];
export const reasons = [
  "타기업 매칭",
  "Matched with another company",
  "EXPIRED_SCHEDULE",
];
export function recoverable(reason: string | null) {
  return reasons.includes(reason ?? "");
}
export const accessDate = (d: Date | null | undefined) =>
  d ? d.toISOString().slice(0, 10) : "";
