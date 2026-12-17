# SafeTag UX Audit

> 기준: `main` 브랜치, 2026-12-18 확인. 이번 문서는 단계 0(구조 파악) 결과만 기록한다. 코드·DB·스타일 수정 및 UI 결함 수정은 수행하지 않았다. 단계 1에서 화면별 전수 조사와 결함 ID를 추가한다.

## 0. 시스템 구조 요약

| 영역 | 확인 결과 |
|---|---|
| 저장소 / 기준 브랜치 | `fbwndnjs12345-tech/SafeTag_v2` / `main` (private, GitHub 연결에서 읽기·쓰기 권한 확인) |
| 프런트엔드 | React + TypeScript + Vite, 단일 SPA 엔트리 `artifacts/safetag/src/main.tsx` → `App.tsx` |
| 라우팅 | `wouter`의 선언형 `Switch/Route/Redirect`. 인증·관리자 권한별 wrapper route, legacy `/dashboard/*` redirect 존재 |
| 스타일링 | Tailwind CSS 3 + CSS variables + 일부 페이지의 대량 inline style / CSS module성 별도 CSS. `index.css`, Tailwind config에 토큰 일부 존재 |
| UI 컴포넌트 | Radix UI 기반 shadcn 계열 컴포넌트 다수(`components/ui`); 페이지별 자체 컴포넌트·스타일도 병존 |
| 서버 상태 | TanStack React Query. `QueryClient` 기본 retry 2회, exponential backoff, reconnect refetch |
| 로컬 상태 | React Context/hooks/useState/useEffect/useMemo. 인증·관리자 인증·권한·언어 Context 사용 |
| API / DB | 브라우저에서 Supabase JS client 직접 호출. PostgreSQL 테이블/RPC/Storage/Realtime, 별도 `artifacts/api-server` Fastify/Node API scaffold도 존재 |
| 인증 | Supabase Auth 세션 기반. 이메일 및 Apple/Google/Kakao/Naver 인증 흐름, 사용자·관리자 인증 provider 분리 |
| i18n | `lib/language.tsx`의 ko/en Context + localStorage. 한국어 문자열→영어 문자열 매핑 테이블 중심이며 전용 locale 파일 구조는 확인되지 않음 |
| 푸시 / 알림 | Supabase notifications 테이블 + Realtime 구독/주기적 refetch. Web Push Service Worker 및 push_subscriptions, Supabase Edge Function `web-push`; 이메일 알림 설정도 일부 존재 |
| 지도 / 위치 | Kakao Maps SDK 동적 로드(`VITE_KAKAO_MAPS_API_KEY`), 스캔 위치 위·경도 저장 및 주소 표시 로직. 키 값은 읽거나 출력하지 않음 |
| 습득자 QR | `/scan`, `/scan/:qrToken`, `/scan/:qrToken/chat`, `/scan/:qrToken/contact`; 공개 물품 조회 및 익명 대화 흐름 |
| B2B | `/organizations`, `/organizations/:organizationId[/ :section]`, 초대·조직 QR 스캔 route. 워크스페이스 화면 내부 섹션 전환 구조 |
| 관리자 | `/admin/*`; AdminAuth + AdminPermission 검사 wrapper 사용 |
| 네이티브 앱 | Android/iOS 관련 산출물·워크플로우 경로 존재. 본 SPA의 주요 UI는 React 웹앱이며 네이티브 패키징/별도 화면은 단계 1에서 추가 확인 |

### 핵심 엔트리 / 구조 파일
- `artifacts/safetag/src/main.tsx`: CSS 로드, React bootstrap, stale Service Worker 정리, optional push 등록.
- `artifacts/safetag/src/App.tsx`: Provider 조합, 라우팅, auth/admin guard, route-level lazy loading.
- `artifacts/safetag/src/lib/supabase.ts`: Supabase browser client 생성.
- `artifacts/safetag/src/lib/language.tsx`: ko/en 언어 상태와 문자열 매핑.
- `artifacts/safetag/src/hooks/use-auth.tsx`, `use-admin-auth.tsx`, `use-admin-permissions.tsx`: 인증·권한.
- `artifacts/safetag/src/hooks/use-notifications.ts`, `lib/notifications.ts`, `lib/web-push.ts`: 알림 조회·Realtime·Web Push.
- `artifacts/safetag/src/lib/items.ts`, `lib/messages.ts`, `lib/scans.ts`: 물품·채팅·스캔 데이터 접근.
- `artifacts/safetag/src/pages/dashboard-map.tsx`: Kakao Maps SDK 기반 위치 지도.

