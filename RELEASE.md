# BizConnect 출시 및 검증

## 운영 반영

기존 회원과 예약이 있는 PostgreSQL 서비스 기준이다. 운영 DB에 테스트 데이터를 생성하지 않는다.

1. Vercel에서 저장소와 도메인, 운영 DB 연결 대상을 대조하고 현재 배포 ID와 복구 가능한 DB 백업을 확보한다. 기존 배포는 유지한 채 별도 검증 DB와 HTTPS 미리보기에서 먼저 확인한다.
2. 기존 스키마와 비교해서 미적용 SQL만 순서대로 한 번씩 실행한다. prisma/mentoring.sql → prisma/group-video.sql → prisma/social-notifications.sql → prisma/signup.sql → prisma/hub.sql → prisma/payments.sql → prisma/instant.sql → prisma/chat.sql → prisma/push-test.sql 순이다. push-test.sql은 기기별로 가장 최근의 푸시 테스트 시각과 결과를 기록한다. chat.sql은 중복 발송 방지 키와 메시지별 읽음 처리를 위한 열과 인덱스를 추가한다. instant.sql은 즉석 미팅과 일지, 초대 명단, 접속 상태를 위한 InstantRoom, InstantSeat, Presence 테이블을 만들고 행 수준 보안을 활성화한다. signup.sql은 소셜 가입 후 프로필 제출 전까지 계정을 보관할 SignupAccount 테이블과 이메일 고유 인덱스를 추가한다. social-notifications.sql 파일은 Meeting.requestedByRole 열과 SocialIdentity, AppNotice, PushDevice 테이블을 추가한다. 과거 직접 제안의 발신자는 추정하지 않는다. 해당 값이 비어 있는 기존 대기 건은 이전처럼 양측에 표시될 수 있다. 새 제안은 수신 측에서만 수락한다. 운영 환경에서 db push, reset, 개발용 데이터 생성 명령을 실행하지 않는다.
3. 환경별로 아래 항목을 설정한다. 미리보기와 운영 도메인은 각각 등록한다. 비밀 값은 서버에만 보관한다.
4. npm ci 실행 후 npm run release:check로 환경변수 누락과 DB 조회 오류를 점검하고 npm run build로 빌드한다. 이 점검은 제공자의 실제 인증 성공을 보장하지 않는다.
5. 미리보기에서 실제 제공자 계정으로 신규 가입, 기존 계정 연결, 로그인 거절 및 재시도, 이메일 수신, 매칭, 별도 네트워크의 6인 음성·영상과 공유, 종료 후 일지 제출을 확인한다. iPhone과 Android에서 설치 후 앱을 닫고 푸시 수신과 이동, 알림 해지, 로그아웃을 확인한다. 모두 통과하면 같은 버전을 운영에 배포하고 운영 도메인에서 재확인한다.
6. 문제가 생기면 기존 배포로 복귀한다. 추가 테이블과 제출 일지는 유지한다.

| 환경변수 | 용도 |
|---|---|
| DATABASE_URL, DIRECT_URL | 기존 PostgreSQL 연결과 직접 연결 |
| NEXTAUTH_URL, NEXTAUTH_SECRET | 환경별 HTTPS 기본 주소와 기존 인증 비밀 값 |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Google 웹 앱. 승인된 리디렉션 URI는 기본 주소 뒤에 /api/auth/callback/google 추가 |
| NAVER_CLIENT_ID, NAVER_CLIENT_SECRET | 네이버 로그인. Callback URL은 기본 주소 뒤에 /api/auth/callback/naver 추가. 회원 이메일 제공 설정 필요 |
| LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET | wss 주소와 서버 키. 미설정 시 1대1 모드. [화상회의 운영 안내](MENTORING.md) 참고 |
| VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT | 환경별 고정 키 쌍과 관리 연락처 mailto URI. 키 쌍은 신뢰하는 관리 환경에서 web-push의 generateVAPIDKeys로 한 번만 생성 |
| RESEND_API_KEY, CRON_SECRET | 기존 이메일 발송과 일일 상태 정리 |

기존 Supabase, AI 검색 설정도 유지한다. 소셜 로그인 버튼은 각 제공자 키가 설정될 때만 보인다. 신규 사용자는 별도 비밀번호 없이 기업 정보 등록 후 기존 승인 절차를 따른다. 같은 이메일의 기존 계정은 비밀번호 확인 후 연결한다.

## 설치 및 알림

