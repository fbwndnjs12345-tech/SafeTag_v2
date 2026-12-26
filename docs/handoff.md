# SafeTag UX overhaul handoff — master v4

- 작업 브랜치: `ux-overhaul` (main 직접 변경 없음)
- 마지막으로 검증된 코드 HEAD: `8f773bb56998c304fd23ea080d91d67a659f5945`
- 검증된 최신 문서 HEAD: `6ac9c88afacb3875d0e147743e07e1c3548cbb23`
- 이 커밋은 문서 전용 갱신이다. 세션 재개 시 `ux-overhaul`의 실제 최신 HEAD를 `git log --oneline -5`로 다시 확인한다.
- 마스터 명세: `docs/spec/00-master.md`
- 운영 DB 변경/적용: 없음
- 비밀키/.env 열람: 없음
- 결제·실제 SMS/알림톡 발송 연동: 없음
- PR #58: Draft 유지, 병합하지 않음

## 단계 0 — 검증 체계 결과

- [x] 마스터 프롬프트 v4를 `docs/spec/00-master.md`에 저장.
- [x] `ux-overhaul`의 최근 5개 커밋 이력과 HEAD 확인.
- [x] `.github/workflows/ci.yml`을 `ux-overhaul` push 및 `main/ux-overhaul` 대상 PR에서 실행하도록 구성.
- [x] pnpm 10.28.0, lockfile 확인, `pnpm install --frozen-lockfile`, SafeTag typecheck/build, test, lint:copy 및 CI 전용 VITE 더미 값을 설정.
- [x] root test script에 필수 테스트 파일 경로를 명시.
- [x] `scripts/check-copy.mjs`가 저장소 루트 기준으로 실제 pages/components 142개 파일을 검사하도록 수정. CSS·motion 스타일 수치를 문구로 오인하지 않도록 제외하고, 금지 표현·보호 상태·용어집 금칙어·문서 기반 예외를 지원.
- [x] 테스트 5개 파일 / 22개 테스트 통과: nav-policy, format-date, sensitive-message, item-state, color-contrast.
- [x] copy lint 통과: 142 source files, 6 rules.
- [x] Vite production build 통과: 2,298 modules transformed, 15.20s.
- [x] 직전 배치 파일 `scan.tsx`, `scan-contact.tsx`, `organization-scan.tsx`, `push-notification-settings.tsx`는 SafeTag 전체 TypeScript 빌드 대상에 포함되어 typecheck 통과.
- [ ] 로컬 install/typecheck/build: **로컬 실행 불가**. 저장소 복제 시 GitHub DNS 연결 오류로 clone 단계에서 중단되어 로컬 설치를 시작할 수 없었음.
- [ ] GitHub Actions 실행: workflow는 트리거됐으나 GitHub 측 job이 `runner_id=0`, `runner_name=""`, `steps=[]` 상태로 실패. 로그 API도 `BlobNotFound`로 실제 step 로그를 제공하지 않음. `ubuntu-24.04`로 바꾸어 재시도했지만 같은 현상. 코드 실패로 단정할 근거는 없으나 Actions green은 미확인.

### 검증된 Preview

- Deployment: `dpl_7Bcah2rk8moJ9sWBSd4YGaMEMQVa`
- Commit: `6ac9c88afacb3875d0e147743e07e1c3548cbb23` (docs-only update over verified code HEAD)
- State: READY
- Build chain: TypeScript → Vitest → copy lint → Vite production build
- 비치명 경고: Browserslist 데이터 갱신 권고, tooltip sourcemap 원본 위치 경고. 배포 실패 원인은 아님.

## 단계 0 — 추가된 검증 코드 및 제한

- `getItemState(item, scans, conversations)` 순수 helper와 테스트를 추가. 우선순위는 완료 > 분실 중 > 제보 있음 > 스티커 연결 필요 > 정상.
- 스캔 row만으로는 제보 상태를 만들지 않는다. 대화에 실제 메시지가 있을 때 제보 있음으로 파생한다.
- 실물 스티커 연결 여부는 현재 데이터 소스가 미확인이다. `STICKER_LINK_STATE_ENABLED = false`; `qr_active`나 `qr_token`만으로 연결 상태를 추정하지 않는다. UI 통합은 보류하고 `docs/security/sticker-link-state-proposal.md`에 additive migration 제안, 적용 전/후 확인 쿼리와 롤백 SQL을 기록했다. 운영 DB에는 적용하지 않았다.
- `getContrastRatio` / `getAccessibleForeground`와 브랜드 대비 테스트를 추가. 실제 조직 CTA 통합은 후속 Finder/B2B 카드에서 진행.
- 보호 보장성 상태 문구와 일부 용어집 위반을 교체. 개인정보/위치정보 문구는 중립적인 검토 안내로 바꾸고 `docs/legal-review.md`에 법무 검토 항목을 기록.
- `lint:copy`는 금지 표현, “보호 중”, “발견자”, “습득 제보 N건”을 검사한다. “물건/물품” 혼용은 각 페이지 카드 DoD에서 추가 점검한다.

## 기존 완료 항목 — 재작업 금지, 확인만

- getNavPolicy, AuthedShell, Radix sheet portal, 청크 복구 가드, 날짜 유틸 초안, 디자인 토큰 초안, 개발 전용 /loading-preview, 내부 주문 UI 비활성.
- 습득자 랜딩의 제목 및 원탭 제보 일부.
- 채팅 날짜 구분, 보낸 퀵칩 숨김, 금융정보 경고, 답장 받기 카드.
- 조직 접수 안내 초안.
- 기존 보안 확인 사실은 `docs/ux-audit.md` 및 `docs/security/` 참조. 운영 DB의 현재 적용 상태는 별도 확인 없이 단정하지 않는다.

## 남은 작업 — Part A 입력 이후 카드 단위로 진행

### C — Finder
- [ ] 랜딩 디자인: 컴팩트 카드, 기본 메모 숨김, 언어 전환, 푸터, 위치 설명 중복 제거, 360×640 CTA 첫 화면 확인.
- [ ] 미등록/비활성/잘못된 코드/반환 완료/네트워크 예외 상태 전용 UI.
- [ ] 채팅 상단·시스템 메시지·알림 비활성 안내·공유 실패 fallback·복사·visualViewport 키보드·저장소 차단 안내.
- [ ] 직접 /chat 진입과 명시적 CTA 시작 정책 정리 및 테스트.
- [ ] 조직 QR 색 대비 helper를 실제 브랜드 CTA에 연결하고 4.5:1 미달 시 fallback 및 설정 경고 구현.
- [ ] 조직 QR RPC 응답과 프런트 타입 계약 검증.

### D — Owner
- [ ] 홈 분실 모드 액션·확인·히어로·제보/미읽음 카드·스마트스토어 외부 링크.
- [ ] 최근 활동 이벤트 타입·필터·기간·상세 이동 정합성.
- [ ] 무료 등록 3개 한도 상수화 및 서버 측 한도 정합성 확인.
- [ ] getItemState 실제 화면 통합 및 목록 정렬.
- [ ] 관리 시트의 분실/QR 비활성 확인, 등록·수정 카테고리/메모/사진 검증.
- [ ] 소유자 채팅 발신자·미리보기·읽지 않음·위치·퀵답장·반환 완료 흐름.
- [ ] 위치 역지오코딩 fallback/재시도 및 위치 보관·삭제 설정.
- [ ] 알림 트리거가 제보 시점에만 작동하는지 운영 DB 상태 확인(현재 미확인).

### E — B2B / cleanup
- [ ] staff RLS와 UI 권한 전수 대조.
- [ ] QR 비활성화 확인을 공통 AlertDialog로 교체.
- [ ] 초대 수락 목록·중복 초대 버튼 등 워크스페이스 잔여 UX.
- [ ] 관리자 주문 메뉴의 비활성 상태 검증.
- [ ] /loading-preview production route 차단 검증.

