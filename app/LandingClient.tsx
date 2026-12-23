"use client";

import ServiceArt from "@/components/ServiceArt";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, Globe2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import styles from "./landing.module.css";

export default function LandingClient({
  onboarding = false,
}: {
  onboarding?: boolean;
}) {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const roles = [
    {
      id: "BUYER",
      icon: "buyer",
      title: ko ? "투자자 · 바이어" : "Investor · Buyer",
      description: ko
        ? "관심 분야의 스타트업을 찾고 미팅을 제안하세요."
        : "Find startups in your sector and propose a meeting.",
    },
    {
      id: "SELLER",
      icon: "startup",
      title: ko ? "스타트업" : "Startup",
      description: ko
        ? "우리 기업을 소개하고 투자자와 바이어를 만나세요."
        : "Showcase your business to investors and buyers.",
    },
  ] as const;
  const steps = [
    [
      "match",
      ko ? "파트너 탐색" : "Find partners",
      ko
        ? "기업 소개를 등록하고 관심 분야와 협업 목표가 맞는 파트너를 찾아보세요."
        : "Create your profile and find companies that share your goals.",
    ],
    [
      "date",
      ko ? "일정 조율" : "Schedule",
      ko
        ? "공개된 시간을 선택하거나 직접 미팅을 제안하고, 확정 후 채팅으로 세부 사항을 정하세요."
        : "Choose an open time or send a proposal. Confirm details in chat.",
    ],
    [
      "video",
      ko ? "화상 미팅" : "Meet online",
      ko
        ? "확정 일정에서 마이크와 스피커를 확인하고, 화면을 공유하며 대화하세요."
        : "Check your audio, join from your schedule and share your screen.",
    ],
    [
      "journal",
      ko ? "멘토링 일지" : "Mentoring journal",
      ko
        ? "멘토는 미팅 종료 후 논의한 내용과 다음 과제를 기록하고 관리자에게 제출할 수 있습니다."
        : "After the meeting, mentors can record next steps and submit a journal to the organizer.",
    ],
  ] as const;
  const faq = ko
    ? [
        [
          "가입 후 바로 이용할 수 있나요?",
          "소셜 계정으로 먼저 가입하고 기업 정보는 나중에 등록하세요. 스타트업의 첫 등록자는 프로필 제출 후 바로 매칭할 수 있습니다. 투자자와 바이어는 승인 후 이용할 수 있으며, 기존 기업에 합류하려면 담당자의 승인이 필요합니다.",
        ],
        [
          "화상 미팅은 몇 명까지 참여할 수 있나요?",
          "멘토와 스타트업 담당자 외에 승인된 회원 4명을 초대해 최대 6명이 함께할 수 있습니다. 확정된 미팅에서 시작 10분 전부터 입장할 수 있습니다.",
        ],
        [
          "회의 시간을 연장할 수 있나요?",
          "처음 예약할 때 30분부터 120분까지 선택할 수 있습니다. 종료 5분 전부터 다음 일정과 겹치지 않으면 멘토가 15분씩 연장할 수 있습니다.",
        ],
        [
          "스마트폰에서도 사용할 수 있나요?",
          "모바일 브라우저에서 이용할 수 있습니다. 홈 화면에 추가한 후 로그인하고 상단 알림 메뉴에서 기기 알림을 켜세요.",
        ],
      ]
    : [
        [
          "Can I start right away?",
          "Sign up with a social account and add your business profile later. The first startup member can start matching after submitting their profile. Buyers and investors need approval. Existing teams approve new members.",
        ],
        [
          "How many people can join a meeting?",
          "Up to six, including four invited members. Join from your confirmed meetings up to ten minutes before the start.",
        ],
        [
          "Can I extend a meeting?",
          "Book 30 to 120 minutes. In the last five minutes, the mentor can add 15 minutes if schedules allow.",
        ],
        [
          "Can I use my phone?",
          "Use a mobile browser, add BizConnect to your home screen and enable device notifications from the bell menu.",
        ],
      ];
  return (
    <div className={styles.home}>
      <section className={styles.hero}>
        <div className={styles.orbit} aria-hidden="true">
          <Image
            className={styles.scene}
            src="/flow.webp"
            fill
            sizes="(max-width:740px) 100vw, 53vw"
            preload
            alt=""
            unoptimized
          />
        </div>
        <div className={styles.inner}>
          <div className={styles.kicker}>
            <Globe2 size={17} /> GLOBAL BUSINESS MATCHING
          </div>
          <h1>
            {ko ? (
              <>
                우리 기업에 맞는
                <br />
                <em>파트너를 만나세요</em>
              </>
            ) : (
              <>
                Connect with the
                <br />
                <em>right partners.</em>
              </>
            )}
          </h1>
          <p>
            {ko ? (
              <>
                스타트업과 투자자, 해외 바이어를 연결합니다.
                <br />
                미팅 제안부터 화상 상담과 멘토링까지 한곳에서.
              </>
            ) : (
              <>
                Connect with global buyers, investors and startups.
                <br />
                Plan in-person meetings and follow up by video.
              </>
            )}
          </p>
          <div className={styles.actions}>
            <Link href={onboarding ? "/welcome" : "/register"}>
              {onboarding
                ? ko
                  ? "프로필 작성"
                  : "Create profile"
                : ko
                  ? "무료로 시작하기"
                  : "Get started"}
              <ArrowRight size={19} />
            </Link>
            <a href="#guide">
              {ko ? "이용 방법" : "How it works"}
              <ChevronDown size={17} />
            </a>
          </div>
        </div>
      </section>
      <section id="references" className={styles.references}>
        <div>
          <h2>{ko ? "주요 활용 사례" : "Selected events"}</h2>
          <ul>
            {[
              ["KOTRA", ko ? "수출 상담회" : "Trade meetings"],
              ["KSGC", "K-Startup Grand Challenge"],
              ["MWC", "Barcelona"],
              ["CES", "Las Vegas"],
            ].map(([name, detail]) => (
              <li key={name}>
                <strong>{name}</strong>
                <span>{detail}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section id="partners" className={styles.roles}>
        <div className={styles.label}>BUSINESS MATCHING</div>
        <h2>{ko ? "어떤 역할로 참여하시나요?" : "Choose your role"}</h2>
        <div className={styles.grid}>
          {roles.map(({ id, icon, title, description }) => (
            <Link
              key={id}
              href={
                onboarding
                  ? `/register?social=1&role=${id}`
                  : `/register?role=${id}`
              }
            >
              <span>
                <ServiceArt kind={icon} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <ArrowUpRight size={22} aria-hidden />
            </Link>
          ))}
        </div>
      </section>
      <section id="guide" className={styles.guide}>
        <h2>{ko ? "미팅은 이렇게 진행됩니다" : "How it works"}</h2>
        <ol>
          {steps.map(([icon, title, detail], index) => (
            <li key={title}>
              <div>
                <ServiceArt kind={icon} />
                <b>0{index + 1}</b>
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className={styles.story}>
        <div className={styles.storyInner}>
          <figure>
            <Image
              src="/bearplane-expo.jpg"
              width={850}
              height={639}
              alt={
                ko
                  ? "전시장 KT 부스를 둘러보는 방문객들"
                  : "Visitors at the KT exhibition booth"
              }
              unoptimized
            />
            <figcaption>© Bearplane</figcaption>
          </figure>
          <div>
            <div className={styles.label}>BIZCONNECT BY BEARPLANE</div>
            <h2>
              {ko ? (
                <>
                  전시장에서 시작된 인연을
                  <br />
                  다음 미팅으로
                </>
              ) : (
                <>
                  From the exhibition floor
                  <br />
                  to the next meeting
                </>
              )}
            </h2>
            <p>
              {ko
                ? "모회사 베어플레인은 국내외 전시와 기업 행사를 기획하고 운영합니다. BizConnect는 그 현장 경험을 바탕으로 스타트업과 바이어가 만나는 자리를 넓혀가고 있습니다."
                : "Our parent company Bearplane plans and runs exhibitions and corporate events. BizConnect builds on that experience to bring startups and buyers together across markets."}
            </p>
            <p>
              {ko
                ? "행사 전에 관심 기업에 시간을 제안하고, 현장에서 만난 담당자와는 화상으로 후속 논의를 이어가세요."
                : "Propose a time before the event, then pick up the conversation online with the people you met."}
            </p>
            <a
              href="https://bearplane.co.kr/"
              target="_blank"
              rel="noopener noreferrer"
            >
              {ko ? "베어플레인 포트폴리오" : "Explore Bearplane’s work"}
              <ArrowUpRight size={18} />
            </a>
          </div>
        </div>
      </section>
      <section id="faq" className={styles.faq}>
        <h2>{ko ? "자주 묻는 질문" : "Frequently asked questions"}</h2>
        <div>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={19} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer>
        © 2026 BizConnect{" "}
        <Link href="/privacy">
          {ko ? "개인정보 처리방침" : "Privacy Policy"}
        </Link>
      </footer>
    </div>
  );
}
