"use client";

import { useEffect, useState } from "react";
import EarthVideo from "@/components/EarthVideo";
import ServiceArt from "@/components/ServiceArt";
import Image from "next/image";
import Link from "next/link";
import {
  ChartColumn,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import styles from "./landing.module.css";

function useRotation(delay: number) {
  const [stopped, setStopped] = useState<boolean | null>(null);
  const [reduce, setReduce] = useState(false);
  const [position, setPosition] = useState({ index: 0, direction: 0 });
  const paused = stopped ?? reduce;
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(
      () => setPosition((p) => ({ index: p.index + 1, direction: 1 })),
      delay,
    );
    return () => clearTimeout(timer);
  }, [delay, paused, position]);
  return {
    ...position,
    paused,
    toggle: () => setStopped(!paused),
    move: (direction: number) =>
      setPosition((p) => ({ index: p.index + direction, direction })),
    choose: (index: number) => {
      setStopped(true);
      setPosition({ index, direction: 0 });
    },
  };
}

export default function LandingClient({
  onboarding = false,
}: {
  onboarding?: boolean;
}) {
  const { locale } = useI18n();
  const ko = locale === "ko";
  const [paused, setPaused] = useState(false);
  const logos = useRotation(3400);
  const stories = useRotation(9500);
  const events = [
    ["KOTRA", "kotra.png", ko ? "수출 상담회" : "Trade meetings"],
    ["KOTRA AI", "", ko ? "기술 교류" : "Technology"],
    [
      "INVEST KOREA SUMMIT",
      "iks.png",
      ko ? "외국인투자 유치" : "Investment summit",
    ],
    ["KSGC", "ksgc.png", ko ? "글로벌 창업 지원" : "Startup mentoring"],
    ["MWC", "mwc.png", "Barcelona"],
    ["CES", "ces.svg", "Las Vegas"],
  ];
  const uses = ko
    ? [
        [
          "B2B 상담회",
          "대규모 비즈니스 상담회를 여는 기관·기업",
          "수출 상담회를 앞두고 바이어가 가능한 시간을 등록하면 참가 기업이 제품과 기업 소개를 공유하고 미팅을 신청합니다.",
          "운영자는 시간대별 신청과 확정 내역을 한곳에서 확인합니다. 일정이 바뀔 때마다 기업별 시간표를 다시 합칠 일이 줄어듭니다.",
        ],
        [
          "B2C 개별 상담",
          "개인별 전문 상담을 제공하는 지원센터",
          "창업지원센터에서 전문가가 상담 시간을 공개하면 창업자가 원하는 시간을 골라 신청합니다. 확정된 일정에서 바로 화상 상담에 들어갑니다.",
          "센터는 예약 전화를 주고받거나 사람마다 화상회의 링크를 따로 보내는 시간을 줄일 수 있습니다.",
        ],
        [
          "상시 멘토링",
          "상시 멘토링을 운영하는 기관·기업",
          "멘토는 상담을 마친 자리에서 논의 내용과 다음 과제를 일지에 적어 제출합니다. 참여 기업은 자료 전달이나 후속 상담 같은 할 일을 기록합니다.",
          "운영자는 상담별로 일지 제출 여부를 확인할 수 있어, 멘토마다 파일을 요청하고 정리하는 시간을 아낄 수 있습니다.",
        ],
      ]
    : [
        [
          "B2B events",
          "Trade event organizers and business associations",
          "Buyers publish their availability before a trade event. Exhibitors share company and product information and request a meeting.",
          "Organizers see requests and confirmed times together, so a change doesn’t mean merging another round of spreadsheets.",
        ],
        [
          "1:1 sessions",
          "Centers offering one-on-one advice",
          "At a startup center, advisers publish their availability. Founders request a time and join the video call from the confirmed booking.",
          "Staff spend less time coordinating by phone and sending individual meeting links.",
        ],
        [
          "Mentoring",
          "Teams running ongoing mentoring programs",
          "Mentors submit notes and next steps as the session ends. Founders can track follow-ups such as sending materials or booking another conversation.",
          "Program leads can check which sessions have notes without chasing individual attachments.",
        ],
      ];
  const selected = stories.index % uses.length;
  const start = (logos.index - (logos.direction === 1 ? 1 : 0)) % events.length;
  const orderedEvents = [...events.slice(start), ...events.slice(0, start)];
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
      ko ? "맞는 기업 찾기" : "Find a partner",
      ko
        ? "기업 소개와 IR 자료를 한곳에서 비교하세요. 관심 산업과 기술, 투자 단계가 맞는 기업을 추천받을 수 있습니다."
        : "Compare profiles and pitch decks. Get recommendations based on industry, technology and investment stage.",
    ],
    [
      "date",
      ko ? "미팅 시간 정하기" : "Agree on a time",
      ko
        ? "상대가 공개한 시간 중 하나를 골라 신청하세요. 일정이 바뀌면 알림을 받고 채팅으로 세부 사항을 조율할 수 있습니다."
        : "Request an available time, get updates when plans change and agree on the details in chat.",
    ],
    [
      "video",
      ko ? "현장·화상 상담" : "Meet in person or online",
      ko
        ? "확정 일정에서 상담 장소를 확인하거나 바로 화상 미팅에 참여하세요. 별도로 회의 링크를 만들 필요가 없습니다."
        : "Check the venue or join a video call from the booking. There’s no need to create a separate meeting link.",
    ],
    [
      "journal",
      ko ? "결과 기록과 후속 관리" : "Track outcomes",
      ko
        ? "상담을 마치면 일지를 제출하고, 견적서 전달이나 샘플 발송 같은 후속 업무의 기한과 완료 여부를 관리하세요."
        : "Submit meeting notes and track deadlines for follow-ups such as sending a quote or shipping samples.",
    ],
  ] as const;
  const faq = ko
    ? [
        [
          "상담회가 끝난 뒤 실적은 어떻게 정리하나요?",
          "관리자는 성과 보고에서 프로그램을 선택해 미팅 확정률과 일지 제출률, 참가자가 기록한 상담 결과를 확인하고 엑셀로 내려받을 수 있습니다. 멘토가 제출한 일지는 멘토링 일지 메뉴에서 확인하세요.",
        ],
        [
          "가입 후 바로 이용할 수 있나요?",
          "소셜 계정으로 먼저 가입하고 기업 정보는 나중에 등록하세요. 스타트업의 첫 등록자는 프로필 제출 후 바로 매칭할 수 있습니다. 투자자와 바이어는 승인 후 이용할 수 있으며, 기존 기업에 합류하려면 담당자의 승인이 필요합니다.",
        ],
        [
          "예약 없이 미팅을 열 수 있나요?",
          "승인된 멘토와 셀러는 로그인 후 ‘지금 미팅 열기’를 누르세요. 접속 중인 회원을 선택하거나 이메일로 초대할 수 있습니다. 즉석 미팅은 개설자 포함 최대 6명, 60분이며 종료 후 개설자가 일지를 제출할 수 있습니다.",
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
          "How do I report on an event?",
          "Admins can select a program in Reports, review requests, confirmed meetings and participant-reported outcomes, and export results to Excel. Submitted notes are available in Mentoring journals.",
        ],
        [
          "Can I start right away?",
          "Sign up with a social account and add your business profile later. The first startup member can start matching after submitting their profile. Buyers and investors need approval. Existing teams approve new members.",
        ],
        [
          "Can I meet without a booking?",
          "Approved mentors and sellers can select Meet now and invite online members or use a member email address. Instant meetings last 60 minutes with up to six people including the host. The host can submit notes afterwards.",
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
        <div className={styles.earth} aria-hidden="true">
          <EarthVideo paused={paused} />
        </div>
        <button
          type="button"
          className={styles.motion}
          onClick={() => setPaused(!paused)}
          aria-label={
            paused
              ? ko
                ? "배경 영상 재생"
                : "Play background video"
              : ko
                ? "배경 영상 일시 정지"
                : "Pause background video"
          }
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <div className={styles.inner}>
          <div className={styles.kicker}>GLOBAL BUSINESS MATCHING</div>
          <h1>
            {ko ? (
              <>
                복잡한 미팅 운영을 단순하게,
                <br />
                <em>비즈니스 연결을 더 가치 있게.</em>
              </>
            ) : (
              <>
                Simpler meetings.
                <br />
                <em>Stronger connections.</em>
              </>
            )}
          </h1>
          <p>
            {ko ? (
              <>
                대규모 비즈니스 상담회부터 상시 멘토링까지,
                <br />
                기업 매칭과 일정 조율, 화상 미팅, 상담일지를 한곳에서
                관리하세요.
              </>
            ) : (
              <>
                Spend less time merging schedules and chasing reports.
                <br />
                Match partners, host video calls and track outcomes in
                BizConnect.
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
          <div className={styles.viewport}>
            <ul
              key={logos.index}
              data-direction={logos.direction}
              className={styles.track}
            >
              {orderedEvents.map(([name, file, detail]) => (
                <li key={name}>
                  {file ? (
                    <Image
                      src={`/events/${file}`}
                      alt={name}
                      width={154}
                      height={44}
                      unoptimized
                    />
                  ) : (
                    <strong>
                      {ko ? "KOTRA AI혁신포럼" : "KOTRA AI Forum"}
                    </strong>
                  )}
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={styles.controls}>
            <button
              type="button"
              aria-label={ko ? "이전 행사" : "Previous event"}
              onClick={() => logos.move(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label={
                logos.paused
                  ? ko
                    ? "행사 자동 재생"
                    : "Play events"
                  : ko
                    ? "행사 일시 정지"
                    : "Pause events"
              }
              onClick={logos.toggle}
            >
              {logos.paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              aria-label={ko ? "다음 행사" : "Next event"}
              onClick={() => logos.move(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>
      <section id="guide" className={styles.guide}>
        <div className={styles.label}>HOW IT WORKS</div>
        <h2>
          {ko
            ? "기업 매칭부터 성과 보고까지, 하나의 업무 흐름으로"
            : "One workflow from matching to reporting"}
        </h2>
        <p className={styles.lead}>
          {ko
            ? "엑셀 시간표를 합치고, 회의 링크를 보내고, 이메일로 일지를 모으는 일을 줄이세요. 참가자가 직접 파트너와 시간을 선택하면 운영자는 확정 일정과 상담 결과를 한곳에서 확인합니다."
            : "Spend less time merging spreadsheets, sending links and collecting reports. Participants choose partners and times, while organizers track bookings and outcomes together."}
        </p>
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
        <div className={styles.results}>
          <ChartColumn size={24} aria-hidden />
          <div>
            <h3>
              {ko
                ? "행사가 끝나면 바로 확인하는 상담 실적"
                : "Reporting starts with the meetings you already booked"}
            </h3>
            <p>
              {ko
                ? "이메일로 일지를 모아 다시 집계할 필요가 없습니다. 프로그램별 미팅 확정률과 일지 제출률을 확인하고, 상담 실적을 엑셀로 내려받으세요."
                : "See confirmation and journal submission rates for each program. Export results to Excel without tallying emailed reports."}
            </p>
          </div>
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
            <div className={styles.storyBar}>
              <div className={styles.label}>USE CASES</div>
              <button
                type="button"
                aria-label={
                  stories.paused
                    ? ko
                      ? "활용 사례 자동 재생"
                      : "Play use cases"
                    : ko
                      ? "활용 사례 일시 정지"
                      : "Pause use cases"
                }
                onClick={stories.toggle}
              >
                {stories.paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            </div>
            <h2>{ko ? "이런 고객에게 추천합니다" : "Who it’s for"}</h2>
            <p className={styles.audience}>
              {ko
                ? "여러 기업의 상담 일정을 조율하거나 정기적으로 멘토와 참여자를 연결하는 기관·기업에 적합합니다."
                : "Built for organizations coordinating large business events and ongoing mentoring programs."}
            </p>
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
                  onClick={() => stories.choose(i)}
                >
                  {name}
                </button>
              ))}
            </div>
            <div
              className={styles.caseText}
              aria-live={stories.paused ? "polite" : "off"}
              aria-atomic="true"
            >
              {uses.map(([name, title, body, result], i) => (
                <div key={name} aria-hidden={selected !== i}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                  <p>{result}</p>
                </div>
              ))}
            </div>
          </div>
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