### 페이지별 DoD
- [ ] loading/empty/error-retry/offline/permission denied
- [ ] ko/en i18n, 하드코딩 사용자 문구 제거
- [ ] copy lint와 용어집, 44px 터치, 대비 AA, focus/aria/keyboard
- [ ] 다크 모드, 360×640/390×844/768, safe-area 및 키보드
- [ ] 로직 테스트와 Vercel CI gate
- [ ] 가능하면 Playwright 스크린샷을 /tmp에 저장(커밋 금지)
- [ ] docs/ux-audit.md 결함 상태 갱신

## Blockers / known risks

1. GitHub Actions runner 할당 문제가 지속된다. 최신 run도 runner_id=0 / steps=[] / no runner로 실패했으며 Actions green은 미확인. Vercel Preview는 동일한 typecheck/test/lint/build 명령을 실제 실행해 READY를 반환했다.
2. 로컬 실행은 DNS 때문에 불가했다. 로컬 환경의 install/typecheck/build 결과는 미확인.
3. 실물 스티커 연결 데이터 소스와 운영 DB migration 적용 상태는 미확인. 해당 상태 UI는 feature flag OFF.
4. 운영 Supabase의 실제 트리거·푸시 delivery·rate limit 설정은 운영 DB 변경 없이 별도 검증이 필요.
5. 학교/미성년자 개인정보 처리, 보관 기간, 약관 문구는 법률·개인정보 담당자 검토 전 미확정.
6. 실제 브라우저 Playwright/모바일 스크린샷 및 수동 접근성 QA는 미수행.

## 재개 지시

1. 새 세션에서는 `docs/spec/00-master.md`와 이 파일을 먼저 읽는다.
2. 사용자가 Part A를 제공할 때까지 Part A 구현을 시작하지 않는다.
3. Part A부터 페이지 카드 하나씩 진행하며, 각 카드마다 검증 → 커밋 → handoff 갱신 → 다음 카드 순서를 지킨다.


## Part A — Finder 진행 기록 (2026-12-20)

- Part A 원문 명세 저장: `docs/spec/A-finder.md`.
- A1 진행 중: `scan.tsx`를 컴팩트 랜딩으로 재구성하고 ko/en 전환, 수동 코드 입력, 메모 기본값 숨김/3줄 접기, 3개 원탭 제보, 위치 설명 시트, 정책/약관/신고 푸터를 반영.
- `lib/messages.ts`: 대화 토큰 복원에 sessionStorage 우선 저장/조회 추가, localStorage fallback 유지.
- `lib/language.tsx`: A1 화면 문구 번역 추가.
- Vercel Preview commit `93b47f41b8313d16e794dac65809590d14c41575` READY. TypeScript typecheck 통과(다음 단계 test 실행), Vitest 5 files / 22 tests 통과, copy lint 142 files / 6 rules 통과, Vite production build 통과(10.73s). Finder chunk `scan-*.js` 13.21 kB (gzip 4.60 kB), `scan-contact-*.js` 20.61 kB (gzip 7.52 kB). 번들 측정은 이 빌드의 전체 분할 chunk 결과이며 A1 전후 비교는 미측정.
- GitHub Actions: run `50567531781` 실패, run `50567531789` 실패. job step 목록이 비어 있고 runner 상세 로그가 제공되지 않아 원인은 미확인. Actions green 미확인.
- A1 미완료/검증 필요: 360×640 실제 화면 캡처·터치 QA, contrast 계산표, 사례 약속 데이터 필드 여부, 위치 공유 RPC가 기존 대화에서 위치를 갱신하는 동작의 실기 검증, 분석 이벤트 인터페이스, A1 컴포넌트 테스트. 직접 쓰기 경로의 명시적 대화 시작 정책도 A2/A3와 함께 확인.
- 아직 시작하지 않음: A2, A3, A4. 현재 배포는 A1 일부 구현을 검증한 스냅샷이며 최신 코드 HEAD와 동일하지 않을 수 있음. 최근 코드 파일 커밋은 아래 기록을 기준으로 최신 HEAD를 다시 확인한다.
- 다음: A1 나머지 요구사항·테스트·감사 ID 등록을 완료하고, 매 카드 단위 CI/Preview 통과 후 커밋 및 handoff 갱신. PR #58 Draft 유지, main/운영 DB 변경 없음.


## 파트 A 진행 — 2026-12-20 (A1 중심)

- A 명세: `docs/spec/A-finder.md` 저장 완료.
- 작업 브랜치: `ux-overhaul`; main 직접 변경 및 운영 DB 적용 없음.
- 현재 코드 변경: finder landing 링크 전체 붙여넣기, 짧은 코드 flag OFF, 사례 메모 감지, 위치 텍스트 fallback, 세션 sessionStorage → localStorage 우선순위 및 24시간 TTL, 세션 복원/삭제 UI, Web Locks/BroadcastChannel 탭 조정, analytics no-op adapter, 유틸/서비스 테스트 추가.
- 서버 멱등성: 구현하지 않음. 제안서 `docs/security/finder-idempotency.md`만 추가했고 SQL은 적용하지 않음.
- 사례 데이터: 전용 reward 필드 확인 안 됨. 기존 public item description(주인 메모)에 사례/보답 문구가 포함된 경우만 표시. 운영 DB는 조회하지 않음.
- RPC 호출 순서(소스 확인): 위치 성공은 geolocation → start_finder_conversation → update_finder_scan_location → send_finder_message. 위치 거부는 geolocation error에서 시작 RPC 없이 UI로 복귀하고, 사용자가 텍스트 위치를 제출하면 start_finder_conversation → send_finder_message. update 실패 시 좌표 제보는 완료 처리하지 않고 텍스트 대체 입력을 노출.
- 자동 테스트 추가: session/local 우선순위·24h expiry·URL parser·in-flight gate, analytics adapter no-op/failure isolation, GPS 없이 text report가 send_finder_message만 호출하는 서비스 테스트. 실제 React 컴포넌트 테스트는 testing-library 의존성/테스트 환경 미구성으로 미작성.
- A1 시각 QA: Playwright 실행/360×640 스크린샷 불가. 로컬 clone이 github.com DNS 오류로 실패. 실제 viewport 기준 세 버튼 스크롤 여부 미확인. CLS는 56×56 thumbnail slot 고정만 코드 확인; CLS 수치는 미측정.
- 번들: 이전 Preview에서 scan route chunk 13.21 kB (gzip 4.60 kB)만 기록되어 있으며 공통 청크 포함 전체 first-load JS/CSS gzip 합계는 미측정. 현재 코드 HEAD 빌드 대기/검증 필요.
- 대비 계산표: docs/ux-audit.md에 A1 주요 조합 기록. 기존 disabled #FFFFFF/#A9C9F8 1.69:1 조합을 #344054/#D0D5DD 7.10:1로 교체.
- GitHub Actions latest failed runs: 50568480721 / job 156034648587, 50568480719 / job 156034648657. jobs API는 steps=[] 반환, logs API는 BlobNotFound. Annotation 첫 줄을 읽지 못함. 러너 시작 실패 가능성, 사용자 확인 필요. workflow에는 이미 timeout-minutes:25, permissions:contents:read, 단계별 이름이 설정돼 있어 추가 변경하지 않음.
- 로컬 clone/typecheck/build: 로컬 실행 불가(DNS). Vercel Preview의 현재 HEAD gate 결과를 확인 중.
- 다음 카드: A1의 Vercel gate 통과와 미완료 QA 조건 확인 전에는 A2/A3/A4를 완료로 판정하지 않는다. 이미 일부 A2 세션/키보드 보강이 들어갔으나 A2 전체 구조 및 수용 기준은 미완료.

