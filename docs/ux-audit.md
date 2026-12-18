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


## 2. 디자인 시스템 기반 구축 — 진행 결과

- 공통 토큰 계층을 `src/styles/design-tokens.css`로 추가하고 앱 엔트리에서 로드하도록 연결했다. 기존 테마 변수와 컴포넌트 API는 유지하며 spacing/type/radius/shadow/motion/z-index/focus/touch target의 의미 토큰을 추가했다.
- 공통 버튼의 compact 크기도 최소 44px 높이를 보장하도록 조정하고, Input 높이를 44px로 통일했다. Checkbox 시각 크기를 20px로 확대했다.
- `format-utils.ts`에 locale-aware `formatDate`, `formatDateTime`, `formatTime`을 추가했다. 기존 `formatRelativeTime` API는 변경하지 않았다.
- `docs/ui-glossary.md`에 제품 용어, 문구 작성 규칙, 번역 키 운영 기준을 정의했다.
- 기존 한국어 원문 키 기반 번역 사전과 Supabase 사용자 언어 저장 구조는 호환성 유지를 위해 대량 변경하지 않았다.
- 미완료: 전체 화면의 날짜 포맷 호출부를 공통 함수로 일괄 교체하지 않았다(화면별 의미·표시 요구를 재검토해야 하며, 다음 화면 재설계 단계에서 점진 적용). 전체 UI 컴포넌트의 실제 렌더링/접근성 검증과 빌드는 아직 수행하지 않았다.

### 단계 2 보완 — 공통 인터랙션 기반
- semantic color aliases를 기존 shadcn HSL theme 변수에 연결해 light/dark 테마가 동일한 디자인 토큰을 공유하도록 보완했다.
- Textarea의 radius/focus motion, Select item의 최소 높이, Radio 선택 target, Slider thumb/focus target을 공통 인터랙션 규칙에 맞췄다.
- `index.css`는 변경하지 않았다. 전역 레거시 규칙과 개별 페이지의 시각적 충돌을 피하기 위해 새 토큰 레이어와 공통 primitive 파일에서만 적용했다.

- 공통 primitive 추가 점검: Radio 선택 컨트롤의 시각적 선택 표시는 유지하면서 44px 상호작용 영역으로 확장했다. Switch는 44px 높이, 넓어진 track, 24px thumb 및 reduced-motion 처리를 적용했다.
- CSS 빌드 오류 수정: 별도 토큰 스타일시트에서 Tailwind `@layer base`를 사용해 PostCSS가 `@tailwind base` 지시문을 찾지 못하던 문제를 확인했다. 토큰 파일의 레이어 래퍼를 제거하고 기존 CSS 변수 기반 선택자로 바꿨다. 이 수정 이후 Vercel Preview 재빌드가 생성되어 최종 결과를 확인 중이다.

### 후속 구현 — 개인 사용자·습득자·조직 운영 (PR #57 작업 브랜치)
- UX-001/002: 클라이언트의 quota 누락 fallback을 5에서 무료 기본값 3으로 맞췄다. 서버 RPC의 실제 사용자별 `item_limit` 값은 그대로 존중하며 운영 DB의 기존 행을 일괄 변경하지 않았다.
- UX-006: 일반 소지품 상태 문구를 '보호 중'에서 '등록됨'으로 변경해 지속 추적·회수 보장을 암시하지 않도록 했다.
- UX-007: 홈에서 언제든 분실 신고 대상 물건을 선택할 수 있는 진입점을 추가했다.
- UX-009/010: 메시지 quick reply와 등록 메모 추천에서 외부 보상·개인정보 노출을 유도하는 문구를 제거했다.
- UX-013/035: 모바일 하단 탭에 아이콘과 함께 텍스트 레이블을 표시하고 높이/터치 영역을 조정했다.
- UX-014: 메시지 타임스탬프와 조직 워크스페이스 날짜 출력에 공통 포맷 함수를 적용했다.
- UX-015: 우산·학생증/신분증 카테고리를 개인 물건 등록·수정에 추가하고 아이콘/영문 라벨을 연결했다. DB category 컬럼은 text이며 category enum migration은 추가하지 않았다.
- UX-017/018: 공개 QR 화면에 명시적 사용자 동작으로 전송되는 빠른 습득 제보 칩을 추가했다. 위치 권한/위치 확인 실패 시 직접 장소 입력으로 대체할 수 있도록 했다.
- UX-028/030/033: 조직 운영 화면에 보관 기한 임박 카운트와 D-day 표시를 추가하고, 수락 완료 초대는 대기·만료 목록에서 분리했다.
- UX-029/032: 개인·조직 QR 비활성화 전에 영향 안내와 확인을 요구한다. 조직 워크스페이스의 관리자 콘솔 링크는 실제 플랫폼 관리자 RPC 권한을 확인한 경우에만 노출한다.
- UX-038: finder/owner 메시지 RPC에 전화번호·이메일 패턴 차단을 추가하는 additive migration을 작성했고 클라이언트 검증과 오류 문구를 연결했다. SQL migration은 코드에만 추가되었으며 운영 DB 적용 여부는 확인하지 않았다.
- QR 위치 기록의 소유자 편집/삭제 UI는 `dashboard-item-scans.tsx`에 이미 존재함을 재확인했다. 자동 보존기간 설정/파기 작업은 운영 스케줄과 실제 DB 정책 확인이 필요해 완료로 처리하지 않았다.

