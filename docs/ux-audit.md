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


---

## 1. 전수 조사 — 2026-12-18

> 조사 방식: GitHub `main`의 페이지 컴포넌트 60개 파일을 대상으로 정적 스캔을 수행하고, 소유자 핵심 화면·습득자 화면·조직 워크스페이스·관리자 신고/스캔 화면 및 관련 hook/lib/RPC/migration을 상세 추적했다. 확인한 migration 파일은 105개다. 화면 렌더링, 실제 기기 동작, 운영 DB 상태, Lighthouse 수치는 이 저장소 읽기만으로 검증할 수 없어 미확인으로 남긴다. **이번 단계에서는 코드·DB·스타일을 수정하지 않았다.**

### 1-A. 결함 목록

| ID | 화면 | 심각도 | 증상 | 원인 파일:줄 | 수정 방안 |
|---|---|---|---|---|---|
| UX-001 | 소유자 등록 / 전체 | High | 기존 사용자별 `users.item_limit` 값이 5 등으로 남을 수 있어 무료 한도가 계정마다 다르다. 새 컬럼 기본값 3만으로 기존 행 값은 3으로 바뀌지 않는다. | `supabase/migrations/20261210010000_restore_free_direct_registration_quota.sql:6-9,36-48`; `supabase/migrations/20260818030000_user_item_limits.sql:1-3` | 기존 사용자별 한도와 상품 예외를 데이터 파괴 없이 정합화하는 additive migration/제안 검토. 실제 운영 행 값은 미확인. |
| UX-002 | 소유자 등록 / 관리자 | High | 단일 무료 한도 상수가 아니다. DB는 `item_limit`를 1~1000으로 허용하고 관리자 RPC로 사용자별 변경이 가능하다. 서버 트리거는 해당 사용자 값을 기준으로 검사한다. 클라이언트 quota fallback은 5다. | `supabase/migrations/20260818030000_user_item_limits.sql:1-3,22-35,60-68`; `supabase/migrations/20261210010000_restore_free_direct_registration_quota.sql:36-48`; `artifacts/safetag/src/lib/items.ts:18`; `artifacts/safetag/src/lib/stickers.ts:36-38` | 무료 직접 등록은 3으로 고정하고 실물 스티커 예외만 분리. 관리자 한도 변경과 기존 행 처리 정책을 함께 설계. |
| UX-003 | 소유자 QR 관리 | High | QR 화면에서 가장 강조된 동작은 무료 PNG 이미지 저장이며, 인쇄용 PDF도 보조 안내 없이 동일 화면에서 제공된다. 스티커 구매 CTA가 QR 화면의 주 동작이 아니다. | `artifacts/safetag/src/pages/dashboard-item-qr.tsx:18-20,33-48` | 방수 스티커 주문을 primary CTA로 전환하고 PNG/PDF는 보조 액션으로 내린다. |
| UX-004 | 소유자 홈 / 업셀 | Med | `/qr-order`와 구매 안내 경로는 존재하나 홈·QR 관리의 상시 스토어 진입점은 확인되지 않았다. 구매 화면은 `VITE_SMARTSTORE_PRODUCT_URL` 환경값이 있어야 외부 상품 링크를 제공한다. 실제 배포 환경 값과 주문 전환은 미확인. | `artifacts/safetag/src/pages/qr-order.tsx:3-29`; `artifacts/safetag/src/pages/dashboard-register.tsx:139-147`; `artifacts/safetag/src/pages/dashboard-home.tsx:101-149` | 홈·QR 화면에 스티커 주문 진입점을 배치하고, 외부 상품 URL 미설정 상태를 명시적으로 처리한다. |
| UX-005 | 소유자 물품 상태 | High | 개인 물품 상태 타입은 `active/lost/recovered` 중심이다. 습득 제보를 받았을 때 `found` 또는 `return_pending` 상태로 자동 전이되는 개인용 상태 머신이 없다. | `artifacts/safetag/src/pages/dashboard-edit-item.tsx:17`; `artifacts/safetag/src/lib/items.ts:8,24,31`; `artifacts/safetag/src/pages/scan.tsx:147-148` | 개인 물품 상태 머신과 메시지/홈/목록/QR 표시를 하나의 전이 규칙으로 설계. |
| UX-006 | 소유자 홈 / 목록 / 습득자 웹 | Med | 정상 상태 물품을 초록색 `보호 중` 배지로 반복 강조하고 홈 카피도 “안전하게 지키고 있어요”로 단정한다. 실제 추적·회수 보장을 의미하지 않도록 상태 신호를 절제해야 한다. | `artifacts/safetag/src/pages/dashboard-home.tsx:68,120-123`; `artifacts/safetag/src/pages/dashboard-items.tsx:28,142`; `artifacts/safetag/src/pages/scan.tsx:283` | 정상 상태는 중립 표시로 낮추고 예외 상태(분실/발견/반환 협의)에만 색을 사용. 홈 카피는 “찾아드릴 준비가 됐어요” 계열로 변경. |
| UX-007 | 소유자 홈 | High | “잃어버렸어요” 상시 원탭 액션이 없다. 분실 관련 카드는 이미 분실 상태인 물품이 있을 때만 노출된다. | `artifacts/safetag/src/pages/dashboard-home.tsx:134-142` | 홈 상단에 분실 모드 진입 액션을 상시 배치. |
| UX-008 | 소유자 홈 / 내 물건 | Med | 홈의 “내 소지품” 목록과 `/items`의 “내 물건” 목록이 동일 물품 데이터를 다시 나열한다. 홈은 최근 활동 요약보다 전체 목록 역할이 커져 정보 구조가 중복된다. | `artifacts/safetag/src/pages/dashboard-home.tsx:145-179`; `artifacts/safetag/src/pages/dashboard-items.tsx:93-110` | 홈은 최근 활동·예외 상태·미확인 메시지 중심, 전체 물품 관리는 `/items`로 역할 분리. |
| UX-009 | 소유자 메시지 / 채팅 | High | 소유자 퀵답장에 “사례하고 싶은데 편하신 방법 알려주세요”가 있어 전화번호·계좌 등 외부 연락 수단으로 이동하도록 유도할 수 있다. | `artifacts/safetag/src/pages/dashboard-messages.tsx:31,304-306` | 해당 문구를 제거하고 안내데스크/경비실/무인 보관함 등 안전한 인계 방식 선택으로 대체. |
| UX-010 | 물품 등록 / 수정 | High | 지갑·가방 카테고리 추천 메모가 “신분증·카드가 들어있어 꼭 찾아야 합니다”로 귀중품 보유를 습득자에게 노출한다. 등록과 수정 화면 모두 같은 문구를 사용한다. | `artifacts/safetag/src/pages/dashboard-register.tsx:27,130`; `artifacts/safetag/src/pages/dashboard-edit-item.tsx:26,140` | 귀중품 존재를 드러내지 않는 중립적인 반환 요청 문구로 교체. |
| UX-011 | 소유자 메시지 목록 | Low | 마지막 메시지 미리보기와 미확인 개수는 이미 구현되어 있다. 기존 체크리스트의 “미리보기/미확인 뱃지 없음”은 현재 코드 기준 재현되지 않는다. | `artifacts/safetag/src/pages/dashboard-messages.tsx:64-82` | 결함으로 등록하지 않음. 실제 계정 데이터에서 동작만 QA 단계에서 확인. |
| UX-012 | 소유자 채팅 | Med | 신고·차단 기능은 있으나 헤더의 더보기 메뉴 안에 있어 상시 노출되지 않는다. 반환 완료는 확인 모달이 있지만 상대방 확인을 포함한 2자 반환 확인 흐름은 아니다. | `artifacts/safetag/src/pages/dashboard-messages.tsx:289-291,314-340`; 반환 처리 `272-277` | 신고·차단을 헤더에 명확히 노출하고 반환 확인을 소유자 확인→필요 시 상대 확인 단계로 확장. |
| UX-013 | 하단 내비게이션 | Med | 내비게이션은 아이콘만 시각적으로 표시하고 라벨은 aria-label/title에만 존재한다. 메시지 안 읽음 뱃지는 이미 구현되어 있어 기존 체크리스트의 미구현 주장은 현재 코드와 다르다. | `artifacts/safetag/src/components/layout/mobile-nav.tsx:17-33` | 아이콘 아래 짧은 라벨을 표시하고 현재 탭·미확인 상태를 함께 전달. |
| UX-014 | 날짜 / 시간 표시 | Med | 상대시간, 날짜, 시각이 여러 컴포넌트에서 각자 포맷된다. 24시간제·12시간제·날짜 단독 표기가 혼재할 여지가 있다. | `artifacts/safetag/src/lib/format-utils.ts:1-13`; `artifacts/safetag/src/pages/dashboard-item-scans.tsx:19`; `artifacts/safetag/src/pages/dashboard-messages.tsx:38-43,84`; `artifacts/safetag/src/pages/scan-contact.tsx:30-36`; `artifacts/safetag/src/pages/admin-scans.tsx:73` | `formatDate/formatDateTime/formatRelative` 단일 유틸로 통합하고 한국어 12시간제 규칙 적용. |
| UX-015 | 카테고리 | Med | 의류·자전거·반려동물은 이미 카테고리에 포함되어 있다. 우산과 학생증/신분증은 별도 카테고리로 확인되지 않는다. | `artifacts/safetag/src/constants/index.ts:1-15`; `artifacts/safetag/src/pages/dashboard-register.tsx:19,24-29` | 누락 카테고리 추가 여부와 열쇠/차키, 스포츠 용품의 분류 기준을 용어집으로 확정. |
| UX-016 | QR 관리 | Med | QR 자체와 공유/복사 동작은 있지만 짧은 URL 또는 사람이 입력할 수 있는 코드가 화면에 노출되지 않는다. 반복 스캔·스팸 가능성에 대한 습득자 안내도 없다. | `artifacts/safetag/src/pages/dashboard-item-qr.tsx:19-20,33-48` | 짧은 코드/URL을 복사 가능한 텍스트로 표시하고 비정상 반복 스캔에 대한 안내 추가. |
| UX-017 | 습득자 QR 첫 화면 | High | QR 첫 화면에서 물품 정보를 보여준 뒤 별도 `/chat` 화면으로 이동해야 제보/메시지를 보낼 수 있다. 요청된 “한 화면 제보 완료” 흐름과 다르며 첫 CTA는 “주인에게 발견 알리고 메시지 보내기”다. | `artifacts/safetag/src/pages/scan.tsx:258-357`; `artifacts/safetag/src/pages/scan-contact.tsx:282-360` | 한 화면 원탭 제보→선택 입력→전송→완료 구조로 재설계. |
| UX-018 | 습득자 QR 첫 화면 | High | “제가 갖고 있어요/안내데스크에 맡겼어요/경찰서에 맡길게요” 원탭 제보가 첫 화면에 없다. 현재 상황 선택은 채팅 화면의 빠른 메시지로 이동한 뒤 제공된다. | `artifacts/safetag/src/pages/scan.tsx:339-357`; `artifacts/safetag/src/pages/scan-contact.tsx:21-26,344-358` | 원탭 상황 칩을 첫 화면으로 이동하고 위치 공유는 별도 선택으로 유지. |
| UX-019 | 습득자 QR | Med | QR token 누락 시 오류 안내만 있고 습득자가 직접 코드를 입력하는 수동 입력 UI가 없다. 스캔 실패 시 복구 경로가 제한된다. | `artifacts/safetag/src/pages/scan.tsx:186-193` | 수동 코드 입력과 입력 오류/만료/비활성 상태별 복구 경로 추가. |
| UX-020 | 습득자 QR 다국어 | Med | `scan.tsx`와 `scan-contact.tsx`는 한국어 문자열을 직접 사용하고 언어 Context 전환을 연결하지 않는다. 영어 브라우저 자동 전환이 확인되지 않는다. | `artifacts/safetag/src/pages/scan.tsx:30-48,186-357`; `artifacts/safetag/src/pages/scan-contact.tsx:21-36,284-360` | 브라우저 언어 기반 ko/en 초기 선택 및 i18n 키 적용. |
| UX-021 | 습득자 답장 알림 | High | 습득자가 “화면을 열어두기/알림톡 1회” 중 답장 수신 방식을 선택하는 UI가 없다. 확인된 알림 구현은 소유자 Web Push 중심이며 finder one-time SMS/알림톡은 확인되지 않았다. | `artifacts/safetag/src/pages/scan-contact.tsx:284-360`; `artifacts/safetag/src/components/push-notification-settings.tsx`; `artifacts/safetag/src/lib/web-push.ts` | 답장 수신 선택 UI를 추가하고 발송 연동은 공급자/동의 검토 후 별도 구현. |
| UX-022 | 스캔 위치 | Med | 역지오코딩 실패 시 “주소를 확인하는 중...” 또는 “위치 정보를 확인하는 중...” 상태가 유지될 수 있고 좌표 기반 대체 라벨·재시도 액션이 없다. | `artifacts/safetag/src/pages/dashboard-item-scans.tsx:97-107,221-232,336,375-378` | 역지오코딩 실패/타임아웃 상태를 분리하고 좌표 대체 표기 및 재시도 제공. |
| UX-023 | 스캔 위치 | Low | 지도 상단 안내 툴팁은 `pointer-events-none` 오버레이로 지도 상단 영역을 차지한다. 현재 코드는 핀 개수를 `locatedScans.length`, 전체 스캔 수를 별도로 표시하므로 “위치 3회/핀 2개” 불일치는 코드만으로 재현되지 않았다. | `artifacts/safetag/src/pages/dashboard-item-scans.tsx:90-95,327-330,320-322` | 안내 문구를 지도 밖으로 옮긴다. 핀/횟수 불일치는 운영 데이터와 실제 화면에서 재검증. |
| UX-024 | 설정 / 개인정보 | High | 사용자 설정에서 푸시 알림 설정은 확인되지만 위치 기록 보관 기간·삭제 요청/자동 삭제를 관리하는 UI는 확인되지 않았다. | `artifacts/safetag/src/pages/dashboard-settings.tsx:193-195`; 위치 데이터 접근 `artifacts/safetag/src/lib/scans.ts:16-40` | 보관 기간·삭제 정책 UI 및 서버 측 보존/삭제 기능 존재 여부를 추가 확인. 정책 문구는 법률 검토 전 초안으로만 작성. |
| UX-025 | B2B 대시보드 | Med | 반환 이력이 없을 때 평균 반환 시간이 “0시간”으로 표시된다. 보관기한 임박 KPI와 반환율 KPI도 현재 카드에 없다. | `artifacts/safetag/src/pages/organization-workspace.tsx:213-216,622-628` | 데이터 없음은 “—”로 표시하고 보관기한 임박·반환율을 별도 KPI로 추가. |
| UX-026 | B2B 운영 보드 | Med | 보관기한은 조직 설정에서 계산하고 만료 후 “보관 기한 만료”만 표시한다. 만료 전 D-day/임박 경고는 없다. 표에는 별도 보관 상세 위치와 보관기한 D-day 컬럼이 없다. | `artifacts/safetag/src/pages/organization-workspace.tsx:242,643-646,703` | 보관 위치·기한·D-day를 목록에 표시하고 임박 상태를 업무 큐와 KPI에 연결. |
| UX-027 | B2B 공간 / QR | Med | 공간 유형을 한글 라벨과 함께 raw 값으로 중복 표시하므로 `floor` 등 영문 enum이 노출된다. | `artifacts/safetag/src/pages/organization-workspace.tsx:563,572-575` | raw enum 출력을 제거하고 i18n 라벨만 노출. |
| UX-028 | B2B QR 발급 | High | QR 수량 일괄 생성은 1~50개까지 가능하지만 CSV 업로드/검증/미리보기는 없다. 인쇄는 QR 1개 단위 새 창이며 A4 다중 라벨 시트 생성은 없다. QR 썸네일은 사전 생성이 아니라 “미리보기”를 눌러야 로드된다. | `artifacts/safetag/src/pages/organization-workspace.tsx:377-405,661,729-730` | CSV 일괄 생성, 검증 결과, 실제 썸네일, A4 라벨 시트 출력 추가. |
| UX-029 | B2B QR 비활성화 | High | QR 카드의 비활성화/활성화가 확인 단계 없이 바로 DB update를 실행한다. | `artifacts/safetag/src/pages/organization-workspace.tsx:661,729-730` | 비활성화 영향과 습득자 화면을 설명하는 확인 모달 추가. |
| UX-030 | B2B 구성원 | Med | 초대 목록 조회 시 수락된 초대도 포함하고 UI에서 “수락됨”으로 계속 노출한다. | `artifacts/safetag/src/pages/organization-workspace.tsx:166,673` | 수락 완료 초대는 기본 목록에서 접고 이력으로 이동. |
| UX-031 | B2B 조직 설정 | Med | 조직 브랜딩 미리보기는 고정된 문구/버튼을 보여주며 습득자 문구를 편집할 수 없다. 실제 모바일 화면 비율을 반영한 미리보기로 확인되지 않는다. | `artifacts/safetag/src/pages/organization-workspace.tsx:678` | 습득자 화면 문구 편집과 모바일 프레임 미리보기 제공. |
| UX-032 | B2B 관리자 링크 | Med | 조직 멤버십의 `owner` 역할만으로 관리자 콘솔 링크가 노출된다. 이는 플랫폼 관리자 권한과 다른 개념이다. `/admin` 자체는 AdminAuth/permission route guard로 보호되지만 조직 소유자에게 잘못된 링크가 보인다. | `artifacts/safetag/src/pages/organization-workspace.tsx:197,611`; `artifacts/safetag/src/App.tsx:144-146,150-153` | 플랫폼 관리자 권한을 확인한 사용자에게만 링크를 렌더링. 서버 RPC 권한 검증은 유지. |
| UX-033 | B2B 플랜 / 한도 | High | 워크스페이스 화면에서 조직 플랜, QR 발급 한도, 사용량 및 결제/업그레이드 화면이 확인되지 않았다. QR 배치 발급은 요청 수량 제한만 존재한다. | `artifacts/safetag/src/pages/organization-workspace.tsx:377-389,619-678`; `artifacts/safetag/src/pages/organization-portal.tsx:102-213` | 조직 플랜·한도·사용량 화면을 추가하고 결제 연동은 별도 TODO로 둔다. |
| UX-034 | 디자인 시스템 | High | CSS 변수는 색상·기본 radius 일부를 정의하지만 간격/타이포/그림자/모션/z-index의 단일 토큰 체계가 없다. 페이지별 하드코딩 색상과 Inline CSS가 병존한다. | `artifacts/safetag/src/index.css:9-23,34-46`; `artifacts/safetag/tailwind.config.ts:20-72`; 예: `pages/dashboard-home.tsx:21-28`, `pages/organization-workspace.tsx:46-47` | 색·타이포·4px 간격·radius·shadow·motion·z-index 토큰을 한 곳으로 모으고 공통 컴포넌트 변형을 정리. |
| UX-035 | 접근성 / 하단 내비 | Med | 내비게이션 라벨이 시각적으로 숨겨져 있고 일부 아이콘 버튼/채팅 헤더 컨트롤은 44px 미만이다. aria-label은 일부 존재하지만 WCAG 2.2 AA 대비/키보드/스크린리더 순서 전체 검증은 미수행. | `artifacts/safetag/src/components/layout/mobile-nav.tsx:29-33`; `artifacts/safetag/src/pages/dashboard-messages.tsx:282,291`; `artifacts/safetag/src/pages/scan-contact.tsx:286-289` | 보이는 라벨과 최소 44×44px 터치 타깃을 적용하고 자동 접근성 검사 및 스크린리더 수동 점검. |
| UX-036 | 공통 폼 / 관리자 | Med | B2B와 관리자 화면에서 네이티브 `select`를 여러 곳 사용한다. 공통 Select/Combobox 패턴과 키보드·모바일 동작이 일관되지 않다. | `artifacts/safetag/src/pages/organization-workspace.tsx:708-709,670`; `artifacts/safetag/src/pages/admin-scans.tsx:40-41`; `artifacts/safetag/src/pages/admin-reports.tsx:8-9` | 공통 Select/상태 칩+액션 메뉴로 교체하고 긴 목록은 검색형 선택으로 제공. |
| UX-037 | 습득자 웹 성능 | Med | QR 페이지는 SPA/React 라우트이며 실제 느린 3G에서 3초 내 첫 의미 있는 화면인지 측정한 자료가 없다. QR 첫 화면 이미지가 eager 로드되고 초기 JS/폰트 비용도 실측되지 않았다. | `artifacts/safetag/src/App.tsx:150-156`; `artifacts/safetag/src/pages/scan.tsx:264-274`; `artifacts/safetag/src/index.css:2` | Lighthouse 모바일 및 저사양/느린 3G 실측 후 이미지·폰트·번들 예산을 확정. |
| UX-038 | 메시지 남용 / 개인정보 | Med | DB에는 finder 메시지 rate limit, 차단, 신고, 위치 업데이트 cooldown이 존재한다. 그러나 검토한 메시지 RPC에는 전화번호/계좌 패턴 차단·경고 로직이 확인되지 않았고, finder QR 첫 화면의 CAPTCHA 트리거도 확인되지 않았다. 전 migration 전수 정규식 검색과 실제 RPC 동작 검증이 필요하다. | `supabase/migrations/20261208120000_harden_safetag_messaging_moderation.sql:363-413`; `supabase/migrations/20261208140000_blocked_conversation_location_guard.sql:4-52`; `artifacts/safetag/src/pages/scan.tsx:339-357` | 전화/계좌 패턴 경고, CAPTCHA 조건, QR 반복 스캔 rate limit을 서버 경계에서 확인·보강. 기존 신고/차단/메시지 rate limit은 유지. |
| UX-039 | 학교 워크스페이스 | Med | 학교 전용 설정에서 학생-성인 직접 채팅 차단, 행정실 중개 모드, 위치 공유 제한을 선택하는 UI가 확인되지 않았다. 현재 조직 QR은 습득물 접수/반환 요청 폼을 사용하며 익명 채팅 경로는 별도 구현되어 있지 않다. | `artifacts/safetag/src/pages/organization-workspace.tsx:131-138,678`; `artifacts/safetag/src/pages/organization-scan.tsx:9-19` | 학교 전용 중개형 정책 옵션과 기본값을 명시. 미성년자 동의·고지 문구는 법률 검토 문서에서만 초안 관리. |