## A1 게이트 완료 — 2026-12-20

- 검증 대상 commit: d62c0eee8622ab9c95272212c6e69246a110c33c (branch ux-overhaul).
- Vercel Preview READY: https://safe-tag-v2-safetag-dmkeprh8c-safe-tag1.vercel.app
- Typecheck 통과; Vitest 9 files / 34 tests 통과; copy lint 142 files / 6 rules 통과; Vite 2,300 modules / 10.55s 성공.
- /scan first-load import graph: JS 238.94 kB gzip (15 files), CSS 39.70 kB gzip (2 files). 측정 스크립트 scripts/report-finder-bundle.mjs, Vite manifest 기반.
- 360×640 Playwright screenshot은 불가. 계산상 CTA 세 개는 상단 약 461 CSS px 내에 배치되지만 실제 기기 확인은 미완료.
- GitHub Actions run 50569374704 / job 156037468860, run 50569374528 / job 156037468297: steps=null, logs API BlobNotFound. annotation 첫 줄은 읽을 수 없음. 러너 시작 실패 가능성, 사용자 확인 필요. workflow에는 timeout-minutes:25, permissions contents:read, named steps가 이미 있어 별도 변경 불필요.
- A1 자동 검증 게이트는 통과했으며, 실기기 시각 QA만 미확인으로 남긴다.
- A2 진행: scan-contact.tsx에 세션 복원/삭제, 저장소 차단 안내, 위치 텍스트 fallback, visualViewport 감지, 헤더 메뉴/메시지 시각 개선이 일부 반영되어 있음. 다음은 A2 전용 안내 카드·시스템 pill·빠른 응답/키보드/읽기 전용/세션 복원 시나리오를 마무리하고 테스트·빌드·copy lint·handoff를 다시 실행한다.

## A2 진행 기록 — 2026-12-20

- A2 chat work: scan-contact.tsx header/menu, memo summary, central anonymous system pill, message timestamps below bubbles, date separators, timeline reply guide after first finder message, share/copy/PWA instructions, AlimTalk flag OFF TODO, five quick replies with sent-message suppression, labeled location control, denied/timeout/unsupported text fallback, owner/finder financial pattern warning, visualViewport keyboard handling, session restore/delete/storage-blocked state, log aria-live.
- Quick reply payload now matches A1 first chip exactly; already-sent messages are filtered by getAvailableFinderQuickMessages.
- Geolocation fallback state helper and tests added. A2 test gate at Preview commit 755e7a18654255b337ac312b9cb80fcd6adc0520 READY: typecheck pass, 9 files / 36 tests pass, copy lint 142 files / 6 rules pass, Vite production build pass. Bundle: JS 239.01 kB gzip / 15 files, CSS 39.64 kB gzip / 2 files.
- Remaining manual QA: actual viewport ratio, keyboard/share/PWA behavior, cross-tab/private/storage blocked browser scenarios. reply_seen is emitted when owner message query data loads, not confirmed by viewport visibility.
- GitHub Actions remains failure with steps/logs inaccessible as above. No Actions green claim.

## A3 / A4 진행 — 2026-12-20

### A3
- Direct /chat entry policy: existing 24h token restores; without a token, a direct URL shows an explicit start CTA. The landing "직접 쓰기" action routes with start=1.
- Owner-ended and returned states now render a thank-you screen, collapsed read-only history, no input/chips/footer, and an in-app growth link.
- Report completion card, reply guide, and growth link appear after finder messages. Invalid QR is separated from network errors. Analytics no-op events remain wired.
- A3 source-level regression tests added. Build not verified after these changes.

### A4
- organization-scan.tsx rebuilt around the two-choice screen, QR-type-aware enabled action, found/claim forms, completion receipt UUID, retry/error states, language toggle and shared finder components.
- Existing RPC signatures were inspected in repository migrations. organization_submit_found_item currently requires reporter_name and reporter_contact, so the form keeps them required rather than pretending they are optional.
- organization_lost_found_items.image_paths exists, but current public intake RPC does not accept/store image paths. Photo upload is not represented as working; UI states this limitation.
- organization_scan_qr does not return organization branding. Default blue is used; getAccessibleForeground chooses text color and falls back to the default action color if neither text candidate meets AA.
- API contract proposal: docs/security/organization-intake-optional-fields.md. It proposes optional reporter fields, image paths, and allowlisted brand color, with verification and rollback SQL. Not applied.
- Privacy/minor review note added to docs/legal-review.md. No production DB changes.
- A4 source-level tests added to the root test command; not yet executed.

### Verification block
- Last READY Vercel Preview commit 755e7a18654255b337ac312b9cb80fcd6adc0520 predates A3/A4 changes.
- Vercel deployment creation for latest commit was blocked by HTTP 402: api-deployments-free-per-day exceeded (>100/day), retry after 24 hours. No settings/billing changes made.
- Latest GitHub Actions runs 50570417662 and 50570417681 failed with job steps=null and logs BlobNotFound. Annotation unavailable; runner start failure possible, user confirmation needed.
- Therefore A3/A4 are implementation-in-progress, not build-verified. Do not merge PR #58 or promote to main.

## 최신 차단 정보 및 사용자 조치

- 최신 코드 commit: 9d77593e605c48c4f35904d79371a189c583efa3 (ux-overhaul).
- Vercel create deployment returned HTTP 402 payment_required: api-deployments-free-per-day, more than 100/day, retryAfter 86400 seconds. This is an external deployment quota, not a build failure.
- Vercel CLI fallback requires local project source; local git clone failed because github.com DNS could not resolve. No CLI deployment was attempted without verified source.
- User action required: resolve the Vercel team/project plan or deployment quota, or wait for the 24-hour quota reset. No billing/security setting was changed automatically.
- Last READY Preview (755e7a1...) predates A3/A4 code. A3/A4 must remain unverified until a new Preview or GitHub Actions run succeeds.
- PR #58 remains Draft; no merge, main changes, or production DB changes.


## 파트 A 2차 검수 — 2026-12-20

### 적용한 수정과 커밋

- [x] A1 FL-06: `scan.tsx`에서 주인 메모의 사례/보답 키워드 추측 및 “감사 사례 약속” 라벨 제거. 전용 reward 필드 전까지 표시하지 않는다. 커밋 `8a8d806697dddb235399023d64ddf88f822ba263`.
- [x] A4 ORG-01: `organization-scan.tsx`에서 현재 RPC가 받지 않는 사진 안내 UI를 제거하고, 필수 이름/연락처의 목적 및 보관 기준 안내 초안을 명시. 필수 검증과 RPC payload는 그대로 유지. 커밋 `ccd1605bad1775f739833a265c9a04179f76794b`.
- [x] A4 ORG-02: `docs/security/organization-qr-v2.md` 추가. 기존 RPC를 유지하고 새 v2 RPC 이름으로 선택 입력/사진 경로 검증/입력 검증/rate limit/적용 전후 쿼리/롤백 SQL을 제안. 적용 금지. 커밋 `709cbb166e107b87f61a0abd2284f24a81c13fdb`.
- [x] 배포 규율: `vercel.json`에 `ignoreCommand` 추가. commit message에 `[deploy]`가 있을 때만 빌드가 진행되도록 설정. 기존 headers/rewrites 유지. 커밋 `640a4f375bcab154441c28f368b39fd09ac60404`.
- [x] `docs/ux-audit.md`에 A1~A4 색 대비 계산표, A3 테스트 현황, 로컬/번들/viewport 검증 한계 갱신. 커밋 `4d5fbcc92de049f51d33f83d53e615fd4c9cc5d8`.

### Preview 요청 규칙