## 0. 화면 / 라우트 인벤토리

아래 표는 `App.tsx`에서 실제 등록된 경로를 기준으로 정리했다. 동적 경로는 패턴으로 표기한다. 동일 페이지 컴포넌트가 여러 경로에 재사용되는 경우 각각 표시했다. 404 fallback 및 내부 모달/탭은 별도 URL이 아니므로 라우트 표에 포함하지 않았다.

| 경로 | 대상 | 파일 | 주요 컴포넌트 / 비고 |
|---|---|---|---|
| `/`, `/landing` | 공개 | `pages/landing.tsx` | LandingPage |
| `/loading-preview` | 공개/내부 미리보기 | `pages/loading-preview.tsx` | LoadingPreviewPage |
| `/maintenance` | 전체 | `pages/maintenance.tsx` | MaintenancePage |
| `/login` | 소유자 | `pages/login.tsx` | LoginPage |
| `/auth/callback` | 소유자 | `pages/auth-callback.tsx` | AuthCallbackPage |
| `/email-signup` | 소유자 | `pages/email-signup.tsx` | EmailSignupPage |
| `/verify-email` | 소유자 | `pages/verify-email.tsx` | VerifyEmailPage |
| `/forgot-password` | 소유자 | `pages/forgot-password.tsx` | ForgotPasswordPage |
| `/update-password` | 소유자 | `pages/update-password.tsx` | UpdatePasswordPage |
| `/signup` | 소유자 | `pages/signup.tsx` | SignupRoute 인증 wrapper |
| `/password-verify` | 소유자 | `pages/password-verify.tsx` | PasswordVerifyRoute |
| `/password-settings` | 소유자 | `pages/password-settings.tsx` | PasswordSettingsRoute; 현재 설정 경로로 redirect |
| `/help`, `/contact` | 전체 | `App.tsx` | `/support` redirect |
| `/support` | 전체 | `pages/support.tsx` | SupportPage |
| `/support/chat` | 전체 | `pages/support-chat.tsx` | SupportChatPage |
| `/terms`, `/privacy` | 전체 | `pages/legal-document.tsx` | LegalDocumentPage |
| `/scan`, `/scan/:qrToken` | 습득자 | `pages/scan.tsx` | ScanPage, public item/QR lookup, 제보 시작 |
| `/scan/:qrToken/chat`, `/scan/:qrToken/contact` | 습득자 | `pages/scan-contact.tsx` | ScanContactPage, 익명 대화 |
| `/qr-order` | 공개/소유자 | `pages/qr-order.tsx` | QrOrderPage |
| `/organization-scan/:token` | 습득자/조직 | `pages/organization-scan.tsx` | OrganizationScanPage |
| `/organizations/invite`, `/organizations/invite/:token` | 조직 구성원 | `pages/organization-invite.tsx` | OrganizationInvitePage |
| `/organizations` | 조직 관리자/구성원 | `pages/organization-portal.tsx` | OrganizationPortalPage |
| `/organizations/:organizationId`, `/organizations/:organizationId/:section` | 조직 관리자/구성원 | `pages/organization-workspace.tsx` | OrganizationWorkspacePage; 내부 섹션: 대시보드/운영/공간·QR/구성원/설정·감사 |
| `/home`, `/dashboard` | 소유자 | `pages/dashboard-home.tsx` | DashboardHomePage; `/dashboard`는 보호 wrapper |
| `/map` | 소유자 | `pages/dashboard-map.tsx` | DashboardMapPage, Kakao Maps |
| `/items` | 소유자 | `pages/dashboard-items.tsx` | DashboardItemsPage, 편집·QR·스캔 상세는 내부 상태/쿼리 기반 |
| `/items/:id/qr` | 소유자 | `pages/dashboard-item-qr.tsx` | DashboardItemQrPage |
| `/items/:id/scans` | 소유자 | `pages/dashboard-item-scans.tsx` | DashboardItemScansPage |
| `/items/:id/scans/:scanId/edit` | 소유자 | `pages/dashboard-edit-scan.tsx` | DashboardEditScanPage |
| `/items/claim` | 소유자 | `pages/dashboard-claim-qr.tsx` | DashboardClaimQrPage |
| `/register` | 소유자 | `pages/dashboard-register.tsx` | DashboardRegisterPage |
| `/messages` | 소유자 | `pages/dashboard-messages.tsx` | DashboardMessagesPage |
| `/settings` | 소유자 | `pages/dashboard-settings.tsx` | DashboardSettingsPage |
| `/settings/profile` | 소유자 | `pages/dashboard-profile-edit.tsx` | DashboardProfileEditPage |
| `/activity` | 소유자 | `pages/dashboard-activity.tsx` | DashboardActivityPage |
| `/transfers` | 소유자 | `pages/dashboard-transfers.tsx` | DashboardTransfersPage |
| `/dashboard/items*`, `/dashboard/register`, `/dashboard/messages`, `/dashboard/settings`, `/dashboard/activity` | 소유자(레거시) | `App.tsx` | 신규 경로로 redirect |
| `/admin/login` | 플랫폼 관리자 | `pages/admin-login.tsx` | AdminLoginRoute |
| `/admin` | 플랫폼 관리자 | `pages/admin-dashboard.tsx` | AdminRoute + dashboard.view |
| `/admin/organizations` | 플랫폼 관리자 | `pages/admin-organizations.tsx` | AdminRoute + organizations.view |
| `/admin/notifications` | 플랫폼 관리자 | `pages/admin-notifications.tsx` | AdminRoute + settings.view |
| `/admin/maintenance` | 플랫폼 관리자 | `pages/admin-maintenance.tsx` | AdminRoute + maintenance.view |
| `/admin/orders` | 플랫폼 관리자 | `pages/admin-orders.tsx` | AdminRoute + orders.view |
| `/admin/reports` | 플랫폼 관리자 | `pages/admin-reports.tsx` | AdminRoute + reports.view |
| `/admin/audit-logs` | 플랫폼 관리자 | `pages/admin-audit-logs.tsx` | AdminRoute + audit.view |
| `/admin/users`, `/admin/users/:id` | 플랫폼 관리자 | `pages/admin-users.tsx` | AdminRoute + users.view |
| `/admin/items`, `/admin/items/:id` | 플랫폼 관리자 | `pages/admin-items.tsx` | AdminRoute + items.view |
| `/admin/qr-stickers`, `/admin/qr-stickers/:id` | 플랫폼 관리자 | `pages/admin-qr-stickers.tsx`, `pages/admin-qr-sticker-detail.tsx` | AdminRoute + qr.view |
| `/admin/scans`, `/admin/scans/:id` | 플랫폼 관리자 | `pages/admin-scans.tsx` | AdminRoute + scans.view |
| `/admin/messages`, `/admin/messages/:id` | 플랫폼 관리자 | `pages/admin-messages.tsx` | AdminRoute + messages.view |
| `/admin/support` | 플랫폼 관리자 | `pages/admin-support.tsx` | AdminRoute + messages.manage |
| `/admin/settings` | 플랫폼 관리자 | `pages/admin-settings.tsx` | AdminRoute + settings.view |
| `/admin/admins` | 플랫폼 관리자 | `pages/admin-admins.tsx` | AdminRoute + admins.view |