### 1-B. 기존 체크리스트 재검증 결과

| 항목 | 코드 확인 결과 |
|---|---|
| 무료 등록 한도 | DB 기본값은 3으로 복원됐지만 사용자별 기존 값과 1~1000 관리자 변경 경로가 남아 있어 3으로 통일되지 않음. 클라이언트 fallback 5도 남아 있음. |
| QR 구매 경로 | `/qr-order` 및 한도 도달 모달의 구매 안내는 존재. 상시 진입점과 실제 배포 상품 URL은 미확인. |
| 물품 삭제 확인 | 수정 화면에서 `window.confirm` 확인 후 삭제. 삭제 영역이 페이지 하단에 있으나 고정 내비와 실제 작은 화면에서 겹치는지는 기기 QA 필요. |
| 메시지 목록 미리보기/미확인 | 이미 구현되어 있음. |
| 메시지 신고/차단 | 이미 구현되어 있으나 대화 메뉴 안에 숨겨져 있음. |
| 반환 완료 확인 | 확인 모달은 이미 존재. 상대방 확인을 포함한 2자 검증은 없음. |
| 하단 내비 미확인 뱃지 | 메시지 미확인 뱃지는 이미 구현. 시각적 텍스트 라벨은 없음. |
| B2B 역할 | `owner/admin/manager/staff/member/viewer` 6종이 코드에 존재. 역할이 2종뿐이라는 기존 가정은 현재 코드와 다름. |
| B2B 보관기한 | 7/14/30/90일 설정과 만료 판정은 존재. 만료 전 D-day·임박 KPI는 없음. |
| B2B 운영 업무 | 업무 등록/목록 상태 흐름이 존재. 물품 테이블과 업무 테이블의 실제 분리/혼재 여부는 세부 화면 QA에서 추가 확인. |
| B2B 관리자 콘솔 | 조직 소유자 링크 노출은 잘못됐지만 AdminAuth/권한 가드가 별도로 존재. 서버 권한 우회 여부는 운영 DB/RPC 검증 전까지 미확인. |
| 보안 남용 방어 | 대화 차단·신고 rate limit, finder 메시지 rate limit, 위치 업데이트 cooldown, 조직 QR 접수 rate limit은 migration에서 확인. CAPTCHA, PII 패턴 방어, QR lookup 열거 방어는 추가 검증 필요. |
| 스캔 위치 개수 | 화면의 “위치 N회”는 좌표가 있는 스캔 수, “전체 스캔 N회”는 전체 수로 계산. 기존 핀/횟수 불일치는 코드만으로 재현되지 않음. |

