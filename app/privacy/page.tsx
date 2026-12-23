"use client";
import { PRIVACY_CONTENT } from "@/lib/privacy";
import { useI18n } from "@/lib/i18n";

export default function PrivacyPage(){
  const {locale}=useI18n();
  const policy=PRIVACY_CONTENT[locale];
  return <article className="mx-auto max-w-3xl px-6 py-12 text-slate-800">
    <h1 className="mb-8 text-3xl font-bold">{policy.title}</h1>
    {policy.sections.map(section=><section key={section.title} className="mb-8">
      <h2 className="mb-2 text-lg font-bold">{section.title}</h2>
      {"body" in section && <p>{section.body}</p>}
      <ul className="list-disc pl-5 mt-2 space-y-1">{section.items.map(item=><li key={item}>{item}</li>)}</ul>
    </section>)}
    <p className="text-sm text-slate-600">{policy.effectiveDate}</p>
  </article>;
}