### 검증 경계
- 위 변경은 PR #57 브랜치에 반영했으며 main에는 아직 반영되지 않았다.
- Vercel Preview는 최신 커밋 기준 재빌드 중/검증 대기 상태이며, 최종 READY 여부를 다시 확인해야 한다.
- GitHub Actions job 로그 다운로드는 일부 실행에서 404를 반환했다. CI 실패의 구체적인 step 원인은 확인되지 않았으며 통과로 간주하지 않는다.
- 브라우저 실제 조작, iOS/Android 실기기, 스크린리더, 다크모드 시각 회귀, Supabase migration 적용 및 RPC 회귀 테스트는 미수행이다.

### 연결된 Supabase 운영 DB 교차 검증 (프로젝트 ref: qftghkiqjruurggtsduu)
- 프로젝트 상태 `ACTIVE_HEALTHY`, PostgreSQL 17.6.1.
- 적용 migration은 `20261210164048`까지 확인했다. PR 브랜치의 `20261218010000_block_contact_details_in_messages.sql`은 아직 운영 DB에 적용되지 않았다.
- `public.users`에는 플랜/구독 등급 컬럼이 없고 `item_limit`만 존재한다. 현재 분포는 5개 22명, 10개 3명, 50개 1명, 100개 2명, 102개 1명, 200개 2명, 1000개 1명이다. 따라서 5개 이상 한도를 모두 무료 사용자로 간주하거나 일괄 3개로 변경하면 안 된다. 기존 한도는 개별 예외/운영 설정일 수 있어 보존한다.
- `cron.job`에서 활성 작업은 `safetag-auto-reset-recovered-items`(매분), `safetag-edge-rate-limit-cleanup`(30분) 두 개를 확인했다. 스캔 좌표·메시지·조직 보관물의 자동 retention purge job은 확인되지 않았다. 법무/운영이 retention 기간을 확정하기 전에는 임의 기간을 만들어 삭제 작업을 추가하지 않는다.
- Supabase Database Issues: critical 0건. warning에는 SECURITY DEFINER RPC 권한 노출 lint(anon 13개, authenticated 99개), Auth leaked-password protection 비활성, support_tickets 중복 인덱스 1건, public schema의 pg_net 확장이 포함된다. 다수 RPC는 공개 QR/관리자 기능을 위해 의도적으로 노출되고 함수 내부 권한 검사를 사용하므로, 경고 수만 보고 일괄 revoke하지 않는다. 각 함수별 접근 의도와 호출부를 대조해 별도 보안 작업으로 처리한다.
- 휴대전화·서울 유선전화·이메일 정규식은 운영 DB에서 읽기 전용 SQL로 양성 케이스를 확인했다. 이 테스트는 migration 적용/실제 RPC 동작 테스트를 대체하지 않는다.

### 추가 보완 — 홈·QR·조직 공개 페이지
- UX-003/004/016: QR 관리 화면에 QR 링크 복사, 실물 스티커 주문 진입점을 추가하고 홈에서도 주문 화면으로 이동할 수 있도록 했다. 스마트스토어 URL이 미설정이면 기존 주문 안내 화면에서 준비 중 상태를 표시한다.
- UX-008: 홈의 물품 영역은 분실 상태 우선 + 최근 등록 순으로 최대 3개만 표시하고, 전체 관리는 `/items`로 분리했다.
- UX-022: 스캔 위치 역지오코딩 실패 시 좌표를 주소 대신 표시하고, 선택한 기록에서 재시도할 수 있게 했다.
- UX-025: 반환 기록이 없는 조직의 평균 반환 시간 KPI를 0시간 대신 대시(—)로 표시한다.
- UX-026: 조직 QR 재고 CSV는 short code, 유형, 연결 대상, 상태만 내보내며 전체 QR bearer token은 CSV에 포함하지 않는다.
- UX-027: 공간 트리에서 현지화된 유형 배지 옆에 raw enum 값을 중복 노출하지 않는다.
- UX-031: `20261218020000_public_workspace_branding.sql`에서 공개 조직 QR payload에 검증된 primaryColor와 허용된 조직 브랜딩 Storage 경로의 logoUrl을 포함하도록 했다. 조직 공개 QR 화면은 이를 반영한다. migration은 아직 운영 DB에 적용되지 않았다.
- UX-006/015: 개인 목록·QR·습득자·메시지·관리자 표시까지 active 상태를 '등록됨'으로 통일하고 새 카테고리 아이콘을 목록에도 연결했다.

