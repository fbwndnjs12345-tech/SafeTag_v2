# UX Changelog

## 2026-12-18 — 단계 0: 저장소 및 UI 구조 파악
- `docs/ux-audit.md` 신규 작성: 프레임워크, 라우팅, 스타일링, 상태관리, Supabase 데이터 접근, i18n, 푸시/알림, 지도 구조 요약.
- `App.tsx`에 등록된 공개·소유자·습득자·조직·관리자 라우트를 화면 인벤토리로 기록.
- 코드·스타일·DB 변경 및 결함 수정은 수행하지 않음(단계 0 범위 준수).
- 확인 기준: GitHub `main` 브랜치, 2026-12-18.


## 2026-12-18 — 단계 1: 전수 조사
- `docs/ux-audit.md`에 UX-001~UX-039 결함/확인 결과, 심각도, 원인 파일·줄, 수정 방안, 우선순위 로드맵 및 변경 후보 파일을 기록.
- 소유자 핵심 화면, 습득자 QR/채팅, B2B 워크스페이스/조직 QR, 관리자 신고·스캔 화면과 연관 lib/hooks/RPC/migrations 정적 추적.
- 기존 체크리스트 중 이미 구현된 기능(메시지 미리보기·미확인 뱃지, 메시지 신고/차단, 반환 확인 모달, B2B 6종 역할, 보관기한 설정, 메시지/위치 rate limit)은 구현 상태를 정정해 기록.
- 무료 한도는 DB 기본값 3 외에 기존 사용자별 한도와 관리자 1~1000 변경 경로, 클라이언트 fallback 5가 남아 있음을 확인.
- `/qr-order` 경로와 구매 안내는 존재하므로 “구매 경로 없음”으로 단정하지 않고 상시 진입점/배포 URL 확인을 남김.
- 코드, CSS, DB, migration은 수정하지 않음. 빌드·테스트·Lighthouse·실기기 QA는 수행하지 않음.
- 조사 기준: GitHub `main`, 2026-12-18.


## 2026-12-18 — 단계 2: 디자인 시스템 기반 구축
- `src/styles/design-tokens.css` 추가: semantic spacing, typography, radius, control/touch target, shadow, motion, z-index, focus 토큰 및 reduced-motion 처리.
- `src/main.tsx`에서 토큰 레이어 로드. 기존 `index.css` 테마 변수와 기존 shadcn 컴포넌트 계약은 유지.
- 공통 Button compact 크기, Input 높이, Checkbox 크기를 조정해 기본 터치 영역을 개선.
- `format-utils.ts`에 locale-aware 날짜·날짜시간·시간 포맷 함수 추가. 기존 상대시간 함수의 동작/API는 유지.
- `docs/ui-glossary.md` 추가: SafeTag 제품 용어, 사용자 문구, 번역 운영 기준.
- 미완료: 기존 화면의 날짜/시간 포맷 호출부 전면 교체, 전체 컴포넌트 시각 회귀 및 접근성 실기기 검증은 수행하지 않음.
- 검증 한계: GitHub 파일 변경은 반영했으나 이 실행 환경에서 패키지 설치/TypeScript 빌드를 실행하지 못함. PR Preview/CI 결과 확인 필요.

- 추가 보완: semantic color aliases를 기존 light/dark theme에 연결하고 Textarea, Select item, Radio, Slider 공통 primitive의 radius·최소 높이·선택 target·focus affordance를 일관화.
- Final QA follow-up: Radio and Switch target sizing updated; removed nested Tailwind `@layer base` from the separately imported token stylesheet after Vercel exposed the PostCSS layer-resolution failure. Rebuild status is pending verification.

- 개인 홈: 사실 기반 등록 상태 문구, 상시 분실 신고 진입점 추가.
- 메시지/QR: off-platform 보상 유도 quick reply 제거, 공개 QR에 원탭 습득 제보 칩 및 위치 수동 입력 fallback 추가.
- 등록 UX: 우산·학생증/신분증 카테고리 추가, 무료 한도 fallback 3개로 정렬.
- 내비게이션/날짜: 모바일 탭 레이블 표시, 메시지 및 워크스페이스 날짜 공통 포맷 사용.
- 조직 운영: 보관 기한 임박 KPI 및 D-day, 대기/만료 초대 목록 정리, QR 비활성화 확인, 플랫폼 관리자 RPC 검증 후 관리자 링크 노출.
- 메시지 보안: finder/owner 메시지의 전화번호·이메일 차단 additive migration 및 클라이언트 안내 추가(운영 DB 적용 전).
- QR/홈: 링크 복사 및 실물 스티커 주문 CTA, 홈 최근 3개 목록, 조직 QR 재고 CSV 추가.
- 조직/지도: 공개 조직 QR에 검증된 브랜드 컬러·로고를 전달하는 additive migration 작성, 스캔 위치 주소 변환 실패 시 좌표 fallback과 재시도 추가, 공간 유형 raw enum 중복 제거.
- KPI/상태: 반환 기록이 없는 평균 반환 시간은 대시로 표시하고, 일반 상태 문구를 '등록됨'으로 통일.