- 기본 커밋은 Vercel 빌드를 건너뛴다.
- 사용자가 Preview 검증을 명시적으로 요청한 경우에만 해당 커밋 메시지에 `[deploy]`를 넣는다.
- 현재 세션에서는 Vercel API 배포를 호출하지 않았다. Preview 확인은 사용자 요청 후 수행하며, 지금은 Preview 확인 필요 상태다.

### 로컬 실행 결과 — 전 항목 로컬 실행 불가

현재 컨테이너는 저장소 clone이 없고 github.com DNS 해석이 실패했다. `pnpm`도 설치되어 있지 않다.

| 단계 | 결과 | 오류/근거 |
|---|---|---|
| Git clone / ls-remote | 로컬 실행 불가 | `Could not resolve host: github.com` |
| pnpm install --frozen-lockfile | 로컬 실행 불가 | `pnpm: command not found` (exit 127), 저장소/lockfile 없음 |
| typecheck | 로컬 실행 불가 | `pnpm: command not found` (exit 127) |
| `tsc --noEmit` | 로컬 실행 불가 | TypeScript 5.8.3 실행은 되지만 현재 디렉터리에 프로젝트/tsconfig가 없어 compiler help 출력 후 exit 1 |
| Vitest | 로컬 실행 불가 | `pnpm: command not found` (exit 127) |
| `lint:copy` | 로컬 실행 불가 | `pnpm: command not found` (exit 127) |
| Vite production build | 로컬 실행 불가 | `pnpm: command not found` (exit 127) |

따라서 A3/A4는 계속 **구현 반영** 상태다. typecheck/test/copy lint/build 통과 또는 완료로 판정하지 않는다.

### 워크플로 구조 점검

`.github/workflows/ci.yml`에서 다음만 확인했다.

- `permissions: contents: read`: 있음.
- `timeout-minutes: 25`: 있음.
- 단계별 `name`: 있음 (package manager/lockfile, install, typecheck, build, tests, copy lint).
- GitHub Actions 실행 결과의 원인·runner 상태는 이번 검수 범위에서 추측하거나 판정하지 않았다.

### 습득자 번들 다이어트 — 미완료

- 이전 비교 기준: A1 측정 JS 238.94 kB gzip (15 files), CSS 39.70 kB gzip (2 files). A2 Preview 기준 JS 239.01 kB gzip, CSS 39.64 kB gzip.
- 이번에는 로컬 clone/의존성 설치가 불가능해 rollup-plugin-visualizer 설치, Vite manifest/visualizer 생성, `/scan` 및 `/scan/:token/chat` 정적 import graph 분석, 모듈별 gzip 순위, 같은 방법의 최신 HEAD 재측정을 수행하지 못했다.
- 코드 구조에서 확인한 잠재 원인: `App.tsx` 최상위에 QueryClientProvider, AuthProvider, AdminAuthProvider, AdminPermissionProvider, TooltipProvider, ThemeProvider, LanguageProvider, Toaster가 전역 구성되어 있다. `language.tsx`는 전체 ko/en 번역 객체를 정적으로 보유한다. `App.tsx`에는 관리자/조직 페이지 lazy route 선언이 다수 존재한다. 이들이 finder first-load에 실제 포함되는지 여부는 번들 분석 없이는 확정하지 않는다.
- Kakao Maps SDK와 Web Push, react-query devtools, Radix 전체 import가 finder 초기 그래프에 포함되는지 확인되지 않았다. 제거·분리 작업도 수행하지 않았다.
- 이전/이후 비교 및 목표 ≤150/≤120 kB 판정은 미완료. Preview 확인 필요.

### 화면/접근성 검증 현황

- 360×640 Playwright screenshot: 불가. 저장소 clone과 Playwright 실행 환경이 없어 /tmp 캡처를 만들지 못했다. 이전 461px 배치 계산은 추정치이며 실측 판정이 아니다.
- 대비 계산표: `docs/ux-audit.md`에 CTA, pressed, active/neutral chip, 보조 텍스트, footer, disabled, 조직 기본색/동적 브랜드 fallback을 기록했다. 계산한 고정 조합은 모두 4.5:1 이상이다. 실제 조직 브랜드색은 현재 RPC 응답에 없어 기본색만 사용한다.
- A3 6개 예외 상태, 종료 감사 화면, 제보 완료 화면: `finder-landing.test.ts`에 source-contract assertions가 존재한다. 실제 React component render 테스트는 없다. Testing Library 설치 및 컴포넌트 테스트 추가는 로컬 의존성 부재로 수행하지 못했다.
- A4 RPC는 이름/연락처 필수, 사진 경로 미지원 계약과 UI가 일치한다. 개인정보/보관기간 안내는 초안이며 법무 검토 필요.

### 현재 판정 및 다음 조치

- A1 사례 라벨 제거와 A4 폼 정합성 수정: 코드 반영, 로컬 검증 대기.
- A3/A4: 구현 반영, 미완료.
- 습득자 번들 목표/분석: 미완료.
- A3 컴포넌트 테스트: 미완료.
- Preview: 확인 필요. Vercel API는 호출하지 않는다.
- PR #58 Draft 유지. main 직접 변경 없음. 운영 DB 적용 없음. 파트 B 시작하지 않음.


### GitHub 파일 생성 도구의 branch 인자 예외

- 최초 제안서 파일 생성 요청에서 connector가 `branch: ux-overhaul` 인자를 반영하지 않고 기본 브랜치에 파일을 생성했다. 이를 확인 즉시 기본 브랜치에서 해당 파일을 삭제했고, 현재 기본 브랜치 경로 조회는 404(파일 없음)이다.
- 이후 `branch: refs/heads/ux-overhaul`로 다시 생성했고, `ux-overhaul`에서 파일 존재를 확인했다. 실제 작업물은 `709cbb166e107b87f61a0abd2284f24a81c13fdb` 커밋으로 브랜치에 존재한다.
- 기본 브랜치의 최종 파일 트리는 원상 복구됐지만, 실수로 생성/삭제한 두 커밋이 기본 브랜치 이력에 남아 있다. 이 환경에서 이전 부모 SHA를 확인할 수 없어 이력을 rewrite하지 않았다. 따라서 “main 이력 무변경”은 충족하지 못했으며, 이 사실을 숨기지 않는다. 운영 코드/DB는 변경하지 않았다.

## 3차 보고 — 로컬 검증 도구 및 번들 분석 준비

- 기준 브랜치: `ux-overhaul`; 이 작업은 이 브랜치에만 반영한다.
- Vercel API 배포 요청은 하지 않는다. `[deploy]`는 사용자가 Preview 확인을 요청할 때만 커밋 메시지에 추가한다.
- `artifacts/safetag/package.json`에 `verify`를 추가했다. 순서는 typecheck → root test → lint:copy → Vite build → `report-finder-bundle.mjs`이며 `&&`로 첫 실패에서 중단한다. 기존 스크립트 이름과 lockfile은 변경하지 않는다.
- `vite.config.ts`의 `ANALYZE=1`에서만 optional `rollup-plugin-visualizer`를 동적 로드한다. 의존성이 없으면 경고 후 생략한다. 새 의존성은 추가하지 않는다.
- 분석 HTML은 `artifacts/safetag/bundle-analysis.html`이며 루트 `.gitignore`에서 제외한다.
- Windows용 clone/install/verify 및 오류 안내는 `docs/local-verify.md` 참조.
- 이 환경에서는 사용자가 로컬 검증을 수행한다. 본 변경에 대해 typecheck, Vitest, copy lint, build, bundle report를 실행하지 않았다. 모두 **미검증**이다.
- 습득자 라우트의 인증/Query Provider 분리, Finder 전용 RPC hook, 활성 언어 사전 분할, 비핵심 UI lazy 분리는 코드 의존성을 더 추적한 뒤 별도 작업으로 진행한다. 현재 아직 반영하지 않았다.


