export const PRIVACY_CONTENT = {
  ko: {
    title: "개인정보 처리방침",
    subtitle: "Privacy Policy",
    effectiveDate: "본 방침은 2025년 1월 1일부터 시행됩니다.",
    agreeBtn: "동의하고 닫기",
    closeBtn: "닫기",
    sections: [
      { title: "1. 수집하는 개인정보 항목", body: "BizConnect는 회원가입 및 서비스 제공을 위해 아래의 개인정보를 수집합니다.", items: ["소셜 가입 시 필수 항목은 제공자, 회원 식별자, 이메일이며, 선택한 참여 유형이 있으면 함께 저장합니다. 소셜 회원이 입력 중인 프로필은 자동 저장되며 제출하거나 가입 계정을 삭제하면 임시본은 삭제됩니다.", "매칭 프로필 등록 시 이메일, 비밀번호(이메일 가입 시), 성명(한/영문), 회사명(한/영문), 대표자명, 직함, 전화번호", "선택항목: 관심 산업군, 선호 파트너, LinkedIn URL", "소셜 로그인 시 Google 또는 네이버의 회원 식별자와 이메일을 계정 연결에 사용합니다.", "미팅 일정, 채팅 메시지, 업로드한 기업 소개 자료, 화상회의에서 공유하는 실시간 음성·영상·화면 및 연결 진단 정보", "AI 검색 이용 시 검색어와 결과를 저장하며, 추천을 위해 검색어와 후보 기업의 소개 및 매칭 프로필 정보를 Anthropic에 전송합니다.", "회의 참여 정보, 멘토링 일지, 관심 기업, 프로그램 신청, 만족도 및 상담 성과, 알림 수신 설정 및 푸시 구독 정보와 기기별 최근 알림 테스트 시각 및 결과", "유료 이용권 구매 시 주문번호, 결제 식별자, 금액, 승인·취소 상태 및 이용 기간 (카드번호는 저장하지 않음)", "즉석 미팅 초대를 위한 최근 접속 시각. 접속 표시를 켜면 승인된 미팅 개설자에게 이름과 회사명이 표시됩니다.", "자동수집: 접속 IP, 서비스 이용 기록"] },
      { title: "2. 개인정보의 수집 및 이용 목적", items: ["회원 식별 및 서비스 제공", "비즈니스 매칭 및 미팅 주선", "서비스 관련 공지 및 안내 발송", "부정 이용 방지 및 서비스 품질 개선"] },
      { title: "3. 개인정보의 보유 및 이용 기간", body: "회원 탈퇴 시까지 보유하며, 탈퇴 후 즉시 파기합니다.", items: ["계약 또는 청약철회 기록: 5년 (전자상거래법)", "접속 로그 기록: 3개월 (통신비밀보호법)"] },
      { title: "4. 개인정보의 제3자 제공", body: "수집된 개인정보는 원칙적으로 제3자에게 제공하지 않습니다.", items: ["이용자가 사전에 동의한 경우", "법령의 규정에 의거하거나 수사 목적으로 법령에 정해진 절차와 방법에 따라 수사기관의 요구가 있는 경우"] },
      { title: "5. 개인정보 처리의 위탁", items: ["토스페이먼츠 — 이용권 결제 승인 및 거래 확인", "Supabase Inc. — 데이터베이스 및 스토리지 운영", "Resend Inc. — 이메일 발송 서비스", "Amazon Web Services — 클라우드 인프라", "Vercel — 웹 서비스 호스팅", "Anthropic — AI 파트너 검색 및 추천", "LiveKit Cloud — 실시간 영상·음성 전달 및 세션 분석(분석 데이터 저장 지역은 미국). BizConnect는 회의 음성·영상을 녹화하지 않습니다."] },
      { title: "6. 정보주체의 권리", body: "이용자는 언제든지 아래 권리를 행사할 수 있습니다.", items: ["개인정보 열람 요청", "개인정보 정정·삭제 요청", "개인정보 처리 정지 요청", "동의 철회 (회원 탈퇴)"] },
      { title: "7. 개인정보 보호책임자", items: ["서비스명: 비즈커넥트 (BizConnect)", "개발사: 주식회사 더엣지", "문의처: jh_kim@openhrd.com"] },
    ],
  },
  en: {
    title: "Privacy Policy",
    subtitle: "개인정보 처리방침",
    effectiveDate: "This policy is effective from January 1, 2025.",
    agreeBtn: "Agree & Close",
    closeBtn: "Close",
    sections: [
      { title: "1. Personal Information Collected", body: "BizConnect collects the following personal information for membership registration and service provision.", items: ["Social signup requires provider, account ID and email. We also save your role if selected. Social profile drafts are saved until submission or account deletion.", "Matching profile: Email, password (email registration only), name (Korean/English), company name (Korean/English), CEO name, job title, phone number", "Optional: Industries of interest, preferred partners, LinkedIn URL", "Social sign-in uses a Google or NAVER account identifier and email for account linking.", "Meeting schedules, chat messages, uploaded company presentations, live audio, video, screen sharing and connection diagnostics", "When you use AI search, we store queries and results and send queries and candidate company and matching profile details to Anthropic for recommendations.", "Meeting participation, mentoring journals, bookmarks, program applications, feedback and outcomes, notification preferences, push subscriptions, and the time and outcome of each device’s latest notification test", "Pass purchases: order and payment IDs, amount, status and access dates. Card numbers are not stored.", "Last active time for instant invitations. When online visibility is on, approved hosts can see your name and company.", "Auto-collected: IP address, service usage logs"] },
      { title: "2. Purpose of Collection and Use", items: ["Member identification and service provision", "Business matching and meeting arrangement", "Service notices and announcements", "Fraud prevention and service improvement"] },
      { title: "3. Retention Period", body: "Data is retained until membership termination and immediately destroyed thereafter.", items: ["Contract or withdrawal records: 5 years (E-Commerce Act)", "Access logs: 3 months (Communications Privacy Act)"] },
      { title: "4. Disclosure to Third Parties", body: "Personal information is not provided to third parties in principle, except in the following cases.", items: ["When the user has given prior consent", "When required by law or by investigative authorities following legal procedures"] },
      { title: "5. Data Processing Consignment", items: ["Toss Payments — Payment authorization and verification", "Supabase Inc. — Database and storage operations", "Resend Inc. — Email delivery service", "Amazon Web Services — Cloud infrastructure", "Vercel — web hosting", "Anthropic — AI partner search and recommendations", "LiveKit Cloud — live media transport and session analytics (analytics stored in the United States). BizConnect does not record meetings."] },
      { title: "6. Rights of Data Subjects", body: "Users may exercise the following rights at any time.", items: ["Request access to personal information", "Request correction or deletion", "Request suspension of processing", "Withdraw consent (account deletion)"] },
      { title: "7. Privacy Officer", items: ["Service: BizConnect", "Developer: TheEDGE.Inc", "Contact: jh_kim@openhrd.com"] },
    ],
  },
};
