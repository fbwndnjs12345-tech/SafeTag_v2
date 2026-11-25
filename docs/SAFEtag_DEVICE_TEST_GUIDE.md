# SafeTag 실제 기기 테스트 가이드

대상 브랜치: `feat/owner-mobile-app` (PR #26)
현재 상태: **개발용 기기 테스트 가능 여부를 확인하는 단계이며, 스토어 출시 승인 상태가 아닙니다.**

## 1. 먼저 준비할 것

- Android: Android Studio 최신 안정판, Android SDK 35, JDK 21, USB 케이블, Android 실기기
- iOS: macOS, Xcode, iPhone, Apple Developer 배포 서명(스토어 배포 시)
- 저장소 접근 권한 및 Git
- 테스트 전용 Supabase 프로젝트(운영 사용자 데이터로 가입/삭제/업로드 테스트 금지)
- 테스트용 OAuth 계정(Google/Kakao/Naver를 제공할 경우)
- 앱 설정에 사용할 Supabase URL과 anon/public key

앱 바이너리에 service-role key, VAPID private key, FCM service-account private key, APNs private key를 절대 넣지 마세요.

## 2. Android 개발 빌드

저장소 루트에서:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm --filter @workspace/safetag typecheck
pnpm --filter @workspace/safetag build
```

앱 환경변수를 `artifacts/safetag/.env.local`에 설정합니다.

```dotenv
VITE_SUPABASE_URL=https://YOUR-STAGING-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_STAGING_ANON_KEY
```

그 다음:

```bash
cd artifacts/safetag
pnpm exec cap sync android
pnpm exec cap open android
```

Android Studio에서 Gradle Sync가 끝나면 USB 디버깅을 켠 Android 기기를 연결하고 Run을 누릅니다.

명령줄로 디버그 APK를 만들려면:

```bash
cd artifacts/safetag/android
./gradlew assembleDebug
```

Windows PowerShell에서는 `./gradlew` 대신 `gradlew.bat assembleDebug`를 사용합니다.
APK 경로: `artifacts/safetag/android/app/build/outputs/apk/debug/app-debug.apk`

### GitHub Actions에서 APK 받기

PR 브랜치에 변경을 올리면 **SafeTag native build checks** 워크플로가 실행됩니다. Android 작업이 성공하면:

1. GitHub 저장소의 **Actions** 탭을 엽니다.
2. 가장 최신 **SafeTag native build checks** 실행을 선택합니다.
3. Android 작업이 성공했는지 확인합니다.
4. 실행 페이지 아래 **Artifacts**에서 `safetag-android-debug-apk`를 내려받습니다.
5. ZIP을 풀고 `app-debug.apk`를 Android 기기에 설치합니다.

이 파일은 개발/테스트용 debug APK이며 Play 스토어 제출용 서명 AAB가 아닙니다. 설치 시 Android에서 출처를 알 수 없는 앱 설치를 허용해야 할 수 있습니다. 테스트 후 이 권한은 다시 끄세요.

## 3. iOS 개발 빌드

iOS 빌드는 macOS와 Xcode가 필요합니다.

```bash
cd artifacts/safetag
pnpm exec cap sync ios
pnpm exec cap open ios
```

Xcode에서 App target의 Signing & Capabilities에 본인 팀과 고유한 Bundle Identifier를 지정하고, iPhone을 선택해 실행합니다. 시뮬레이터 빌드는 실기기 카메라·푸시·OAuth 백그라운드 동작을 검증하지 않습니다.

## 4. 필수 기능 테스트 순서

각 테스트는 별도의 테스트 계정 A(소유자)와 브라우저/기기 B(습득자)를 사용합니다. 결과를 기록하고 실패하면 화면, 시간, 앱 버전, 재현 절차를 함께 남깁니다.

| ID | 테스트 | 통과 기준 |
|---|---|---|
| AUTH-01 | 신규 이메일 가입 및 인증 | 중복 계정 없이 가입·인증·온보딩 완료 |
| AUTH-02 | 이메일 로그인/로그아웃 | 세션 생성 및 종료 정상 |
| AUTH-03 | 앱 강제 종료 후 재실행 | 유효 세션 복구, 만료 세션은 로그인 유도 |
| AUTH-04 | Google/Kakao/Naver 로그인 | 브라우저 왕복 후 앱으로 복귀하고 올바른 계정 표시 |
| AUTH-05 | 비밀번호 재설정 | 메일 링크에서 앱/웹 복귀 후 새 비밀번호 로그인 가능 |
| ITEM-01 | 물건 등록/수정/삭제 | A 계정에만 정확히 반영 |
| ITEM-02 | 사진 업로드 | 허용 형식·용량 검증, 실패 시 기존 데이터 유지 |
| QR-01 | 물건 QR 열기 | 올바른 물건의 정식 HTTPS 공개 스캔 페이지 표시 |
| QR-02 | 잘못된/폐기된 QR | 개인정보나 소유자 정보 노출 없이 거부 |
| FIND-01 | B에서 비로그인 QR 스캔 | 앱 설치·가입 없이 습득자 화면 사용 가능 |
| MSG-01 | B에서 소유자에게 메시지 | A의 올바른 물건 대화에 한 번만 도착 |
| MSG-02 | A가 답장 | B가 동일 대화에서 답변 확인 |
| MSG-03 | 타인 대화 ID 변경 시도 | 다른 계정/대화 데이터 접근 거부 |
| NOTI-01 | 알림 목록/읽음 처리 | 알림 생성, 읽음 상태, 재접속 상태 일치 |
| NOTI-02 | 웹 브라우저 푸시 | 권한 허용 후 브라우저 푸시 수신 |
| LIFE-01 | 오프라인/네트워크 복구 | 오류 표시, 재연결 후 데이터 중복 없이 복구 |
| PERM-01 | 카메라/사진/위치 권한 거부 | 핵심 사용 흐름이 멈추지 않고 대체 경로 제공 |
| NAV-01 | Android 뒤로가기 | 이전 화면/대시보드/앱 종료가 문맥에 맞게 동작 |
| SEC-01 | 계정 A가 계정 B의 물건·메시지 조회 | 모든 직접 ID 접근이 거부됨 |
| DEL-01 | 테스트 계정 삭제 | 인증 계정 및 소유 데이터/파일 삭제 정책이 정확히 적용 |

## 5. QR 핵심 시나리오

1. 기기 A에서 테스트 계정으로 로그인합니다.
2. 물건을 하나 등록하고 QR 화면에서 QR 코드와 공개 링크를 확인합니다.
3. QR을 기기 B로 스캔합니다. B는 SafeTag 앱을 설치하거나 로그인하지 않습니다.
4. 물건 정보가 공개 정책에 맞게 표시되는지 확인합니다. 소유자의 이메일·전화번호·내부 ID가 노출되면 즉시 실패 처리합니다.
5. B에서 메시지를 보내고 A 앱의 메시지함/알림에 도착하는지 확인합니다.
6. A가 답장하고 B에서 같은 대화가 이어지는지 확인합니다.
7. QR 토큰을 변조하거나 다른 물건 ID로 바꿔 접근이 차단되는지 확인합니다.

## 6. 알림 테스트의 현재 제한

현재 확인된 것은 **웹 푸시** 경로입니다. Capacitor 네이티브 앱은 WebView에서 브라우저 Service Worker 등록을 건너뛰며, FCM/APNs 네이티브 토큰 등록·전달은 아직 구현되어 있지 않습니다.

따라서 다음 항목은 현재 빌드에서 통과 처리하면 안 됩니다.

- Android 앱이 종료된 상태에서 FCM 푸시 수신
- iOS 앱이 백그라운드/종료된 상태에서 APNs 푸시 수신
- 네이티브 토큰 갱신/로그아웃 시 토큰 해제
- 네이티브 알림 탭 시 해당 물건/메시지 화면으로 딥링크

이를 구현하려면 Firebase Android/iOS 앱 설정, FCM 서버 인증, APNs 키 및 Apple Push capability, 토큰 저장소/RLS, 서버 발송 및 재시도 로직이 필요합니다. 비밀키는 서버 Secret/Vault에만 저장합니다.

웹 푸시만 확인하려면 지원 브라우저에서 SafeTag 웹사이트를 열고 알림 권한을 허용한 뒤, 테스트 계정 A의 물건을 B가 스캔/메시지 전송하여 브라우저 알림을 확인합니다. 브라우저별 권한·서비스워커·절전 정책 차이도 기록합니다.

## 7. 출시 전 필수 운영 설정

- Supabase Auth Redirect URLs에 `safetag://auth/callback` 등록
- OAuth 공급자별 실제 callback URL/허용 도메인 확인
- 운영 Vercel 환경변수와 도메인 확인
- Android 서명 keystore 및 Play App Signing 설정
- iOS Bundle ID, Distribution certificate, provisioning profile, APNs 설정
- 앱 아이콘, 스플래시, 앱 이름, 버전/빌드 번호 확정
- 개인정보처리방침, 이용약관, 위치정보 고지, 데이터 보존/삭제 정책 검토
- 계정 삭제와 고객지원 연락 경로 검증
- 스토어 스크린샷, 설명, 연령 등급, 데이터 보안/개인정보 설문 작성
- staging E2E 및 권한 부정 테스트 결과 보관
- 오류 모니터링, 푸시 실패 재시도/알림, 백업 및 롤백 절차 확인

## 8. 테스트 결과 기록 템플릿

각 항목마다 아래 형식으로 기록합니다.

```text
Test ID:
Device / OS:
App version / commit:
Environment: staging / production
Steps:
Expected:
Actual:
Result: PASS / FAIL / BLOCKED
Evidence: screenshot / screen recording / log
```

**출시 판정 원칙:** Android/iOS 빌드 성공만으로 기능 테스트 통과나 스토어 출시 준비 완료를 선언하지 않습니다. 실기기 테스트, 네이티브 푸시, 인증 Redirect, 서명, 개인정보/스토어 심사 항목을 모두 확인한 뒤 출시합니다.