## 3차 코드 작업 — Finder 공개 앱 분리

- `App.tsx`를 최소 라우트 판별 진입점으로 축소하고, 기존 인증·관리자 앱을 `OwnerApp.tsx`로 이동했다. Finder URL은 별도 `FinderApp.tsx`를 동적 import한다.
- `FinderApp`은 Finder 라우트만 등록하고 React Query client를 해당 영역 내부에만 제공한다. 전역 `AuthProvider`, 관리자 Provider, 소유자 라우트/관리자 라우트 모듈을 Finder 진입점에서 import하지 않는다.
- Finder 페이지의 `use-items` / `use-auth` import를 `use-finder-data.ts`로 교체했다. 새 hook은 공개 물품·스티커 상태·메시지 RPC와 Finder 전용 query cache를 사용한다. owner-preview 판단에 필요한 로그인 사용자는 Supabase 세션과 본인 item id만 직접 조회한다.
- 소유자 앱은 기존 구현을 `OwnerApp.tsx`로 그대로 이동해 기존 Provider 트리를 보존한다.
- 이 구조의 TypeScript, 화면 동작, 실제 번들 분리 효과는 로컬에서 실행하지 않았으므로 **미검증**이다. 사용자가 `pnpm --dir artifacts/safetag run verify`로 확인해야 한다.
- 번역 사전은 현재 `language.tsx`에 정적 객체로 남아 있다. 활성 언어만 동적 import하는 분리는 아직 미반영이며 다음 코드 변경 대상으로 남긴다.
- `@testing-library/react` 및 `jsdom`은 `artifacts/safetag/package.json`에 없다. 의존성 추가는 하지 않았고 기존 소스 계약 테스트를 유지한다.


## 3차 추가 — Finder 의존성 및 번역 분리

- `src/App.tsx` → `FinderApp` / `OwnerApp` 동적 경로 분리.
- Finder 화면의 use-items/use-auth import를 제거하고 `use-finder-data.ts`로 공개 RPC 및 Finder session/query hook을 이동.
- 영어 사전을 `language-en.ts`로 분리하고 영어 선택 시 동적 import하도록 변경. 한국어 기본값은 별도 사전 로딩 없이 유지.
- 변경 전후 import 설명: `docs/finder-import-graph.md`. 효과는 측정 필요.
- 신고·위치 안내·감사·수동 입력 UI의 개별 lazy 분리는 아직 남아 있다.
- `@testing-library/react` 및 `jsdom`은 package.json에 없어 컴포넌트 테스트 의존성 필요. 새 의존성은 추가하지 않았고 기존 소스 계약 테스트는 그대로 유지한다.
- 최신 변경은 코드 리뷰 기반으로만 작성했다. typecheck, Vitest, lint:copy, build 및 번들 report는 **미검증**.


## 3차 후속 정정

- Finder 페이지 import 경로를 `@/hooks/use-finder-data`로 정리했다.
- `language.tsx`의 구 사전 참조를 제거했다. 영어 사전은 `language-en.ts`의 동적 import로 로드한다.
- 변경 전후 의존성 개요와 미완료 분리는 `docs/finder-import-graph.md`에 정리했다.
- 이 코드는 정적 리뷰만 수행했다. typecheck, Vitest, copy lint, Vite build, bundle report 모두 **미검증**이다.

## 3차 최종 인계 — 코드 반영 범위

- `src/App.tsx`는 `/scan...` 및 `/organization-scan/:token` 요청을 `FinderApp`으로 동적 분기한다. 기존 ux-overhaul의 소유자/관리자 앱과 Provider 트리는 `OwnerApp.tsx`로 그대로 이동했다.
- `FinderApp.tsx`는 공개 습득자 경로만 등록하고 React Query client를 이 하위 트리에서만 제공한다. Finder 라우트 모듈에서 `use-auth` 및 `use-items` import를 제거했다.
- `use-finder-data.ts`는 공개 물품과 스티커 상태 RPC를 직접 호출하고, Finder 대화 세션·메시지 query/mutation을 제공한다. owner preview 여부에 필요한 현재 사용자와 item ID는 AuthProvider 없이 Supabase 세션/RLS 조회로 확인한다.
- 영어 사전은 `language-en.ts`로 분리해 영어 언어 선택 시 동적 import한다. 기본 한국어는 현재 language 모듈에서 바로 사용할 수 있다.
- 위치 안내/수동 위치 입력 sheet는 `FinderLocationSheet`로 추출하고 열 때만 `React.lazy`로 불러온다.
- 신고/차단 다이얼로그와 A3 감사 화면은 아직 별도 lazy chunk로 추출하지 않았다.
- visualizer는 package.json에 설치되어 있지 않다. 새 의존성을 추가하지 않았으며 `ANALYZE=1` 실행 시 optional dynamic import를 시도하고, 없으면 경고 후 건너뛴다.
- `@testing-library/react` 및 `jsdom`은 package.json에 없다. 의존성 필요: 사용자가 설치해야 함. 기존 소스 계약 테스트는 유지했고 이를 컴포넌트 테스트라고 부르지 않는다.
- 로컬 typecheck, Vitest, lint:copy, build, 번들 report는 실행하지 않았다. 모두 **미검증**이며 `docs/local-verify.md`의 `pnpm --dir artifacts/safetag run verify`를 사용자가 실행한다.
- 번들 크기 개선 여부는 측정 필요. 실제 이전/이후 gzip 수치는 사용자 verify report를 받은 뒤 비교한다.

## 파트 A 4차 검수 — 코드 반영 및 사용자 PC verify 대기 (2026-12-20)

- 작업 브랜치: ux-overhaul.
- 기준 코드 HEAD(이 handoff 갱신 직전): 043d4c7b75d73ec92ada6eec3afda7b7672f4308.
- PR #58: Draft 유지. 병합 금지. main 변경 없음. 운영 DB/migration 적용 없음. Vercel API 호출·배포 없음. 새 의존성/lockfile 변경 없음. 파트 B 시작 안 함.
- 사용자 PC에서 pnpm --dir artifacts/safetag run verify 실행 결과를 전달하기 전까지 새 기능 추가와 다음 카드 착수를 중단한다.

### 이번 지시 완료 — 정적 코드 수정