### 1-C. 추가 미확인 / 사람 검토 필요

- 운영 Supabase의 기존 사용자 `item_limit` 분포와 실제 RLS/trigger/function 배포 상태: 운영 DB 직접 조회 권한·실행은 이번 단계에서 사용하지 않음.
- Android/iOS 실제 기기에서 키보드·safe-area·하단 내비·바텀시트 중첩이 재현되는지.
- Kakao reverse-geocoding API의 실제 실패율, 위치 공유율 30% 수치의 운영 데이터 근거.
- CAPTCHA 및 QR scan 생성 자체의 IP/device/token 단위 rate limit이 migration 전체에 있는지 추가 추적.
- 전화번호/계좌번호 등 개인정보 탐지·경고가 서버/클라이언트 다른 경로에 존재하는지 추가 추적.
- 영어 번역 완성도, 360px/큰 글꼴/고대비 설정, WCAG 대비 수치, Lighthouse 성능은 실제 브라우저 검증 전 미확인.
- 미성년자/개인정보/보관기간/사례 유도 문구는 법률 결론을 내리지 않는다. 검토가 필요한 초안은 이후 `docs/legal-review.md`에 모은다.

### 1-D. 우선순위 로드맵

| 우선순위 | 결함 ID | 권장 작업 묶음 |
|---|---|---|
| Blocker | 현재 코드에서 확정된 Blocker 없음 | 운영 DB 상태와 보안 경계 실측 전에는 출시 승인 판단 보류 |
| High | UX-001, UX-002, UX-003, UX-005, UX-007, UX-009, UX-010, UX-017, UX-018, UX-021, UX-024, UX-028, UX-029, UX-033, UX-034 | 무료 한도·수익화, 개인 상태 머신, 안전한 제보/메시지, 위치·보관 정책, B2B QR·플랜, 디자인 시스템 |
| Med | UX-004, UX-006, UX-008, UX-012, UX-013, UX-014, UX-015, UX-016, UX-019, UX-020, UX-022, UX-025, UX-026, UX-027, UX-030, UX-031, UX-032, UX-035, UX-036, UX-037, UX-038, UX-039 | 홈 정보 구조, 다국어/코드 입력, 역지오코딩, B2B 운영·권한·학교 모드, 접근성·성능·남용 방어 |
| Low | UX-011, UX-023 | 이미 구현된 기능의 QA 확인 및 위치 지도 안내 정리 |

