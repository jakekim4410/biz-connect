"use client";
import { PRIVACY_CONTENT } from "@/lib/privacy";
import { useI18n } from "@/lib/i18n";

export default function PrivacyPage() {
  const { locale } = useI18n();
  const policy = PRIVACY_CONTENT[locale];
  const ko = locale === "ko";
  const email = "jh_kim@openhrd.com";
  const title = ko
    ? "BizConnect 계정 및 개인정보 삭제 요청"
    : "Request deletion of your BizConnect account and data";
  const message = ko
    ? "이 이메일 주소에 연결된 BizConnect 계정과 관련 개인정보의 삭제를 요청합니다."
    : "Please delete the BizConnect account associated with this email address and its personal data.";
  return (
    <article className="mx-auto max-w-3xl px-6 py-12 text-slate-800">
      <h1 className="mb-8 text-3xl font-bold">{policy.title}</h1>
      <a className="block my-4 text-blue-700 underline" href="#delete-account">
        {title}
      </a>
      {policy.sections.map((section) => (
        <section key={section.title} className="mb-8">
          <h2 className="mb-2 text-lg font-bold">{section.title}</h2>
          {"body" in section && <p>{section.body}</p>}
          <ul className="list-disc pl-5 mt-2 space-y-1">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-sm text-slate-600">{policy.effectiveDate}</p>
      <section
        id="delete-account"
        className="mt-8 scroll-mt-24 rounded-2xl bg-[#10104b] p-6 text-white space-y-4"
      >
        <h2 className="font-bold text-xl text-white">{title}</h2>
        <p>
          {ko
            ? "로그인 없이도 요청할 수 있습니다. 가입한 이메일 계정에서 아래 주소로 삭제 요청을 보내세요. 비밀번호나 신분증은 보내지 마세요."
            : "No sign-in is required. Send a request from your registered email address to the address below. Do not include passwords or ID documents."}
        </p>
        <p className="font-bold select-all">{email}</p>
        <a
          className="inline-block rounded-xl bg-[#bafa49] px-4 py-3 font-bold text-[#10104b]"
          href={`mailto:${email}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(message)}`}
        >
          {ko ? "삭제 요청 메일 작성" : "Compose deletion request"}
        </a>
        <p className="text-sm">
          {ko
            ? "메일 앱이 열리면 전송을 눌러 주세요. 본인 확인 후 계정과 프로필 등 관련 개인정보를 삭제합니다. 위 보유 기간에 따라 계약·청약철회 기록은 5년, 접속 로그는 3개월간 보관합니다."
            : "Press Send in your email app. After verifying ownership, we delete the account, profile and associated personal data. Under the retention policy above, contract or withdrawal records are kept for five years and access logs for three months."}
        </p>
      </section>
    </article>
  );
}