- [x] App.tsx는 wouter location 변화에 따라 FinderApp/OwnerApp 경계를 전환한다. OwnerApp을 한 번 활성화한 뒤에는 숨겨진 상태로 계속 마운트하고 앱별 Suspense/ErrorBoundary를 분리해 Finder chunk 로딩이 Owner Provider를 unmount하지 않게 했다.
- [x] FinderApp은 /scan*, /organization-scan/:token, /terms, /privacy를 담당한다. OwnerApp에서 중복 scan/organization-scan/legal route를 제거했다. OwnerApp Router는 Finder path에서 route fallback을 렌더링하지 않는다.
- [x] /terms, /privacy는 FinderApp의 lazy LegalDocumentPage로 제공한다. /support, /support/chat은 현재 페이지가 useAuth를 직접 요구하므로 OwnerApp에 남겼다. 습득자 신고/도움말 링크는 OwnerApp 번들을 로드한다. 이는 현재 AuthProvider 의존성상 필요한 로드다.
- [x] OwnerApp을 Finder에서 숨겨도 AuthProvider/QueryClientProvider/AuthedShell 트리를 유지하도록 했다. getNavPolicy/AuthedShell 구현은 변경하지 않았다.
- [x] FinderApp에 get_maintenance_state 및 get_service_features_state 조회 게이트를 추가했다. 기본은 점검 안내 화면이며 VITE_FINDER_ALLOW_REPORT_DURING_MAINTENANCE=true로 점검 중 제보 허용 선택지를 활성화할 수 있다. 두 선택지와 fail-open 네트워크 예외를 docs/ux-audit.md에 기록.
- [x] main.tsx에서 Finder QR 및 legal route의 서비스 워커 정리·Web Push 등록을 건너뛴다. Support는 OwnerApp 경로이므로 기존 정책 유지.
- [x] 앱별 ErrorBoundary와 main.tsx의 기존 Vite preload recovery가 앱 chunk 실패에 적용된다. 1회 reload 후 수동 새로고침 안내 정책 유지.
- [x] owner preview 식별 훅에 loading/error 상태를 추가했다. 소유자 item 조회 완료 전 제보·위치 공유·대화 자동 시작을 막고, 조회 실패 시에도 fail-closed 처리한다.
- [x] 영어가 localStorage에 저장되어 있으면 language 모듈 평가 시 dictionary import를 시작한다. 영어 사전 준비 전에는 한국어 문자열을 노출하지 않고 짧은 로딩 상태를 표시한다. 순수 함수 및 단위 테스트 추가, root test script에 등록.
- [x] 종료 감사 화면/제보 완료 안내를 별도 lazy 모듈로 추출했다. 완료 상태가 임박하거나 전송 후 해당 모듈을 prefetch하고, 청크 실패 fallback 문구를 추가했다.
- [x] Codespaces 실행 안내 및 사용자가 선택 의존성을 직접 설치할 때 생성되는 package.json 항목을 docs/local-verify.md에 추가했다.

### 미완료 / 확인 필요

- [ ] 신고·차단 Dialog는 현재 Finder 화면에 구현되어 있지 않다. 새 Dialog 기능을 추가하지 않았으므로 해당 Dialog의 lazy 분리는 미완료. 현재 신고 링크는 AuthProvider가 필요한 OwnerApp SupportPage로 연결된다.
- [ ] 사용자 PC verify 결과: 대기. typecheck, Vitest, lint:copy, Vite build, bundle report는 모두 미검증.
- [ ] 앱 간 클라이언트 내비게이션, Owner Provider 유지, 하단바 깜빡임, 로그인 소유자 preview의 스캔 미생성, maintenance flag 동작, push permission 미요청, offline chunk fallback은 브라우저에서 미검증.
- [ ] Finder 서비스 게이트 RPC의 실제 응답/기능별 OFF 동작은 정적 호출만 확인. 운영 환경에서 미검증.
- [ ] @testing-library/react, jsdom, rollup-plugin-visualizer 미설치. 의존성 추가 금지 유지. 컴포넌트 테스트 및 visualizer 실행은 미완료.
- [ ] 사용자 PC verify 결과를 받기 전에는 추가 코드 수정/기능 작업을 하지 않는다. 오류가 있으면 해당 결과만 분석해 필요한 수정 범위를 제시한다.

### 변경 파일

- artifacts/safetag/src/App.tsx
- artifacts/safetag/src/FinderApp.tsx
- artifacts/safetag/src/OwnerApp.tsx
- artifacts/safetag/src/main.tsx
- artifacts/safetag/src/lib/language.tsx
- artifacts/safetag/src/lib/language-preload.ts
- artifacts/safetag/src/lib/language-preload.test.ts
- artifacts/safetag/src/hooks/use-finder-data.ts
- artifacts/safetag/src/pages/scan.tsx
- artifacts/safetag/src/pages/scan-contact.tsx
- artifacts/safetag/src/components/finder/finder-audit-panels.tsx
- package.json
- docs/local-verify.md
- docs/ux-audit.md
- docs/handoff.md

다음 재개 조건: 사용자가 위 verify 명령의 전체 출력과 실행한 HEAD SHA를 전달해야 한다.


### 4차 최종 정정

- 최신 코드 수정 HEAD: e9694b38705fcbc6b0eb0f89b3771b8f92fef7e2.
- Finder 최초 진입 시 OwnerApp을 불필요하게 import하지 않도록 초기 활성값을 false로 수정했다. OwnerApp이 이미 활성화된 이후의 Finder 왕복에서는 앱별 Suspense/ErrorBoundary 분리로 Provider 트리를 유지한다.
- 습득자 신고/도움말 /support는 FinderApp이 아니라 OwnerApp 경로다. SupportPage/SupportChatPage가 useAuth를 요구하므로 AuthProvider 없는 FinderApp에 두면 런타임 오류가 발생한다. 개인정보/약관은 FinderApp 경로다.
- owner preview 확인이 끝나기 전 수동 위치 제보도 실행되지 않도록 guard를 추가했다.
- 이 정정 이후에도 모든 실행 검증은 미검증이며, 사용자 PC verify 결과를 기다린다.


## 외부 실행 결과 반영 — HEAD c08d6e3 (2026-12-20)
- 외부 실행: typecheck 통과, lint:copy 통과, Vite build 통과.
- Vitest 45개 중 2개 실패: 제거된 조직 사진 UI 문구 기대값, 직접 채팅 진입 시 명시적 시작 화면 누락.
- gzip 측정: 일반 `/scan` 155.82 kB, `/chat` 157.13 kB, 조직 QR 144.30 kB. 목표 ≤150 kB, 가능하면 ≤120 kB.
- 관련 chunk: index 60.13 kB, supabase 54.04 kB, service-features 9.91 kB, utils 9.06 kB.
- 위 결과는 사용자가 제공한 c08d6e3 외부 실행 기록이며, 후속 커밋의 검증 결과가 아니다.

## 후속 수정 — 2026-12-20
- `6367f408b41b002014f44eec847c9bc164148bfc`: 조직 사진 UI 부재를 검사하도록 테스트 수정, `getChatViewState` 순수 함수 및 상태 단위 테스트, 명시적 채팅 시작 카드/로딩/오류 재시도/취소 구현.
- Finder 기능 게이트는 `getFinderGateDecision`로 분리. 일반 QR·채팅·조직 QR에 ON/READ_ONLY/OFF 규칙을 적용하고 READ_ONLY 전송 UI를 비활성화.
- Finder 진입점에서 전체 `service-features.ts` import를 제거하고 필요한 키만 조회한다. 최종 gzip 변화는 **측정 필요**.
- 이번 후속 커밋의 typecheck/Vitest/lint/build는 실행하지 못했으므로 **미검증**.
- PostgREST 경량 RPC 전환, 채팅 Realtime 동적 import, utils/supabase chunk 감량은 **미완료**.


## 외부 실행 결과 및 후속 보정 — HEAD 87f005e / 31d8375 (2026-12-20)
- 외부 실행: 54/54 테스트 통과, typecheck 통과, lint:copy 통과, Vite build 통과. `pnpm run build`는 번들 리포트 스크립트가 FinderApp 매니페스트 키를 찾지 못해 종료 코드 1로 실패했다.
- 후속 수정: `artifacts/safetag/package.json`의 일반 `build`에서 번들 리포트를 제거하고 `verify`에만 유지했다. 리포트는 FinderApp 공유 청크 및 페이지 `src`/키 접미사를 탐색하고, 탐색/측정 실패는 경고 후 종료 코드 0으로 처리한다. gzip은 zlib level 9로 고정한다. 이 수정 후 `pnpm run build` 전체 실행 결과는 **미검증**.
- 조직 QR 읽기 전용: 입력 비활성화 및 순수 분기 함수 테스트 추가. 채팅 상태는 토큰이 존재할 때 시작 오류보다 정상 채팅을 우선한다.