- 추가 DB 확인: `organizations`와 `organization_qr_codes`에는 plan/subscription/limit/quota 컬럼이 없다. 따라서 B2B 플랜별 QR 한도·사용량 UI는 현재 데이터 모델로는 정확히 계산할 수 없다. 현재 확인 가능한 실제 발급 수/활성 수만 표시하며, 플랜·한도 정책이 정해지기 전에는 가짜 한도를 노출하지 않는다.

### 출시 전 미완료 항목 — 외부 결정/검증 의존
- UX-005: 개인 `items.status`의 운영 DB CHECK 제약은 `active/lost/recovered` 세 값이다. B2B lost-and-found 상태는 `found/return_pending` 등을 이미 지원한다. 개인용 '습득 제보/반환 대기' 상태를 추가하려면 상태 전이, 기존 RPC, 알림, 앱 호환성을 포함한 별도 additive migration이 필요하다.
- UX-020: 공개 finder QR 페이지 전체 영문 현지화는 미완료다. 현재 공통 언어 설정만으로 공개 화면 전체가 영어로 전환되지는 않는다.
- UX-021: 익명 finder의 답장 알림 채널(SMS/웹 푸시/이메일)은 provider, consent, endpoint 저장소가 확정되지 않아 구현하지 않았다.
- UX-023: 지도 오버레이/툴팁의 실제 터치 간섭과 모바일 지도 조작은 iOS/Android 실기기 검증이 필요하다.
- UX-024: 자동 보존·파기 기간이 법무/운영에서 확정되지 않았다. 운영 DB에 스캔 위치·메시지·조직 보관물 purge cron은 확인되지 않았으며 임의 삭제 정책을 만들지 않았다.
- UX-033: B2B 조직/QR 테이블에 plan/subscription/quota 필드가 없어 플랜별 사용 한도를 표시할 수 없다. 계약/요금제 모델이 확정되어야 한다.
- UX-037: Lighthouse 성능 측정, 스크린 리더, 키보드, reduced-motion, 실기기 회귀 테스트는 아직 수행되지 않았다.
- UX-038: 메시지 전화번호·이메일 차단은 코드/미적용 migration으로 준비했으나 CAPTCHA/봇 방어 provider는 연결되어 있지 않다.
- UX-039: 학교 전용 모드(학생/교직원 역할, 보호자 동의, 학교 보관 정책, 관리자 책임)는 요구사항과 법적 검토가 선행되어야 한다.
- CI: GitHub Actions `typecheck`/`verify`는 실행 step이 없는 실패 기록과 404 로그 아티팩트를 반환했다. Vercel은 별도 검증 경로로 사용 중이며, Actions runner/권한 상태를 저장소 외부에서 확인해야 한다.

### 최종 자동 검증 결과
- 애플리케이션 소스가 마지막으로 변경된 커밋 `067d8253ff4d5bfde881acf8d2013fdc9bc429c6`의 Vercel Preview는 `READY`다. TypeScript `tsc --noEmit` 통과, Vite production build에서 2,296개 모듈 변환 완료.
- 그 이후 PR head `1be8f7fd58250ab80418b61a19830664692a8264`까지는 audit/QA 문서만 변경했다. 따라서 Preview의 애플리케이션 코드와 PR head의 소스 코드는 동일하다.
- Preview URL: https://safe-tag-v2-safetag-a57d6nym3-safe-tag1.vercel.app
- non-blocking warnings: Browserslist 데이터 6개월 경과, tooltip sourcemap 원본 위치 경고, 기존 생성 CSS selector minify 경고, maintenance dynamic/static import chunk 경고. `index.css`는 수정하지 않았다.
- GitHub Actions `typecheck`/`verify`는 실패 결론이지만 실행 step이 비어 있고 로그 artifact 조회가 404다. Vercel 검증과 별개로 GitHub Actions runner/권한 문제를 해결해야 한다.
