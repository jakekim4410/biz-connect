"use client";

import { useState } from "react";
import ServiceArt from "@/components/ServiceArt";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Globe2,
  Pause,
  Play,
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
  const [paused, setPaused] = useState(false);
  const [selected, select] = useState(0);
  const events = [
    ["KOTRA", "kotra.png", ko ? "수출 상담회" : "Trade meetings"],
    ["KSGC", "ksgc.png", ko ? "글로벌 창업 지원" : "Startup mentoring"],
    ["MWC", "mwc.png", "Barcelona"],
    ["CES", "ces.svg", "Las Vegas"],
  ];
  const uses = ko
    ? [
        [
          "B2B 상담회",
          "수십 개 기업의 상담 일정을 한눈에",
          "바이어별로 가능한 시간을 열면 참가 기업이 원하는 시간을 신청합니다. 운영자는 대기 중인 요청과 확정된 상담을 구분해 확인합니다.",
          "현장에서 일정이 바뀌어도 담당자마다 엑셀 시간표를 다시 취합할 필요가 줄어듭니다.",
        ],
        [
          "B2C 개별 상담",
          "참여자가 직접 고르는 1대1 상담",
          "창업지원센터에서 전문가 상담을 운영한다면, 프로그램에 등록한 창업자가 가능한 시간을 골라 신청합니다. 확정된 일정에서 바로 화상 상담에 참여합니다.",
          "담당자가 전화로 시간을 맞추거나 화상회의 링크를 따로 보낼 일을 줄일 수 있습니다.",
        ],
        [
          "상시 멘토링",
          "다음 상담까지 이어지는 멘토링",
          "멘토가 상담 가능한 시간을 정기적으로 열고, 참여 기업은 필요한 시점에 미팅을 신청합니다. 상담을 마치면 멘토가 논의 내용과 다음 과제를 일지에 기록해 제출합니다.",
          "운영자는 미팅별로 제출 현황을 확인할 수 있어 이메일로 일지 파일을 모으는 수고가 줄어듭니다.",
        ],
      ]
    : [
        [
          "B2B events",
          "Coordinate meetings across dozens of companies",
          "Buyers publish availability and exhibitors request time slots. Organizers see pending requests and confirmed meetings separately.",
          "When plans change, teams can consult one schedule instead of merging spreadsheets.",
        ],
        [
          "B2C sessions",
          "Let participants choose a one-on-one session",
          "At a startup support center, enrolled founders can request an expert’s open slot and join the video call from the confirmed booking.",
          "Staff spend less time coordinating by phone and sending meeting links.",
        ],
        [
          "Mentoring",
          "Keep mentoring on track between sessions",
          "Mentors open slots throughout the program. Teams book as needed. After each call, mentors submit notes and next steps.",
          "Organizers can check submissions by meeting without collecting files by email.",
        ],
      ];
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
    <div className={styles.home} data-paused={paused}>
      <section className={styles.hero}>
        <div className={styles.orbit} aria-hidden="true">
          <Image
            className={styles.scene}
            src="/scenes/fiber-loop.webp"
            fill
            sizes="(max-width:740px) 100vw, 50vw"
            preload
            alt=""
            unoptimized
          />
          <svg viewBox="0 0 600 400" className={styles.light}>
            <defs>
              <radialGradient id="junctionGlow">
                <stop stopColor="white" />
                <stop offset=".13" stopColor="#94faff" stopOpacity=".85" />
                <stop offset=".46" stopColor="#23caff" stopOpacity=".29" />
                <stop offset="1" stopColor="#145dff" stopOpacity="0" />
              </radialGradient>
            </defs>
            {[
              styles.stream,
              styles.spark,
              styles.returnFlow,
              styles.outer,
              styles.innerArc,
            ].map((className) => (
              <path
                key={className}
                className={className}
                pathLength="1000"
                d="M300 200 C351 157 397 120 448 120 C508 120 552 155 552 200 C552 245 508 280 448 280 C392 280 351 243 300 200 C249 157 208 120 146 120 C90 120 47 155 47 200 C47 245 90 280 146 280 C208 280 249 243 300 200Z"
              />
            ))}
            <g className={styles.junction} fill="url(#junctionGlow)">
              <circle cx="300" cy="200" r="52" />
              <ellipse cx="300" cy="200" rx="99" ry="4" />
            </g>
            {[
              [137, 126],
              [511, 249],
              [84, 263],
              [438, 124],
              [197, 269],
              [547, 185],
            ].map(([cx, cy], i) => (
              <g
                key={cx}
                className={styles.glint}
                style={{ animationDelay: -i * 1.47 + "s" }}
              >
                <circle cx={cx} cy={cy} r="14" fill="url(#junctionGlow)" />
                <circle cx={cx} cy={cy} r="1.8" fill="white" />
              </g>
            ))}
          </svg>
        </div>
        <div className={styles.inner}>
          <div className={styles.kicker}>
            <Globe2 size={17} /> MEETINGS & MENTORING
          </div>
          <h1>
            {ko ? (
              <>
                상담 일정부터
                <br />
                <em>멘토링 일지까지</em>
              </>
            ) : (
              <>
                One place for
                <br />
                <em>every meeting</em>
              </>
            )}
          </h1>
          <p>
            {ko ? (
              <>
                대규모 기업 상담회부터 상시 멘토링까지,
                <br />
                예약과 화상 미팅, 상담 기록을 한곳에서 관리하세요.
              </>
            ) : (
              <>
                Run trade meetings and ongoing mentoring.
                <br />
                Manage bookings, video calls and notes together.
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
            <a href="#uses">
              {ko ? "활용 사례" : "Use cases"}
              <ChevronDown size={17} />
            </a>
          </div>
        </div>
      </section>
      <section id="references" className={styles.references}>
        <div>
          <h2>{ko ? "행사 활용 사례" : "Past events"}</h2>
          <div className={styles.window}>
            <div className={styles.track}>
              {[0, 1].map((copy) => (
                <ul key={copy} aria-hidden={copy === 1}>
                  {events.map(([name, file, detail]) => (
                    <li key={name}>
                      <Image
                        src={`/events/${file}`}
                        alt={name}
                        width={154}
                        height={44}
                        unoptimized
                      />
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
          <button
            type="button"
            className={styles.motion}
            onClick={() => setPaused(!paused)}
            aria-label={
              paused
                ? ko
                  ? "애니메이션 재생"
                  : "Play animations"
                : ko
                  ? "애니메이션 일시 정지"
                  : "Pause animations"
            }
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        </div>
      </section>
      <section id="uses" className={styles.story}>
        <div className={styles.storyInner}>
          <figure>
            <Image
              src="/scenes/consultations.webp"
              width={1188}
              height={792}
              alt=""
              unoptimized
            />
          </figure>
          <div>
            <div className={styles.label}>USE CASES</div>
            <h2>
              {ko
                ? "상담 운영, 어떻게 달라질까요?"
                : "How teams use BizConnect"}
            </h2>
            <div
              className={styles.options}
              role="group"
              aria-label={ko ? "운영 유형" : "Program type"}
            >
              {uses.map(([name], i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={selected === i}
                  onClick={() => select(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div aria-live="polite" aria-atomic="true">
              <h3>{uses[selected][1]}</h3>
              <p>{uses[selected][2]}</p>
              <p>{uses[selected][3]}</p>
            </div>
          </div>
        </div>
      </section>
      <section id="guide" className={styles.guide}>
        <h2>
          {ko ? "한 번 잡은 일정에서 미팅과 일지 제출까지" : "How it works"}
        </h2>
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