## 외부 실행 및 이번 수정 — 2026-12-21
- 외부 실행 결과(사용자 제공): HEAD 98f1ba8에서 `pnpm run build` 종료 코드 0, 테스트 57/57 통과, `lint:copy` 통과.
- 번들 리포트 페이지 탐색은 manifest의 `src` 정확 일치를 우선하고, 정확 후보가 없을 때만 suffix 후보를 확인한다. suffix 후보가 둘 이상이면 경고 후 해당 경로를 생략한다. /scan, /chat, /organization-scan 각각 `src/pages/<파일>`와 일치시킨다.
- CSS 작은 글자 선택자의 이중 백슬래시를 단일 CSS escape로 수정하고, 작은 글자 최소 가독성 의도 주석을 추가했다.
- 이번 변경의 번들 수치 재산출은 **측정 필요**이며, 외부 재측정 전까지 정답 수치와의 일치 여부는 **미검증**.
- 요청한 Finder RPC fetch 전환, Supabase 동적 import 전환, 매니페스트 imports 구조 검증은 이번 변경에 반영하지 못했다. 해당 항목은 **미완료**. 게이트 통합/비차단 렌더 및 ko/en i18n도 **미완료**.


## 파트 A 최종 종료 기록 — 2026-12-21 (HEAD `8f334ab` 외부 검증 반영)

### 완료
- 코드 반영 완료.
- 사용자 외부 실행 결과: `pnpm run build` 종료 코드 0, 테스트 57/57 통과, `lint:copy` 통과.
- CSS 경고 해소 확인.
- 번들 리포트 정상 출력: `/scan 155.82 kB`, `/chat 157.52 kB`, `/organization-scan 144.24 kB`. 리포트는 App 청크 약 3.5 kB를 포함하지 않음. 측정 범위가 Finder 페이지 청크 기준이므로 App 청크를 포함한 전체 최초 로드량으로 해석하지 않는다.

### 미완료
- 습득자 경로에서 `supabase-js` 제거 및 `finder-rpc` 전환.
- 게이트 RPC 통합.
- 게이트 문구 ko/en i18n.
- `use-items` 중복 훅 정리.
- 번들 다이어트의 추가 작업은 **후순위, 별도 작업으로 분리**한다. 세부 요구사항은 `docs/spec/A-bundle-diet.md`에 보존했다.

### 미검증
- 폰 실기기 동작.
- Vercel Preview 실제 배포 및 브라우저 검수.
- GitHub Actions의 이번 최종 문서 커밋 이후 실행 결과. (직전 `8f334ab` 실행은 성공했으나, 이번 커밋은 별도 실행 대상이다.)

### 파트 A 종료 및 경계
- 파트 A는 위 완료/미완료/미검증 구분으로 종료한다. 미완료 항목은 파트 A 종료 조건에 포함된 구현 완료로 간주하지 않는다.
- PR #58 및 `ux-overhaul` 작업 범위 유지. `main` 변경, DB 적용, 새 의존성 추가, 배포 API 직접 호출 없음.
- 파트 B는 사용자 명시 지시 전까지 시작하지 않는다.
- Preview 자동 생성 트리거 확인용 문서 커밋: `[deploy] docs: finalize Part A handoff and bundle follow-up spec`.

- D1 외부 검증 완료(로컬 PostgreSQL 전후·롤백), 운영 적용은 사용자가 수행


## Part B — B0 첫 세션 진행 기록 (2026-12-25)

- 전체 B0~B3 명세를 사용자 제공 메시지와 대조해 `docs/spec/B-owner.md`를 전체 교체했다. 별도 원문은 필요하지 않다.
- 작업 브랜치: `ux-overhaul`. 시작 HEAD `f294d3ae53d128fef825ee1bf16150c70deb02be`; 명세 갱신 커밋 `18ad3fd8a05e2042ce9a1320b515f0d4b37ad8f7`.
- B0 진행: 모바일 내비 설정 탭 라벨을 '마이'에서 '설정'으로 변경하고 활성 대비를 강화. 메시지 뱃지는 현재 conversations unreadCount 단일 소스임을 코드에서 확인(알림 unread와 더하지 않음). 기존 내비는 safe-area 및 5열 44px 이상 터치 영역을 갖고, Radix dialog overlay/sheet z-index는 nav보다 높게 설정되어 있음.
- 공통 `ItemThumb`, `TabHeader`, `DetailHeader`, `SheetHeader`, `EmptyState`, `ErrorState`, `Skeleton` primitive를 추가하고 내 물건 목록 썸네일을 공통 ItemThumb로 교체했다. 흰 배경으로 투명 PNG 및 어두운 사진의 다크 배경 혼합 문제를 완화한다.
- 결함 ID: SH-001 완료, SH-002 진행, SH-003 진행, SH-004 Preview 미검증.
- B0 미완료: 3종 헤더 전 화면 통합, 스캔 위치의 화살표 헤더 교체, 공통 Empty/Error/Skeleton의 주요 페이지 통합, 썸네일 '1220' 실제 사진 재현 검증.
- B1/B2/B3: 미착수.
- 로컬 실행: 로컬 환경에서 실행하지 못했으므로 코드 검증 및 빌드 **미검증**. 컴포넌트 테스트 불가: 의존성 필요(테스트 환경 설치/실행 미시도).
- 운영 DB 적용 없음, main 변경 없음, 배포 API 호출 없음, 새 의존성 없음, 비밀키 열람 없음, B4 이후 작업 없음.
- 다음: B0 잔여 통합을 끝내고 CI gate 결과 확인 후 B1로 이동. 현재 HEAD는 이 handoff 갱신 커밋 SHA를 참조한다.


## 중단 보고 — Part B B0 게이트 대기 (2026-12-25)

- 마지막 코드 커밋/현재 확인 HEAD: `909aa8094a7d25a399d80aebe80eb48b9a310102`.
- B0는 부분 구현 상태다. CI push workflow run 조회 결과가 비어 있어 typecheck/build/test/lint:copy 통과를 확인하지 못했다. 마스터 규칙에 따라 B1로 넘어가지 않는다.
- 다음 세션은 먼저 브랜치 HEAD와 이 handoff를 확인하고, B0의 헤더 통합·공통 상태 컴포넌트 적용·스캔 위치 헤더 교체를 마무리한 뒤 CI gate를 확인한다.
- 미완료 B0 결함: SH-002, SH-003, SH-004. 실제 1220 이미지 재현과 Preview z-index/터치 QA 미검증.


## Part B 복구 정정 — 2026-12-25

- 사용자 외부 검증에서 확인된 문서 전용 커밋의 오래된 기준 트리 문제를 정정한다. 이전 `af0f937`는 직전 코드 커밋 `909aa809`의 변경을 되돌렸으므로 B0 완료로 취급하지 않는다.
- 이번 복구는 현재 HEAD `af0f937bec3841db30e427de24243e7993271ae4`를 기준 트리로 삼아 `909aa809`에서 아래 세 파일을 그대로 복구한다: `artifacts/safetag/src/components/ui/item-thumb.tsx`, `artifacts/safetag/src/components/layout/mobile-nav.tsx`, `artifacts/safetag/src/pages/dashboard-items.tsx`.
- `docs/ux-audit.md`의 SH-001~004 기록을 복원하고 이 handoff의 기존 내용은 유지한다.
- 이후 커밋은 매번 현재 브랜치 HEAD를 재조회하고, 그 HEAD의 tree를 기준으로 만든다. 커밋 직후 부모·변경 파일 목록·파일 내용을 검증한다.


## Part B — B0 보강 진행 (2026-12-25, 외부 빌드 차단 수정 및 공통 셸)

