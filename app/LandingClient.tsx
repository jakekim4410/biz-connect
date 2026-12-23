"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Rocket,
  ChevronDown,
  CalendarCheck2,
  Video,
  Search,
  NotebookPen,
} from "lucide-react";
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
      icon: Building2,
      title: ko ? "투자자 · 바이어" : "Investor · Buyer",
      description: ko
        ? "관심 분야의 스타트업을 찾고 미팅을 제안하세요."
        : "Find startups in your sector and propose a meeting.",
    },
    {
      id: "SELLER",
      icon: Rocket,
      title: ko ? "스타트업" : "Startup",
      description: ko
        ? "우리 기업을 소개하고 투자자와 바이어를 만나세요."
        : "Showcase your business to investors and buyers.",
    },
  ];
  const steps = [
    [
      Search,
      ko ? "파트너 탐색" : "Find partners",
      ko
        ? "기업 소개를 등록하고 관심 분야와 협업 목표가 맞는 파트너를 찾아보세요."
        : "Create your profile and find companies that share your goals.",
    ],
    [
      CalendarCheck2,
      ko ? "일정 조율" : "Schedule",
      ko
        ? "공개된 시간을 선택하거나 직접 미팅을 제안하고, 확정 후 채팅으로 세부 사항을 정하세요."
        : "Choose an open time or send a proposal. Confirm details in chat.",
    ],
    [
      Video,
      ko ? "화상 미팅" : "Meet online",
      ko
        ? "확정 일정에서 마이크와 스피커를 확인하고, 화면을 공유하며 대화하세요."
        : "Check your audio, join from your schedule and share your screen.",
    ],
    [
      NotebookPen,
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
        <div className={styles.inner}>
          <div className={styles.kicker}>GLOBAL BUSINESS MATCHING</div>
          <h1>
            {ko ? (
              <>
                함께 성장할
                <br />
                <em>파트너를 만나세요</em>
              </>
            ) : (
              <>
                Meet your next
                <br />
                <em>business partner</em>
              </>
            )}
          </h1>
          <p>
            {ko ? (
              <>
                스타트업과 투자자, 바이어를 연결합니다.
                <br />
                파트너 탐색부터 화상 미팅과 멘토링까지 한곳에서.
              </>
            ) : (
              <>
                Connect with startups, investors and buyers.
                <br />
                Find a match, meet online and plan your next steps.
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
                  ? "간편 가입하기"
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
      <section id="partners" className={styles.roles}>
        <h2>{ko ? "어떤 역할로 참여하시나요?" : "Choose your role"}</h2>
        <div className={styles.grid}>
          {roles.map(({ id, icon: Icon, title, description }) => (
            <Link
              key={id}
              href={
                onboarding
                  ? `/register?social=1&role=${id}`
                  : `/register?role=${id}`
              }
            >
              <span>
                <Icon size={30} strokeWidth={1.8} />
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
        <h2>{ko ? "이용 방법" : "How it works"}</h2>
        <ol>
          {steps.map(([Icon, title, detail], index) => (
            <li key={title}>
              <div>
                <Icon size={24} />
                <b>0{index + 1}</b>
              </div>
              <h3>{title}</h3>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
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