### 1-E. 변경 대상 파일 목록 (다음 구현 단계 후보)

> 이번 단계에서는 아래 파일을 수정하지 않았다. 다음 단계에서 실제 원인과 회귀 범위를 다시 확인한 뒤 화면 단위로 나눠 수정한다.

- **한도/물품/상태:** `artifacts/safetag/src/lib/items.ts`, `lib/stickers.ts`, `constants/index.ts`, `hooks/use-items.tsx`, `pages/dashboard-register.tsx`, `pages/dashboard-items.tsx`, `pages/dashboard-edit-item.tsx`, 관련 additive migration.
- **홈/내비/메시지/QR:** `pages/dashboard-home.tsx`, `components/layout/mobile-nav.tsx`, `pages/dashboard-messages.tsx`, `pages/dashboard-item-qr.tsx`, `pages/qr-order.tsx`.
- **습득자 웹:** `pages/scan.tsx`, `pages/scan-contact.tsx`, `lib/messages.ts`, `components/push-notification-settings.tsx`, 관련 Edge Function/RPC(필요 최소).
- **위치/날짜/설정:** `pages/dashboard-item-scans.tsx`, `pages/dashboard-settings.tsx`, `pages/dashboard-activity.tsx`, `lib/format-utils.ts`, `lib/scans.ts`.
- **B2B/관리자:** `pages/organization-workspace.tsx`, `pages/organization-scan.tsx`, `pages/organization-portal.tsx`, `pages/admin-reports.tsx`, `pages/admin-scans.tsx`, `App.tsx`, 관련 권한 RPC/migration.
- **디자인/접근성:** `artifacts/safetag/src/index.css`, `tailwind.config.ts`, `components/ui/*`, 공통 폼·모달·시트·토스트 컴포넌트.
- **문서:** `docs/glossary.md`, `docs/legal-review.md`, `docs/qa-checklist.md`, `docs/changelog-ux.md`.

## 1. 단계 상태
- 완료: 60개 페이지 파일 정적 스캔, 소유자·습득자·B2B·관리자 주요 경로 상세 확인, 관련 데이터 접근 코드와 migration 정적 추적, 결함 ID/심각도/수정 방안/로드맵 기록.
- 미수행(의도적): 코드 수정, migration 추가, 운영 DB 변경, 빌드/테스트/Lighthouse/실기기 QA.
- 다음 단계: 사용자가 **“다음 단계 진행”**이라고 승인하면 단계 2(디자인 시스템 기반 구축)를 시작한다.


## 단계 2~4 사전 보안·호출 경로 확인 (소스/migration 정적 확인)

### 조직 QR 공개 RPC
- organization_scan_qr(uuid)는 JSONB를 반환한다. item QR 응답 필드는 최상위 organization_id, organization_name, organization_type, qr_type; item 객체의 id, title, category, description, color, status, created_at이다.
- location QR 응답은 동일한 조직 필드와 qr_type; location 객체의 id, name, location_type, address, description이다. 이 응답에는 신고자 이름·연락처나 타 물품 목록이 포함되지 않는다.
- organization_submit_found_item(...)와 organization_submit_return_request(...)는 JSONB가 아니라 UUID를 반환한다. 신고자/신청자 이름·연락처는 반환값에 포함되지 않고 DB row에 저장된다.
- 공개 public.* wrapper는 SECURITY INVOKER이며 anon, authenticated EXECUTE 권한이 있다. wrapper가 private.* helper를 호출하고 helper는 SECURITY DEFINER로 실행된다. helper에도 anon EXECUTE가 부여되어 있는 것을 migration에서 확인했다. 따라서 anon 호출이 가능한 이유는 wrapper의 invoker 권한만으로 테이블을 직접 쓰기 때문이 아니라, 공개 wrapper → private definer helper 경로 때문이다.
- 조직 위치 QR 습득 접수는 reporter_name, reporter_contact를 organization_lost_found_items에 저장한다. 물품 QR 반환 요청은 claimant_name, claimant_contact, claim_message를 organization_return_requests에 저장한다.
- organization_submit_found_item 및 organization_submit_return_request에는 QR 토큰별 10분 윈도우 최대 12건 rate limit이 있다. organization_scan_qr 자체의 rate limit은 검토한 함수 본문에서 확인되지 않았다.

### 일반 QR 대화 시작·알림 경로
- scan.tsx에서 공개 물품 조회가 끝나고 유효한 item이며 owner preview/recovered 상태가 아니면 useFinderConversationToken이 활성화된다. 훅은 useEffect에서 localStorage 토큰을 확인하고, 없으면 getOrStartFinderConversation() → start_finder_conversation RPC를 호출한다. 즉 대화 시작 시점은 CTA/첫 메시지 탭이 아니라 **랜딩 페이지 진입 후 물품 조회 완료 시점**이다. scan-contact.tsx도 동일 훅을 사용하지만 기존 토큰을 재사용한다.
- start_finder_conversation은 scans row를 INSERT한다. notify_item_owner_of_scan AFTER INSERT trigger가 owner notifications에 scan 알림을 생성한다. 스캔 알림은 대화 시작 시 생성되며, finder가 실제 메시지를 보내면 notify_item_owner_of_finder_message AFTER INSERT ON messages trigger가 메시지 알림을 별도로 생성한다.
- start_finder_conversation은 물품별 최근 1분 스캔 수 60건에서 QR_SCAN_RATE_LIMITED로 거절한다. send_finder_message는 대화별 최근 1분 메시지 최대 10건, update_finder_scan_location은 좌표 변경 기준 10초 cooldown을 확인했다.
- 알림은 DB trigger 생성까지 확인했다. 실제 푸시 전송 성공률·지연 및 운영 DB에 migration이 적용됐는지는 미확인(운영 DB 확인 필요).

### 보안 검증 범위
- 확인 근거: GitHub main의 SQL migration과 프런트 호출부. 운영 Supabase의 함수 정의·권한·RLS·스토리지 설정 및 실제 배포 migration 상태는 미확인(운영 DB 확인 필요).
- 이번 배치에서 기존 RLS/RPC 권한을 약화하지 않는다. 공개 RPC의 보안 속성이나 rate limit을 바꾸는 변경은 별도 additive migration 제안으로만 관리한다.


---

## 단계 0 — 검증 체계 보강 (2026-12-20)

| ID | 영역 | 심각도 | 결함 | 조치 | 상태 |
|---|---|---|---|---|---|
| ST-001 | 테스트 실행 | High | 기존 Vitest 실행 결과에서 nav-policy 테스트가 실행 목록에 나타나지 않아 테스트 누락 여부를 배포 로그로 확인할 수 없었다. | root test script에 필수 테스트 파일 경로를 명시하고 5개 파일·22개 테스트 실행을 확인했다. | 완료 |
| ST-002 | 상태 파생 | High | 요구된 getItemState 우선순위와 스캔 단독 방문의 비제보 처리를 검증하는 순수 함수/테스트가 없다. | helper 및 우선순위 테스트 완료. 실물 스티커 데이터 미확인으로 feature flag OFF 및 additive proposal 추가. | 완료 |
| ST-003 | 브랜드 대비 | Med | 브랜드 CTA의 흰색/어두운 글자 대비를 계산하고 WCAG AA 기준 미달 시 fallback을 판정하는 테스트가 없다. | HEX 색 대비 계산 helper 및 AA 통과/미달 테스트를 추가한다. | 완료 |
| ST-004 | 문구 검사 | Med | copy lint가 기본 금지 표현만 검사하고 용어집 금칙어 및 문서 기반 예외 형식을 지원하지 않는다. | 실제 저장소 루트에서 142개 pages/components 파일, 6개 규칙 검사와 문서 예외 파서 통과 확인. | 완료 |

| ST-005 | CI 인프라 | High | GitHub Actions job이 runner_id=0, steps=[]로 종료되어 Actions green 확인 불가. | workflow runner를 ubuntu-24.04로 변경 후 재시도했으나 동일. Vercel Preview에서 동일한 4개 게이트 READY 확인. GitHub runner 문제는 외부 인프라 차단으로 추적. | 진행 |


## 파트 A 신규 결함 및 검증 — 2026-12-20