- 빌드 차단 수정 커밋 `0cbcefcfc199d6ec7546b286bcee74c1e39463d2`: Skeleton의 기본 width를 제거하고 지정된 경우에만 style에 포함. ItemThumb 이미지와 대체 타일은 부모 치수를 상속하도록 수정해 소스 내 백분율 문자열 리터럴을 제거했다. `scripts/check-copy.mjs`는 수정하지 않았다.
- B0 공통 UI 커밋 `a87f8ad378d9a6f511a275f9931051b61eea50f6`, 헤더 통합 정정 `0ac478ac8b393a547211e9fbdd73c44d1a1196a5`, 시트 상태/사용하지 않는 import 정리 `1e9a25e62bff53279a19fbf9d26ea498a06f61f4`, 목록 상태 UI 적용 `4c5255098b485767da99b24b7f93b8c335b0eae9`.
- `ItemThumb`는 semantic theme token으로 라이트/다크 배경을 사용하고, 앱 실제 카테고리 값(`bag`, `electronics`, `wallet`, `keys`, `bicycle`, `sports`, `other`)을 순수 함수로 아이콘에 매핑한다. 단위 테스트를 추가하고 루트 test 목록에 연결했다.
- TabHeader 적용: 내 물건 목록. DetailHeader 적용: 스캔 위치. SheetHeader 적용: 물건 관리 시트(썸네일·이름·상태·닫기 액션 포함). EmptyState/ErrorState/Skeleton은 내 물건 목록의 empty/error/loading에 적용했다.
- 모바일 내비 코드는 기존 설정 라벨, 메시지 대화 unreadCount 단일 배지, 5열 44px 이상 터치 영역, safe-area 처리를 유지했다. nav/sheet 실제 겹침은 Preview 확인 필요.
- B0 미검증: 로컬 typecheck/Vitest/lint:copy/Vite build 실행하지 않음. 컴포넌트 테스트 불가: 의존성 필요. 실제 1220 이미지, 투명 PNG, 다크 모드, 360×640 및 Preview z-index/터치 QA 미검증.
- B1/B2/B3는 이 handoff 갱신 시점에 미착수.
- 현재 브랜치 HEAD: `4c5255098b485767da99b24b7f93b8c335b0eae9` (이 문서 커밋 직전 기준).


## Part B — B1/B2/B3 구현 인계 (2026-12-25)

- 기준 코드 HEAD: `8ddc80243fc827e86533fca53358e5faf5858e09`. 작업 브랜치 `ux-overhaul`. main 변경, 운영 DB 적용, 배포 API 직접 호출, 새 의존성, 비밀키 열람, B4 이후 작업 없음.
- B1 홈: 그라데이션 히어로와 빠른 실행 카드 제거. 로고/알림 unread badge, 분실 중 물품 카드(스캔 수·최근 알림 시각·대화 링크), 미등록 온보딩, 분실 CTA 및 물품 선택 시트, 스티커 연결/물건 추가, 조건부 체크리스트·오늘 할 일, notifications 기반 최근 활동, 스마트스토어 URL 설정 시 UTM 링크를 반영했다.
- 최근 활동은 notifications query만 사용한다. 7일 필터·최대 5건·itemId 존재 확인을 적용하고, D1 병합 알림의 `scan_id`를 conversation ID로 사용해 같은 대화의 10분 이내 메시지를 합친다. 순수 함수 `getHomeActivity`와 3개 단위 테스트를 추가했다.
- B1 제한: 체크리스트의 알림 상태는 현재 브라우저 `Notification.permission`을 기준으로 한다. 서버의 앱별 푸시 설정과 동일하다고 보장할 수 없다. 스티커 연결 체크리스트는 권위 있는 연결 상태가 없고 `STICKER_LINK_STATE_ENABLED=false`이므로 숨긴다. 분실 카드의 마지막 활동은 최근 7일 제한과 별도로 notifications 최신 행을 사용한다.
- B2 내 물건: quota 표시 규칙(20 이하 무료 N/L, 초과 시 등록 개수만), 한도 도달 확장 CTA 및 등록 폼 quota dialog 연결, 상태 필터(전체/분실/제보) 카운트, 검색·카테고리 필터, 필터 라벨, getItemState 우선순위 정렬, 상태 뱃지, 이름 검증 helper와 등록/수정 폼 연결을 반영했다. helper 단위 테스트를 추가했다.
- `docs/security/free-quota.md`에 기존 사용자 유지/조정 선택지, additive migration 제안, 적용 전후 확인 쿼리와 롤백을 기록했다. 기존 사용자 분포 데이터는 사용자 제공 대기이며 migration은 적용하지 않았다.
- B3 관리/분실 확인: 관리 SheetHeader, 내부 스크롤, 하단 그라데이션 단서, 액션 순서(분실/스캔/QR/수정), 접힌 고급 QR 토글 및 비활성화 확인 시트를 구현했다. 분실 설정/해제 확인 시트, 선택형 사례 약속, 짧은 메모, 기존 `[SafeTag 분실 안내]` 구간 저장, 전화번호·금융정보 경고(`containsSensitivePaymentInfo` 재사용), 성공 토스트 및 items query 무효화를 반영했다. 홈 선택 시트에서 해당 확인 시트로 직접 진입한다.
- 공식 유실물 신고 링크는 검증된 URL을 확인하지 못해 추가하지 않았다. TODO로 유지한다.
- 테스트: `item-category-icon.test.ts`, `home-activity.test.ts`, `item-validation.test.ts`를 루트 테스트 명령에 등록. 컴포넌트 테스트 불가: 의존성 필요. 새 의존성은 추가하지 않았다.
- 외부 검증: 사용자가 제공한 a9a30dff 빌드 결과 이후 새 커밋의 `pnpm run build` 결과는 아직 없다. 로컬 typecheck/Vitest/lint:copy/Vite build 모두 **미검증**.
- Preview 미검증: 1220 이미지·투명 PNG·다크 모드, nav/sheet z-index, safe-area/44px 터치, 360×640, 홈 CTA fold 위치, lost selection→confirmation flow, QR disable confirmation, notifications feed dedupe.
- 다음 외부 검증 명령: 사용자 PC에서 `ux-overhaul`의 최신 HEAD 기준 `pnpm run build`. 코드 변경 기준은 `8ddc80243fc827e86533fca53358e5faf5858e09`이며 이후 문서 전용 커밋만 추가되었다. 오류가 나오면 전체 로그와 실행 HEAD를 전달한다.


### 커밋 전 점검

- 커밋 전 기준 브랜치 HEAD와 parent를 새로 조회하고, 해당 HEAD의 tree에서만 작업한다. 커밋 직후 branch HEAD, parent SHA, 변경 파일 목록과 파일 내용을 다시 읽는다.
- API에 전달할 파일 내용은 원문 텍스트로 준비한다. 의도하지 않은 `\\n`, `\\"`, `\\\\` 시퀀스가 들어갔는지 확인한다. 긴 한 줄 파일은 수정 후 해당 줄 전체를 재조회해 구문과 키 구성을 확인한다.
- `language-en.ts`에 키를 추가하거나 이름을 바꾸기 전에 동일한 한글 키의 기존 정의와 호출부를 검색한다. 객체 내 중복 키가 없는지 확인한다.
- 변경된 TSX의 JSX 여닫는 태그 균형을 파일 끝까지 점검한다. 특히 조건부 렌더링 블록의 닫는 태그와 fragment 경계를 확인한다.
- 변경된 객체 리터럴의 중복 키를 확인한다. Zod 체인은 각 메서드의 반환 타입을 고려해 `.max(...)` 같은 문자열 검증 메서드를 `.refine(...)` 앞에 둔다.
- 추가·수정 라인을 copy-check 규칙과 사용자 제공 추가 검사 패턴에 직접 대조한다. 위반이 있으면 수정 후 다시 점검하고 커밋한다.
- `scripts/check-copy.mjs`의 대상 파일 범위, 정규식 및 예외는 변경하지 않는다.

02da28e 외부 검증: build 0, tests 75/75, lint:copy 통과(B0~B3 코드 완료). Preview 수동 확인 대기