- 설치형 웹앱(PWA)은 웹 배포와 같은 URL을 쓴다. 로그인 전 다운로드 버튼 또는 로그인 후 종 아이콘에서 설치 안내를 연다. Android에서는 브라우저의 앱 설치, iPhone에서는 Safari 공유 메뉴의 홈 화면에 추가를 이용한다. 별도 앱스토어 바이너리는 포함하지 않는다.
- 앱을 보는 동안 15초마다, 화면으로 복귀할 때 알림을 확인한다. 새 알림은 약 6.5초 동안 표시한다. 종 아이콘에서 최근 30개와 읽지 않은 개수를 보고 모두 읽음 처리할 수 있다.
- 가입 승인 요청, 승인 완료, 미팅 신청과 제안, 일정 확정, 초대, 연장, 메시지, 일지 제출을 알린다. 푸시에는 일지 내용이나 메시지 본문을 넣지 않는다. 기기별로 알림을 켜거나 끌 수 있다. 로그아웃 시 현재 브라우저의 푸시 해제를 시도한다. 서비스 워커는 회원 페이지나 회의 데이터를 오프라인 저장하지 않는다.
- 기능별 참고 문서로 [Google 로그인](https://next-auth.js.org/providers/google)과 [Next.js 웹앱](https://nextjs.org/docs/app/guides/progressive-web-apps)이 있다.

## 로컬 회귀 테스트

테스트는 가상 카메라와 마이크를 쓰는 Chromium에서 진행한다. 아래 주소의 폐기 가능한 로컬 DB만 허용한다. 실행할 때마다 테스트 회원과 일정이 생성된다. 외부 인증 응답과 메일 및 푸시 전송은 대체한다. 실제 회의 시작까지 기다리는 대신 확정된 테스트 일정만 현재 시각으로 옮긴다.

프로젝트 루트의 PowerShell에서 새 테스트 DB에 한해 다음을 실행한다.

~~~powershell
$env:DATABASE_URL = "postgresql://biztest@127.0.0.1:55486/postgres"
$env:DIRECT_URL = $env:DATABASE_URL
npm ci
npm ci --prefix tests
./tests/node_modules/.bin/playwright.cmd install chromium
npx prisma db push
npm run build
node tests/flow.cjs
~~~

6인 검증은 TEST_LIVEKIT에 LiveKit 서버 실행 파일의 절대 경로를, TEST_NODE_IP에 로컬 테스트 장비의 미디어용 IPv4 주소를 설정하고 node tests/group.cjs를 실행한다. 검증 버전은 LiveKit Server 1.14.1이다. 테스트가 서버와 임시 키를 생성한다. 로컬 포트 3431, 7880, 7882를 사용하며 두 테스트는 순차 실행한다. TEST_BROWSER로 별도 Chromium 실행 파일을 지정할 수 있다.


## 무료 기능과 유료 AI 검색 운영

- 새 배포 전 prisma/hub.sql을 한 번만 실행한다. 기존 테이블에는 SignupAccount.draft만 추가하며, 새 테이블 여섯 개는 RLS를 활성화한다. 기존 앱으로 되돌려도 이 테이블은 보존한다. 예전 앱은 AI 접근 제한이 없으므로 롤백 시에는 AI 검색 공급자의 키를 비활성화하거나 AI 제한이 적용된 빌드로 복귀한다.
- /hub?view=access 에서 관리자가 결제 확인 후 회원별 만료일을 UTC 기준으로 지정한다. 날짜를 비우고 저장하면 해지된다. 수동 권한은 온라인 결제분과 독립적이다. 자동 갱신은 없다. 관리자와 기업 인증 회원도 유료 기간이 없으면 AI를 호출할 수 없다. 조회 시 DB를 확인하며 캐시보다 먼저 검사한다. 한 번의 AI 요청에서 웹 검색 도구는 최대 1회 사용한다.
- /hub에서 기업 담당자별 공개 프로필의 조건을 비교한다. 선호 표시와 숨김은 개인별로 저장한다. 공개 일정을 고르거나 새 시간을 제안한다. 새 시간은 수락할 때만 기존 미팅 및 슬롯으로 전환한다. 일정 변경 후에는 다운로드한 캘린더 일정을 다시 등록해야 한다.
- 매일 기존 인증된 /api/health 작업에서 향후 24시간 중 확정된 미팅과 UTC 당일 기한의 후속 과제를 알린다. 일정 등록 시점에 따라 당일 급히 잡힌 회의는 일괄 알림 대상에서 빠질 수 있다. ICS 파일에는 15분 전 알림을 포함한다.
- /hub?view=programs 에서 프로그램을 만들고 링크나 QR로 초대한다. 참여 승인은 관리자만 처리한다. 승인자끼리 프로그램 화면에서 제안한 일정을 확정해야 해당 프로그램 보고서에 반영된다. 회원은 기존 공용 기업 디렉터리를 계속 이용한다. 프로그램 종료 시 미확정 제안만 닫는다.
- /hub?view=report 에서 회의 기록과 프로그램 제안 건수를 구분한다. 종료는 일정 경과 또는 회의 종료를 뜻하며 실제 진행 여부는 참가자 자기보고다. 설문과 후속 과제는 작성자와 총관리자만 읽는다. Excel은 미팅별 실적, 인쇄 및 PDF 저장은 보고서 화면을 사용한다.
- 기존 통합 테스트와 같은 로컬 DB에서 node tests/hub.cjs를 실행한다. 테스트 전용 서버 포트는 3435와 3436이다. 외부 AI 및 검색 캐시는 루프백에서 모의 응답한다.

## 토스페이먼츠 30일권

- 운영자는 [토스페이먼츠](https://app.tosspayments.com/signup) 가입 후 [개발자센터](https://developers.tosspayments.com/my/api-keys)에서 주문서형·결제창형 연동 키를 선택한다. 전자결제 신청 전에는 개발 연동 체험 상점에서 일반결제 API 개별 연동 키를 사용해 카드 결제를 테스트할 수 있다.
- prisma/payments.sql을 한 번 실행하고 Vercel에서 TOSS_MODE, TOSS_CLIENT_KEY, TOSS_SECRET_KEY를 설정한다. 키 값은 채팅이나 소스에 넣지 않는다. 시크릿은 민감한 환경변수로 저장한다. 미설정 시 신규 결제는 닫히며 기존 이용권은 계속 유효하다.
- test 모드는 test_ck_ 및 test_sk_ 조합 또는 test_gck_ 및 test_gsk_ 조합을 사용한다. 관리자만 결제창을 열 수 있다. 테스트 주문은 유료 검색 권한을 부여하지 않는다. 카드 결제만 표시하도록 위젯을 설정한다. 무통장입금 및 가상계좌는 지원하지 않는다.
- 웹훅은 https://biz-connect-two.vercel.app/api/payments/webhook 에 PAYMENT_STATUS_CHANGED 이벤트를 연결한다. 수신 데이터로 직접 상태를 바꾸지 않고 토스 주문 조회를 거친다. 결제 모드와 키를 변경하면 이전 모드 거래는 재조회되지 않는다.
- 승인 완료, 취소, 승인 보류, 결제 거절을 테스트 상점에서 확인한다. 실제 결제는 전자결제 계약 및 심사, 서비스의 판매자 표시와 취소·환불 조건 확인 후 live 모드와 결제위젯 키(live_gck_, live_gsk_) 또는 일반 결제창 키(live_ck_, live_sk_) 한 쌍으로 운영 환경에서 활성화한다. 배포 후에만 환경변수가 반영된다. NEXTAUTH_URL의 기본 도메인에서 결제한다.
- 판매 금액은 19,900원이며 1인 30일 단건이다. 승인 시점부터 720시간 유효하다. 이용 기간이 남아 있으면 새 주문을 받지 않는다. /billing 페이지는 본인의 최근 주문 100개를 표시한다. 관리자는 전체 최근 100개를 본다. 관리자 수동 권한은 별도다.
- 환불 실행은 토스 상점관리자에서 처리한다. 웹훅 또는 결제 상태 다시 확인으로 전체·부분 취소가 확인되면 해당 거래의 이용권을 중지한다. 부분 환불 처리는 운영자가 검토한다. 승인 결과가 불명확한 경우 추가 주문을 잠그고 재조회한다. 매일 인증된 상태 확인 작업에서는 최대 20개를 보조 점검한다.
- 로컬 격리 DB 테스트는 node tests/payments.cjs individual, node tests/payments.cjs test, node tests/payments.cjs live, node tests/payments.cjs off 순으로 실행한다. 네 가지 테스트 모두 SDK 결제창과 PG API를 가상 응답으로 대체한다.

## Master practice

After provisioning the public schema and verifying the intended owner is the first approved ADMIN with isMaster, generate SQL with `node prisma/practice.cjs` and apply once via Prisma db execute using the schema owner. Verify practice."Owner" contains only the intended admin. Keep practice private and apply future model changes there too. Review the explicit reset table list with schema changes. Never expose the practice schema through the public API.

Run `node tests/master.cjs` against a disposable local PostgreSQL with both schemas, a local LiveKit executable and Chrome. Role selection applies to the browser session. Reset clears only test data. Payments and AI are simulated. Calls use the configured media server with separate room names.