| ID | 카드 | 상태 | 조치/확인 |
|---|---|---|---|
| FL-01 | A1 랜딩·링크 입력 | 진행 | UUID 직접 입력을 제거하고 전체 HTTP(S) QR 링크 붙여넣기 및 UUID 추출로 변경. 짧은 코드 기능 플래그 FINDER_SHORT_CODE_ENABLED=false, 기본 OFF. URL 유틸 단위 테스트 추가. |
| FL-02 | A1 랜딩 비즈니스 흐름 | 진행 | 랜딩 렌더링에서는 대화 시작 RPC를 호출하지 않으며, 명시적 제보 탭에서만 getOrStartFinderConversation → sendFinderMessage 순서. 이미지 썸네일 56px 고정. |
| FL-03 | A1 세션 복원 | 진행 | sessionStorage → localStorage 순서, QR별 키, 24시간 TTL, 복원 표시·삭제 액션 추가. Web Locks 우선, 미지원 시 BroadcastChannel 경쟁자 조정. 시크릿/저장소 차단 실제 브라우저 검증 미완료. |
| FL-04 | A1 위치 대체 | 진행 | 권한 거부/타임아웃/미지원 분기와 텍스트 위치 제보 service 추가. RPC 정적 순서는 start_finder_conversation → update_finder_scan_location → send_finder_message; 위치 거부 시 send_finder_message만 호출. 자동 컴포넌트 테스트는 미구성, 서비스 단위 테스트 추가. |
| FL-05 | A1 멱등성 | 진행 | 클라이언트 중복 탭 가드와 브라우저 탭 조정 추가. 서버 idempotency는 구현하지 않고 docs/security/finder-idempotency.md에 제안/검증/롤백 SQL 작성. |
| FL-06 | A1 상태·카피 | 완료(코드 반영, 로컬 검증 대기) | 주인 메모의 사례/보답 키워드 추측 표시를 제거. 전용 reward 필드가 실제 API 계약에 포함되기 전까지 라벨을 렌더링하지 않음. |
| FL-07 | A1 대비·성능·레이아웃 | 진행 | 대비표 아래 기록. Playwright 브라우저 실행/360×640 캡처는 로컬 GitHub DNS 해석 실패로 불가. CLS: 물품 썸네일 56×56 고정 영역 확인, CLS 수치 실측은 미확인. 전체 공통 청크 포함 첫 로딩 JS/CSS 합계 미측정. |
| FL-08 | A1 분석·테스트 | 진행 | finder analytics no-op adapter와 land/chip/report/location/reply/exit 호출 seam 추가. 유틸·서비스 테스트를 test command에 등록. 이벤트 호출 지점 통합 테스트 및 랜딩 부작용 회귀 테스트 미완료. |
| FC-01~04 | A2 채팅 | 진행 | 세션 복원/삭제, 위치 텍스트 fallback, visualViewport 키보드 감지, 헤더 도움말 메뉴, 메시지 시각 위치 개선 일부 반영. 전체 구조/안내 카드/시스템 pill/통합 QA 미완료. |

### A1 WCAG 대비 계산표

상대휘도 기반 WCAG 2.x contrast ratio를 스크립트로 계산했다. 목표는 4.5:1 이상이다.

| 용도 | 전경 | 배경 | 대비 | 판정 |
|---|---|---|---:|---|
| 기본 CTA | #FFFFFF | #1769E8 | 4.97:1 | 통과 |
| CTA pressed | #FFFFFF | #1457C5 | 6.56:1 | 통과 |
| 칩 텍스트 | #344054 | #FFFFFF | 10.46:1 | 통과 |
| 보조 텍스트 | #475467 | #FFFFFF | 7.69:1 | 통과 |
| 푸터 텍스트 | #475467 | #FFFFFF | 7.69:1 | 통과 |
| 보조 중립 텍스트 | #667085 | #FFFFFF | 4.97:1 | 통과 |
| 기존 비활성 조합 | #FFFFFF | #A9C9F8 | 1.69:1 | 미달 — 사용 중단 |
| 교체 비활성 조합 | #344054 | #D0D5DD | 7.10:1 | 통과 |

계산식: (L 밝은색 + 0.05) / (L 어두운색 + 0.05), sRGB 상대휘도 선형화 적용. 색상 토큰 자체의 조합 계산이며, 반투명 opacity/실제 화면 합성 상태는 별도 브라우저 픽셀 측정이 필요하다.

### A1 현장 QA 제한

- 로컬 clone: 불가 — github.com DNS 해석 실패.
- Playwright 360×640 screenshot: 불가. 브라우저 자동화 런타임과 저장된 local clone이 없어 실제 viewport를 렌더링하지 못했다. 따라서 세 제보 버튼이 640px 높이에서 스크롤 없이 보인다고 판정하지 않는다.
- 첫 로딩 전체 JS/CSS gzip 합계: 미측정. 이전 Preview에서 scan 라우트 chunk는 13.21 kB(gzip 4.60 kB)로 기록됐으나, 이는 공통 청크 포함 첫 로딩 총량이 아니다.
- 사례 데이터: 전용 reward 컬럼은 현재 코드 검색에서 발견하지 못했다. 기존 description 메모에 작성자가 사례/보답 문구를 선택·입력한 경우만 표시한다. 새로운 보상 데이터는 만들지 않았다.

### A1 Vercel 최종 게이트 — 2026-12-20

- 검증 커밋: d62c0eee8622ab9c95272212c6e69246a110c33c
- Vercel Preview: READY — https://safe-tag-v2-safetag-dmkeprh8c-safe-tag1.vercel.app
- TypeScript typecheck: 통과.
- Vitest: 9개 파일, 34개 테스트 통과.
- Copy lint: 142개 source files, 6 rules 통과.
- Vite production build: 2,300 modules, 10.55s, 성공.
- Manifest 기반 first-load 측정: entry HTML + /scan route static import graph의 고유 JS 15개 gzip 합계 238.94 kB, CSS 2개 gzip 합계 39.70 kB. 다른 route의 dynamic chunk는 제외하고 /scan 첫 화면의 공통 정적 import는 포함.
- 개별 /scan route chunk: 15.17 kB raw / 5.22 kB gzip. 조직 QR route chunk: 7.21 kB raw / 2.69 kB gzip.
- CLS: item thumbnail 56×56 fixed box로 이미지 로딩 시 카드 높이 변동을 방지하는 코드 확인. 실제 CLS 수치는 브라우저 측정 불가.
- 360×640 CTA 계산: 헤더 52 + main top padding 16 + heading/subtitle 약 55 + item card 80 + 3-line memo 약 98 + 첫 3 CTA 160 = 약 461 CSS px. CTA 3개는 640px 안에 들어갈 것으로 계산되나, Playwright 스크린샷 실행 불가로 실측 판정은 보류.
- Playwright screenshot: 불가 — 로컬 clone이 github.com DNS 해석 오류로 실패했고, 연결된 브라우저는 현재 탭 읽기 전용으로 새 viewport 설정/스크린샷 저장을 지원하지 않는다. /tmp 캡처 파일은 생성하지 않음.
- A1은 코드·자동 테스트·Preview gate 통과. 실기기/360×640 시각 확인은 사용자 확인 필요로 남김.

## A2 채팅 진행 및 검증 — 2026-12-20

| ID | 상태 | 구현 |
|---|---|---|
| FC-01 | 진행 | 헤더 1개, 익명 칩, 신고·차단·도움말 메뉴, 메모 1줄 요약/더 보기, 중앙 시스템 pill, 날짜 구분선, 버블 아래 시각, 첫 습득자 메시지 뒤 답장 안내 카드. |
| FC-02 | 진행 | 5개 맥락별 빠른 응답, 이미 전송된 동일 문구 숨김, 전송 힌트, 가로 스크롤 fade, 위치 라벨, 위치 실패 상태별 텍스트 입력, Web Share/clipboard fallback. |
| FC-03 | 진행 | 소유자 메시지의 연락처/계좌 경고, 습득자 입력 중 패턴 경고, 전송 후 안내 문구, 신고·차단·도움말 링크, read receipt 생성 안 함. |
| FC-04 | 진행 | visualViewport 기반 키보드 감지, 키보드 열릴 때 빠른 응답 접기, safe-area padding, aria-live log, 24h 세션 복원/삭제/저장소 차단 안내. |

- A2 Preview commit 755e7a18654255b337ac312b9cb80fcd6adc0520 READY.
- Typecheck 통과; Vitest 9 files / 36 tests 통과; copy lint 142 files / 6 rules 통과; Vite build 성공. Bundle report JS 239.01 kB gzip / 15 files, CSS 39.64 kB gzip / 2 files.
- 미완료 검증: 실기기 360×640에서 대화영역 50% 확인, 시크릿/다른 탭/저장소 차단 수동 시나리오, 실제 Web Share fallback, 키보드 동작 캡처. Component-level testing-library test suite is not configured; current finder route contracts are utility/source tests.
- reply_seen은 owner message가 public query에 로드된 시점에 emit한다. 실제 viewport 가시성 기반 노출 이벤트로 측정한 것은 아님.

## A3 종료·완료·예외 상태 — 구현 진행, 빌드 미검증

