# BizConnect Android

현재 운영 주소 https://biz-connect-two.vercel.app/ 를 여는 Trusted Web Activity 프로젝트입니다. 브라우저 세션을 사용합니다. 앱 ID는 com.bearplane.bizconnect 입니다. Play에 같은 서비스가 이미 등록돼 있다면 먼저 기존 앱 ID 및 업로드 키를 확인합니다.

## 내부 테스트 빌드

1. JDK 17 또는 21과 Android SDK 플랫폼 36, Build Tools 35.0.0을 사용합니다. Windows에서는 한글 경로 오류를 피하도록 android 폴더를 영문 경로로 복사합니다.
2. 업로드 키는 프로젝트 밖에 보관합니다. 키 별칭은 upload이며 BIZ_UPLOAD_FILE에 절대 경로를, BIZ_UPLOAD_PASSWORD에 키와 저장소의 공통 암호를 현재 프로세스에서만 지정합니다.
3. android 폴더에서 `gradlew.bat :app:bundleRelease :app:assembleRelease`를 실행합니다. 서명 설정이 없으면 배포에 사용할 수 없습니다. app/build/outputs 아래의 AAB와 APK 서명을 확인합니다. Play 재업로드 전에는 versionCode를 올립니다.
4. Google Play Console의 앱 서명 인증서 SHA-256 지문을 확인한 뒤 저장소 루트에서 `node android/assetlinks.mjs "지문"`을 실행하고 생성된 public/.well-known/assetlinks.json을 검토해 배포합니다. 직접 설치하는 정식 APK가 있다면 해당 서명 지문도 함께 전달합니다. 기존 파일은 덮어쓰지 않습니다. 디버그 키를 운영 사이트에 등록하지 않습니다.
5. 실제 설치본에서 주소 표시줄 숨김, 로그인과 복귀, 권한 거절 후 듣기 모드, 화상 통화, 앱 종료 및 잠금 화면 알림을 점검합니다. 웹 결제는 현재 테스트 전용입니다. Play 결제 정책과 데이터 보안 신고를 검토한 뒤 공개합니다.

[Chrome의 Android 연동 안내](https://developer.chrome.com/docs/android/trusted-web-activity/integration-guide)
