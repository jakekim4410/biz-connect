import ServiceArt from "./ServiceArt";
import { minutesBetween } from "@/lib/meetingTime";
import { useI18n } from "@/lib/i18n";

type Party = {
  companyName: string;
  companyNameEn?: string;
  name: string;
  nameEn?: string;
  jobTitle?: string;
  jobTitleEn?: string;
  onePager?: { solutionSummary?: string };
};
type Request = {
  slot: { startTime: string; endTime: string; location?: string };
  meeting: { proposal?: string; buyer?: Party; seller?: Party };
};
export default function RequestSummary({
  request,
  partner,
}: {
  request: Request;
  partner: "buyer" | "seller";
}) {
  const { locale } = useI18n();
  const en = locale === "en";
  const { meeting, slot } = request;
  const company = meeting[partner];
  const dt = new Date(slot.startTime);
  const place =
    slot.location === "__TBA__"
      ? en
        ? "Link to follow"
        : "링크 추후 안내"
      : slot.location;
  return (
    <>
      <div className="work-contact">
        <ServiceArt kind={partner === "seller" ? "startup" : "buyer"} />
        <div>
          <strong>
            {(en && company?.companyNameEn) || company?.companyName}
          </strong>
          <p>
            {[
              (en && company?.nameEn) || company?.name,
              (en && company?.jobTitleEn) || company?.jobTitle,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      <div className="work-summary">
        <strong>
          {dt.toLocaleString(en ? "en-US" : "ko-KR", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
            timeZoneName: "short",
          })}{" "}
          · {minutesBetween(slot.startTime, slot.endTime)}
          {en ? " min" : "분"}
        </strong>
        {place && <p>{place}</p>}
      </div>
      {meeting.proposal && (
        <section>
          <h3 className="font-bold mb-1">
            {en ? "Meeting proposal" : "미팅 제안 내용"}
          </h3>
          <p className="whitespace-pre-wrap leading-relaxed">
            {meeting.proposal}
          </p>
        </section>
      )}
      {company?.onePager?.solutionSummary && (
        <p>{company.onePager.solutionSummary}</p>
      )}
    </>
  );
}