- 직접 /chat 진입은 기존 24h 세션이 있을 때만 복원한다. 새 대화가 없으면 "대화 시작" CTA를 표시하며, 랜딩의 "직접 쓰기"만 /chat?start=1로 이동해 명시적으로 시작한다.
- 소유자 종료/반환 완료는 빨간 오류 배너 대신 감사 화면으로 전환한다. 기존 메시지는 접힌 read-only details에만 표시하며 입력·칩·footer를 숨긴다.
- 제보 완료 시 감사 카드, 답장 안내 카드, "나도 내 소지품 지키기" 링크를 순서대로 표시한다.
- invalid QR은 stickerStatus=null, network failure는 query error로 분리. unregistered/delivered, retired/registered, recovered, retryable error, loading skeleton 상태는 기존 흐름을 유지한다.
- 분석 이벤트 interface는 no-op adapter 포함. reply_seen은 owner message query가 로드된 시점에 emit하며 viewport visibility 기반은 아니다.
- A3 변경 후 Vercel 신규 build가 생성되지 않아 typecheck/test/build/copy lint 결과 미검증. GitHub Actions도 runner 단계 없이 실패.

## A4 조직 QR — 구현 진행, RPC 제약 및 빌드 미검증

- organization-scan.tsx를 선택 화면 + found/claim 폼 + 완료/오류 상태로 재구성. 공통 FinderLanguageToggle, FinderActionChip, FinderStatusCard, FinderFooter를 일반 QR과 공유한다.
- organization_scan_qr 응답은 현재 organization_name, qr_type, item/location 필드만 반환한다. branding color는 반환되지 않으므로 기본 #1769E8을 사용하며 대비 함수로 텍스트색을 선택하고 실패 시 기본 행동색으로 대체한다.
- QR 타입에 따라 지원하는 동작만 활성화한다. location QR은 습득 접수, item QR은 반환 요청.
- 현재 공개 RPC는 reporter_name/reporter_contact를 필수로 검증한다. UI는 필수 표시를 유지해 실제 API와 불일치하지 않도록 했다. 선택 입력 요구와 충돌하므로 additive RPC 제안서에 기록.
- organization_lost_found_items.image_paths 컬럼은 존재하지만 공개 습득 접수 RPC가 이미지 경로를 받지 않는다. 사진 첨부를 저장되는 기능처럼 제공하지 않고 UI에 미지원 안내를 표시했다.
- 접수/반환 RPC의 UUID 결과를 접수 번호로 표시. 오류 코드는 원인과 다음 조치 문구로 매핑.
- 미성년자 주의와 개인정보 검토 항목은 docs/legal-review.md에만 기록.
- API 확장 제안: docs/security/organization-intake-optional-fields.md. 운영 DB/migration 적용 없음.
- A4 테스트 파일 추가 후 실행 결과는 아직 없음. A3/A4 현재 코드의 Vercel/Actions 검증이 필요.

## 현재 검증 차단 — 2026-12-20

- 마지막 READY Preview는 commit 755e7a18654255b337ac312b9cb80fcd6adc0520이며, A3/A4 변경 전 스냅샷이다.
- 최신 코드에 대한 Vercel create_deployment 요청은 402 payment_required, resource api-deployments-free-per-day, retryAfter 86400(24시간)으로 거절됨. 현재 계정/프로젝트의 하루 API deployment 한도(100 초과)에 도달했다. Vercel 설정/결제는 자동 변경하지 않았다.
- 최신 GitHub Actions run 50570417662 및 50570417681은 실패. job steps=null, logs API BlobNotFound로 annotation/runner log를 읽을 수 없음. 러너 시작 실패 가능성, 사용자 확인 필요.

### 최신 코드 검증 요청 결과

- 최신 구현 대상 commit: 9d77593e605c48c4f35904d79371a189c583efa3.
- Vercel POST /v13/deployments 응답: HTTP 402 payment_required, resource api-deployments-free-per-day, more than 100/day, retryAfter 86400 seconds. 이는 현재 연결된 Vercel 팀/프로젝트의 API deployment free quota 제한이다.
- CLI fallback은 로컬 프로젝트 소스가 필요하지만 github.com DNS 실패로 clone하지 못해 실행할 수 없다. Vercel 결제/플랜/팀 제한은 사용자 조치가 필요하며 자동 변경하지 않는다.
- 마지막 READY Preview(755e7a1...)는 A3/A4 구현 이전 스냅샷이다. 최신 A3/A4 코드를 READY로 검증했다고 표현하지 않는다.


## 파트 A 2차 검수 — 2026-12-20

### A1~A4 WCAG AA 색 대비 재계산

sRGB 상대휘도 기반 WCAG 2.x 대비 공식으로 코드에 사용된 고정 색 조합을 다시 계산했다. 일반 텍스트 기준은 4.5:1이다.

| 화면/용도 | 전경 | 배경 | 대비 | 판정 |
|---|---|---|---:|---|
| A1/A2/A3 기본 CTA | #FFFFFF | #1769E8 | 4.97:1 | 통과 |
| CTA pressed | #FFFFFF | #1457C5 | 6.56:1 | 통과 |
| 활성 칩 | #174EA6 | #EAF2FF | 6.96:1 | 통과 |
| 기본 칩 텍스트 | #344054 | #FFFFFF | 10.46:1 | 통과 |
| 보조 텍스트 | #475467 | #FFFFFF | 7.69:1 | 통과 |
| 푸터 텍스트 | #475467 | #FFFFFF | 7.69:1 | 통과 |
| 푸터/캡션 보조색 | #667085 | #FFFFFF | 4.97:1 | 통과 |
| 비활성 버튼 | #344054 | #D0D5DD | 7.10:1 | 통과 |
| 조직 기본 CTA | #FFFFFF | #1769E8 | 4.97:1 | 통과 |
| 조직 브랜드 CTA — 밝은 색 대체 후보 | #111827 | 브랜드 배경 | 배경색에 따라 변동 | 동적 계산 |
| 조직 브랜드 CTA — 어두운 색 대체 후보 | #FFFFFF | 브랜드 배경 | 배경색에 따라 변동 | 동적 계산 |
| 조직 브랜드색 후보 모두 미달 시 | #FFFFFF | #1769E8 fallback | 4.97:1 | 통과 |

조직 브랜드 CTA는 `getAccessibleForeground`가 흰색과 #111827을 각각 계산해 4.5:1 이상인 후보만 선택한다. 둘 다 통과하지 않으면 브랜드 배경색을 사용하지 않고 기본 #1769E8로 대체한다. 동적 브랜드색은 실제 RPC 응답에 없으므로 현재 화면은 기본 파란색을 사용한다. 색상 opacity/합성·다크 모드 렌더링은 브라우저 실측 전까지 미확인이다.

### A3 상태 화면 테스트 존재 여부

| 상태/화면 | 현재 테스트 | 테스트 유형 | 판정 |
|---|---|---|---|
| 잘못된/폐기 QR | finder-landing.test.ts의 예외 상태 소스 계약 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 미등록 태그 | finder-landing.test.ts의 예외 상태 소스 계약 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 비활성/등록 상태 불일치 | finder-landing.test.ts의 예외 상태 소스 계약 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 반환 완료 | finder-landing.test.ts의 read-only 완료 상태 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 네트워크/조회 실패 | finder-landing.test.ts의 예외 상태 소스 계약 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 소유자 대화 종료 | finder-landing.test.ts의 read-only 종료 상태 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 종료 감사 화면 | finder-landing.test.ts의 직접 진입/읽기 전용 상태 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |
| 제보 완료 카드 | finder-landing.test.ts의 완료 카드 소스 검사 | 소스 계약 테스트 | 컴포넌트 테스트 없음 |

테스트 파일은 실제 React 컴포넌트를 렌더링하지 않는다. 로컬 clone과 의존성 설치가 불가능하므로 Testing Library 기반 컴포넌트 테스트를 추가·실행하지 못했다. A3 화면의 컴포넌트 테스트는 미완료로 남긴다.

### A4 서버 계약 정합성 수정

- 주인 메모의 `사례`/`보답` 키워드 탐지와 “감사 사례 약속” 라벨을 제거했다. 전용 reward 필드 전까지 라벨은 표시하지 않는다.
- 현재 RPC에서 이름·연락처는 필수다. UI 필수 표기를 유지하고 이름/연락처 각각의 수집 목적 안내를 추가했다. 보관 기간은 조직별 개인정보 처리 기준을 확인해야 한다는 초안으로 제한한다.
- 서버가 수신하지 않는 사진 경로 업로드/안내 UI를 접수 폼에서 제거했다. 실제 업로드 컨트롤은 존재하지 않는다.
- 새 RPC 이름을 사용하는 additive 제안서: `docs/security/organization-qr-v2.md`. 기존 RPC 유지, 선택 입력, 사진 경로 검증, 입력 검증, rate limit, 적용 전/후 쿼리, 롤백 SQL을 포함한다. 제안서이며 운영 DB에 적용하지 않았다.

### 2차 검수 배포 규율

