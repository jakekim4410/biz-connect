"use client";
import ServiceArt from "./ServiceArt";
import { useEffect, useRef } from "react";
import { ArrowUpRight, CalendarPlus, FileText, Globe, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import css from "./brief.module.css";

function web(raw?: string) {
  if (!raw?.trim()) return;
  try {
    const url = new URL(
      /^(https?:\/\/|\/)/i.test(raw) ? raw : "https://" + raw,
      window.location.origin,
    );
    if (["https:", "http:"].includes(url.protocol)) return url.href;
  } catch {}
}

export default function CompanyBrief({
  profile: p,
  close,
  propose,
}: {
  profile: any;
  close: () => void;
  propose?: () => void;
}) {
  const en = useI18n().locale === "en";
  const t = (ko: string, eng: string) => (en ? eng : ko);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    const original = document.body.style.overflow;
    node.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      node.close();
      document.body.style.overflow = original;
    };
  }, []);
  const u = p.user ?? {};
  const kr = p.companyNameKr || u.companyName;
  const eng = p.companyNameEn || u.companyNameEn;
  const name =
    (en ? eng : kr) || kr || eng || t("기업 소개", "Company profile");
  const sub = en ? kr : eng;
  const ceo =
    (en && (p.ceoNameEn || u.ceoNameEn)) ||
    p.ceoName ||
    u.ceoNameKo ||
    p.ceoNameEn;
  const facts = [
    [t("산업 분야", "Industry"), p.industrySector || u.industrySector],
    [t("투자 단계", "Stage"), p.investmentStage || u.investmentStage],
    [t("설립 연도", "Founded"), p.yearFounded || u.yearFounded],
    [t("대표자", "CEO"), ceo],
  ].filter(([, v]) => v && v !== "-");
  const blocks = [
    [t("시장 문제", "Problem"), p.problem],
    [t("해결 방법", "Solution"), p.solution],
    [t("비즈니스 모델", "Business model"), p.bizModel],
    [t("주요 성과", "Traction"), p.traction],
  ].filter(([, v]) => v?.trim());
  const site = web(p.websiteUrl || u.websiteUrl),
    deck = web(p.pitchDeckUrl);
  const contacts = p.members?.length ? p.members : [u];
  return (
    <dialog
      ref={ref}
      className={css.modal}
      aria-labelledby="company-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className={css.sheet}>
        <div className={css.scroll}>
          <header className={css.cover}>
            <p>BUSINESS ONE-PAGER</p>
            <h2 id="company-title">{name}</h2>
            {sub && sub !== name && <span>{sub}</span>}
            {site && (
              <a href={site} target="_blank" rel="noopener noreferrer">
                <Globe size={15} />
                {new URL(site).hostname}
                <ArrowUpRight size={14} />
              </a>
            )}
          </header>
          <div className={css.body}>
            {!!facts.length && (
              <dl className={css.facts}>
                {facts.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {(p.productType || p.solutionSummary) && (
              <section className={css.product}>
                <h3><ServiceArt kind="startup"/>{t("주요 제품 및 서비스", "Product & services")}</h3>
                {p.productType && <strong>{p.productType}</strong>}
                {p.solutionSummary && <p>{p.solutionSummary}</p>}
              </section>
            )}
            {!!blocks.length && (
              <div className={css.grid}>
                {blocks.map(([k, v]) => (
                  <section key={k}>
                    <h3>{k}</h3>
                    <p>{v}</p>
                  </section>
                ))}
              </div>
            )}
            <section className={css.people}>
              <h3><ServiceArt kind="buyer"/>{t("비즈니스 연락처", "Business contacts")}</h3>
              {contacts.map((m: any, i: number) => {
                const info = m.onePager ?? (m === u ? p : {});
                const person =
                  (en && (info.picNameEn || m.nameEn)) ||
                  info.picName ||
                  m.name;
                const title =
                  (en && (info.picTitleEn || m.jobTitleEn)) ||
                  info.picTitle ||
                  m.jobTitle;
                const email = info.contactEmail || m.email,
                  linkedin = web(info.linkedinUrl || m.linkedinUrl);
                return (
                  <div key={m.id ?? i}>
                    <div>
                      <b>{person}</b> {title}
                      <small>{info.primaryTech || m.primaryTech}</small>
                    </div>
                    {email && <a href={"mailto:" + email}>{email}</a>}
                    {m.phone && <a href={"tel:" + m.phone}>{m.phone}</a>}
                    {linkedin && (
                      <a
                        href={linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        LinkedIn <ArrowUpRight size={14} />
                      </a>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        </div>
        <button
          className={css.x}
          aria-label={t("닫기", "Close")}
          onClick={close}
        >
          <X size={20} />
        </button>
        <footer>
          {deck && (
            <a href={deck} target="_blank" rel="noopener noreferrer">
              <FileText size={17} />
              {t("피치덱 열기", "Pitch deck")}
              <ArrowUpRight size={15} />
            </a>
          )}
          <button onClick={close}>{t("닫기", "Close")}</button>
          {propose && (
            <button className={css.primary} onClick={propose}>
              <CalendarPlus size={16} />
              {t("다이렉트 미팅 제안", "Direct Proposal")}
            </button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