## 0. 단계 1 조사 시 추가 확인할 경계
- 실제 배포 환경의 Supabase schema/RLS/RPC와 현재 브랜치 migration이 일치하는지: **미확인**. 단계 1에서는 코드·migration을 정적으로 추적하고 운영 DB 데이터 변경은 하지 않는다.
- `artifacts/api-server`가 현재 사용자 요청 경로에서 실제 호출되는지: **미확인**.
- 네이티브 Android/iOS 앱의 화면 진입 구조와 웹앱과의 기능 차이: **미확인**.
- 전체 동적 URL 외에 조직 워크스페이스의 내부 탭/모달 및 소유자 물품 편집의 query-state를 단계 1에서 세부 목록화한다.
- 카카오 지도 SDK 키, Supabase URL/anon key 등 환경변수 값은 보안 규칙에 따라 읽거나 기록하지 않았다.

## 0. 단계 상태
- 완료: 저장소·브랜치 확인, 앱 엔트리·프레임워크·라우팅·스타일링·상태관리·데이터 접근·i18n·알림·지도 구현의 구조 파악, App.tsx 등록 route 인벤토리 작성.
- 미수행(의도적): 결함 전수 조사, 코드 수정, DB 변경, 테스트·빌드, 스크린샷.
- 다음 단계: 사용자가 **“다음 단계 진행”**이라고 승인하면 단계 1(전수 조사)을 시작한다.