- Vercel `ignoreCommand`: commit message에 `[deploy]`가 있을 때만 빌드를 진행하도록 설정했다. 기본 커밋은 빌드를 건너뛴다.
- 사용자가 Preview 확인을 요청할 때만 해당 카드의 커밋 메시지에 `[deploy]`를 포함한다. 이 변경 이후 Vercel API 배포는 요청하지 않았다.
- 분석 도구/모듈별 gzip 순위 및 A3/A4 최신 번들의 이전·이후 비교는 로컬 저장소/의존성 부재로 미측정이다. 기존 A1 238.94 kB gzip 값은 비교 기준일 뿐 최신 HEAD의 측정값이 아니다.
- 360×640 Playwright screenshot: 불가. GitHub DNS 해석 실패로 clone할 수 없고 현재 실행 환경에 저장소와 Playwright 의존성이 없다. 이전 461px 레이아웃 산출은 추정 계산이며 실측으로 취급하지 않는다.


## 파트 A 4차 앱 경계 회귀 검수 (2026-12-20)

### 앱별 라우트 매핑

| 라우트 | 소속 | 등록 화면/동작 | 비고 |
|---|---|---|---|
| `/`, `/landing` | OwnerApp | 랜딩 | 습득자 화면에서 이 링크로 이동하면 OwnerApp 청크가 필요하다. |
| `/login`, `/signup`, `/email-signup`, `/verify-email`, `/forgot-password`, `/update-password`, `/auth/callback`, `/password-verify`, `/password-settings` | OwnerApp | 인증 | 인증 Provider 필요. |
| `/terms`, `/privacy` | FinderApp | 공통 법적 문서 | LegalDocumentPage만 lazy-load; OwnerApp 미로드. |
| `/support`, `/support/chat` | OwnerApp | 신고/고객센터 | `SupportPage`/`SupportChatPage`가 `useAuth`를 요구하므로 AuthProvider가 있는 OwnerApp 소속이 필요하다. |
| `/scan`, `/scan/:qrToken` | FinderApp | QR 습득 랜딩 | OwnerApp 라우트 등록 제거. |
| `/scan/:qrToken/chat`, `/scan/:qrToken/contact` | FinderApp | 익명 대화 | OwnerApp 라우트 등록 제거. |
| `/organization-scan/:token` | FinderApp | 조직 QR 습득 접수 | OwnerApp 라우트 등록 제거. |
| `/maintenance`, `/loading-preview`(DEV only) | OwnerApp | 점검/개발 프리뷰 | 점검 중 Finder는 FinderServiceGate 안내 화면을 표시. |
| `/qr-order` | OwnerApp | QR 주문 안내 | 현재 OwnerApp 소속. Finder footer에는 직접 링크 없음. |
| `/organizations`, `/organizations/:organizationId`, `/organizations/:organizationId/:section`, `/organizations/invite`, `/organizations/invite/:token` | OwnerApp | B2B 워크스페이스/초대 | 인증·조직 Provider 필요. |
| `/home`, `/dashboard`, `/map`, `/items`, `/items/:id/qr`, `/items/:id/scans`, `/items/:id/scans/:scanId/edit`, `/items/claim`, `/register`, `/messages`, `/settings`, `/settings/profile`, `/activity`, `/transfers` | OwnerApp | 소유자 워크스페이스 | ProtectedRoute + AuthedShell. |
| `/dashboard/*` | OwnerApp | 레거시 경로/redirect | 기존 레거시 redirect 및 fallback 유지. |
| `/admin/*` | OwnerApp | 관리자 콘솔 | AdminAuthProvider + AdminPermissionProvider. |
| 그 외 | OwnerApp | NotFound | OwnerApp의 404 fallback. |

정적 라우트 선언을 기준으로 FinderApp에는 각 경로가 한 번씩만 등록된다. OwnerApp에서는 Finder의 scan, organization-scan, terms, privacy, support 라우트를 제거했다. 앱 선택은 wouter location 변경을 구독하므로 최초 URL뿐 아니라 클라이언트 내비게이션에도 반응한다. 실제 브라우저 라우팅·404는 **미검증**이다.

### 링크 경로 / 번들 영향

- 습득자 랜딩/대화 footer의 개인정보처리방침 `/privacy`, 이용약관 `/terms`: FinderApp 공통 문서 라우트. OwnerApp/Auth/Admin 번들을 불러오지 않는다.
- 습득자 신고·차단·도움말 `/support`: OwnerApp의 lazy SupportPage. 현재 SupportPage/SupportChatPage가 `useAuth`를 직접 호출하므로 FinderApp에서 렌더하면 AuthProvider 누락으로 오류가 발생한다. OwnerApp 로드는 현재 구현상 필요한 의존성이다. 별도 신고·차단 Dialog 컴포넌트는 존재하지 않고 고객센터 링크만 존재하므로 새 기능을 만들지 않았다. `/help`, `/contact`도 OwnerApp에서 `/support`로 redirect한다.
- 종료 감사 화면의 성장 링크: 로그인 상태면 `/items`, 비로그인 상태면 `/login?redirect=%2Fitems`. 둘 다 소유자 기능이므로 OwnerApp 로드가 의도된 동작이다.
- 랜딩의 SafeTag 로고/소개 링크 `/landing`도 OwnerApp으로 이동한다.

### 상태 유지와 내비게이션 정책

- App.tsx가 Finder/Owner를 조건부 전환하되 OwnerApp이 한 번 활성화된 뒤에는 display:none 상태로 계속 마운트한다. 따라서 OwnerApp 내부 AuthProvider, QueryClientProvider, AuthedShell, DashboardLayout의 상태는 Finder 왕복 중 언마운트되지 않도록 설계했다.
- Finder 진입 전에는 OwnerApp을 로드하지 않아 최초 QR 습득 경로에서 소유자 번들을 강제하지 않는다. Finder 경로와 Owner 경로는 각 앱의 Switch에서 분리했다.
- getNavPolicy와 AuthedShell 코드는 변경하지 않았다. Finder 화면은 OwnerApp의 AuthedShell 밖에 있고, Owner 화면은 기존 ProtectedRoute → AuthedShell 경로를 유지한다. 정적 구조상 충돌 없음; 실제 하단 내비게이션 표시/세션 깜빡임은 **미검증**.

### 점검 모드 및 서비스 기능 게이트

- 기존 OwnerApp 전역 트리에서는 MaintenanceGate가 `get_maintenance_state`를 호출하고 ServiceFeatureGate가 `get_service_features_state`를 조회한다.
- 이전 FinderApp에는 두 게이트가 없어 이를 우회할 수 있었다. FinderApp에 별도 FinderServiceGate를 추가해 maintenance 및 route별 기능 플래그(`qr_scan`, `messages`, `contact_report`)를 조회한다.
- 운영 선택지는 ① 점검 중에도 습득자 제보를 허용해 반환 접수만 계속 받기 ② 점검 안내 화면을 표시해 습득자 기능을 일시 중단하기다.
- 기본값은 ② 점검 안내 화면. `VITE_FINDER_ALLOW_REPORT_DURING_MAINTENANCE=true`일 때 ①로 전환한다. 해당 플래그는 빌드 환경 설정이며 기본은 false/미설정이다.
- RPC 오류·네트워크 실패 시에는 사용자 화면을 막지 않고 기존 페이지를 표시하는 fail-open 처리다. 서버 권한/보안 게이트를 대체하지 않는다.

### 서비스 워커 및 청크 오류

- main.tsx는 Finder entry(`/scan*`, `/organization-scan/*`, `/terms`, `/privacy`)에서 기존 서비스 워커 정리와 Web Push 등록을 건너뛴다. `/support*`는 AuthProvider가 필요한 OwnerApp 경로이므로 OwnerApp의 기존 등록 정책을 따른다. `registerSafeTagServiceWorker`는 Notification.requestPermission/PushManager.subscribe를 호출하지 않으며, 권한 요청은 소유자 설정의 명시적 enable 흐름에서 수행된다.
- 앱 경계의 AppChunkBoundary가 FinderApp/OwnerApp lazy import 렌더 실패를 오류 안내+수동 새로고침으로 처리한다. main.tsx의 `vite:preloadError`는 1회 reload 후 재실패 시 수동 새로고침 안내를 표시한다.
- 최초 bootstrap과 실제 브라우저의 offline chunk 실패는 **미검증**.

### 소유자 미리보기 회귀

- Finder 화면은 기존과 같이 현재 세션의 사용자 ID와 본인 item ID를 확인해 `isOwnerPreview`를 파생한다. QR 랜딩의 미리보기 안내, 제보 액션 비활성 및 대화 화면의 소유자 전용 안내/입력 숨김 조건을 유지한다.
- 4차에서 identity 조회 완료 전에는 report chip 및 대화 세션 자동 시작을 막도록 `identityLoading`을 추가했다. 이전 훅의 auth loading 경계를 대체하는 보호다.
- owner preview 상태의 실제 세션/스캔 미생성 여부는 브라우저와 DB 없이 확인할 수 없어 **미검증**.

### 언어 로딩 및 지연 UI

- localStorage의 `safetag_lang`/legacy key에서 영어가 확인되면 language 모듈 평가 시 영어 사전 import를 시작한다. Provider는 사전 준비 전 한국어 문자열을 잠깐 노출하지 않고 짧은 로딩 상태를 표시한다. 한국어→영어 전환은 사전 await 후 language state를 변경한다.
- 순수 함수 `language-preload.ts`와 테스트 `language-preload.test.ts`를 추가하고 root Vitest 명령에 등록했다. 실행 결과는 사용자 PC verify 대기.
- 종료 감사 패널과 제보 완료 안내를 별도 lazy 모듈로 추출하고, 해당 상태가 나타나기 시작할 때 모듈을 prefetch한다. 오프라인 청크 실패 시 각 영역에 fallback 문구를 표시한다.
- 신고·차단 Dialog는 현재 Finder 화면에 구현되어 있지 않다. 새 Dialog 기능을 만들지 않았으며, 현재 신고/차단 링크는 lazy SupportPage로 연결된다.


## Finder 기능 게이트 정합성 — 2026-12-20

| 경로/행동 | 기능 키 | ON | READ_ONLY | OFF |
|---|---|---|---|---|
| 일반 QR 랜딩 | `qr_scan` | 물품 표시 | 물품 표시, 제보 전송 비활성 | 점검 안내 |
| 랜딩 제보 칩·직접 대화·위치 | `contact_report`, `messages` | 전송 가능 | 화면 표시, 전송 비활성 및 안내 | 점검 안내 |
| 익명 채팅 | `qr_scan`, `contact_report`, `messages` | 대화/전송 가능 | 화면 표시, 전송 비활성 및 안내 | 점검 안내 |
| 조직 QR 조회 | `qr_scan` | 접수 화면 | 접수 화면 | 점검 안내 |
| 조직 QR 접수/반환 요청 | `contact_report` | 제출 가능 | 폼 표시, 제출 비활성 및 안내 | 점검 안내 |

- 순수 함수 `getFinderGateDecision` 및 단위 테스트 `finder-feature-gate.test.ts` 추가.
- Finder는 전체 `service-features.ts` 모듈 대신 필요한 기능 키만 `get_service_feature` RPC로 조회한다.
- RPC 오류 시 fail-open UX 정책을 유지한다. 서버 권한 검사를 대체하지 않는다.
- 실제 운영 RPC 응답과 브라우저 동작은 **미검증**.

## 2026-12-24 — main SEO 변경과 FinderApp/OwnerApp 통합 점검

- **라우트 스냅샷 생성:** Vite의 `safetag-static-seo-pages` 플러그인은 빌드된 `dist/public/index.html`을 기반으로 `/qr-order`, `/terms`, `/privacy` 정적 스냅샷을 생성한다. React 런타임 라우터와 독립적이므로 FinderApp/OwnerApp 분리와 충돌하지 않는다. `/scan/*`, `/organization-scan/*`, 채팅, 계정 및 지원 경로는 정적 생성 목록에 없다.
- **메타 noindex:** `public/seo.js`는 `/scan/*`, `/organization-scan/*`, `/organizations/*`, `/admin/*`, 대시보드/계정 경로를 private route로 판정해 `noindex, nofollow`를 설정한다. 클라이언트 메타 처리에만 의존하지 않도록 응답 헤더도 병행한다.
- **크롤러 응답 헤더:** `vercel.json`에 scanner, organization-scan, organizations, support 하위 경로, 인증·계정·대시보드·관리자 경로의 `X-Robots-Tag: noindex, nofollow`를 추가했다. 기존 `/scan` 단일 경로 규칙은 그대로 두고 `/scan/(.*)` 및 `/organization-scan/(.*)` 하위 경로 규칙을 보완했다.
- **robots.txt / sitemap:** main의 robots 정책은 `/scan`, `/organization-scan`, `/organizations`, `/login`, `/support/chat` 등을 Disallow하고 sitemap은 공개 안내 페이지 중심이다. Disallow는 크롤링 차단이지 색인 제거 보장이 아니므로 X-Robots-Tag와 메타 noindex를 함께 둔다.
- **중복 설정:** `index.html`은 홈 canonical/robots/OG 기본값, `seo.js`는 현재 경로별 메타, Vite 스냅샷 플러그인은 공개 정적 페이지 메타를 담당한다. 각 경로에서 기존 meta selector를 갱신하므로 동일 selector의 meta 태그가 중복 생성되지는 않는다. 메타 값은 HTML·스크립트·빌드 플러그인에 각각 기본값으로 존재해 변경 시 동기화가 필요하다. 루트 `vercel.json`은 SPA rewrite만, `artifacts/safetag/vercel.json`은 앱 응답 헤더와 rewrite를 담당한다. `/support/chat`의 개별 noindex 헤더는 `/support/(.*)`와 중복 매칭되므로 제거하고 wildcard 하나로 통일했다.
- **FinderApp/OwnerApp 경계:** `App.tsx`의 public finder 분기 구조를 유지했다. 인증 timeout 및 세션 복구 UI는 `OwnerApp.tsx`의 인증 보호 경로에만 두며 FinderApp에는 인증 로딩/timeout UI를 추가하지 않았다.
- **검증 한계:** 소스 정적 점검만 수행했다. 실제 생성 snapshot, Vercel route matching, 검색엔진 크롤러 응답 헤더는 사용자의 외부 `pnpm run build` 및 배포 전 HTTP 확인이 필요하다.


## Part B 공통 셸 결함 — 복구 기준

| ID | 영역 | 결함 | 상태 | 조치 |
|---|---|---|---|---|
| SH-001 | 하단 내비 | 설정 탭 라벨이 '마이'로 표시됨 | 완료 | '설정' 라벨 복구 및 활성 대비 강화 |
| SH-002 | 물품 썸네일 | 투명 PNG·어두운 사진이 다크 배경에서 검게 보일 수 있음 | 진행 | ItemThumb 공통화 후 라이트/다크 배경 검증 |
| SH-003 | 공통 UI | 헤더·빈 상태·오류·스켈레톤 패턴 분산 | 진행 | 공통 primitive 추가, 화면 적용 진행 |
| SH-004 | 하단 내비 | 메시지 뱃지·터치·safe-area·시트 겹침 검증 필요 | 진행 | Preview 검증 대기 |


## 2026-12-25 — B0 공통 셸 보강 상태

| ID | 영역 | 상태 | 구현 / 남은 검증 |
|---|---|---|---|
| SH-001 | 하단 내비 | 코드 확인 완료 | 설정 라벨, 메시지 대화 unreadCount 단일 배지, 5열 터치 영역 및 safe-area 유지. Preview 겹침 확인 필요. |
| SH-002 | ItemThumb | 코드 반영 완료 | 라이트/다크 semantic background, object-cover, 실제 카테고리 값 매핑 및 순수 함수 테스트 추가. 1220 실물 사진 재현·투명 PNG 실기기 검증은 미완료. |
| SH-003 | 공통 UI | 부분 완료 | TabHeader(내 물건), DetailHeader(스캔 위치), SheetHeader(관리 시트), EmptyState/ErrorState/Skeleton(내 물건 목록) 적용. 다른 화면의 공통 상태 적용은 미완료. |
| SH-004 | Preview QA | 미검증 | nav/sheet z-index, 44px 터치, safe-area, 다크 모드와 작은 화면 확인 필요. |

- 카테고리 매핑: `bag → bag`, `electronics → electronics`, `wallet → wallet`, `keys → keys`, `bicycle/sports → sports`, `other/unknown → other`. 앱의 `ITEM_CATEGORIES` 실제 value를 사용한다.
- `Skeleton`의 기본 width 제거로 copy lint false positive 수정. copy lint 정규식은 약화하지 않았다.


## 2026-12-25 — Part B B1/B2/B3 구현 상태

| 카드 | 상태 | 반영 사항 | 남은 사항 |
|---|---|---|---|
| B0 | 코드 보강 완료 / Preview 미검증 | ItemThumb semantic theme, 카테고리 pure mapping+tests, 3종 헤더 적용, 내 물건 목록 Empty/Error/Skeleton, Skeleton width lint false-positive 수정 | 1220 실사진, 투명 PNG, nav/sheet 겹침, 터치/safe-area |
| B1 | 대부분 구현 / 부분 미완료 | 홈 재구성, notifications-only activity, 7일/5건/10분 대화 병합, 분실 스캔 수·최근 활동, 선택 시트, 체크리스트·오늘 할 일, UTM 스마트스토어 링크 | 브라우저 Notification.permission과 앱별 푸시 설정의 일치 여부 미확인. 스티커 연결 상태는 source 미확인이라 체크리스트에서 제외. |
| B2 | 코드 구현 / 외부 검증 대기 | quota 표시/CTA, 검색·필터 칩과 카운트, 상태 우선순위 정렬, ItemState badge, 이름 validation+tests, free-quota 제안서 | 기존 사용자 item_limit 분포와 기존 행 유지/조정 결정은 사용자 제공 대기. |
| B3 | 코드 구현 / 외부 검증 대기 | 관리/분실 확인 sheet, memo, 민감정보 경고, QR 비활성화 확인, action order, query invalidation | 공식 유실물 신고 URL은 검증 전이므로 TODO. |

- 공식 유실물 신고 URL TODO: 주소 확인 후 별도 반영. 링크를 추정해 넣지 않는다.
- 로컬 실행 검증은 하지 않았다. 컴포넌트 테스트 불가: 의존성 필요.
