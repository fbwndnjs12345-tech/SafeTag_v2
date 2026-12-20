# 파트 A 후순위 작업 명세 — 습득자 번들 다이어트 및 Finder 초기 로드 분리

> 상태: 파트 A 종료 시점 미완료. 후순위이며 별도 작업으로 분리한다.
> 범위: `ux-overhaul` 브랜치의 Finder/습득자 경로. `main`, 운영 DB, 배포 설정은 변경하지 않는다.
> 제약: 새 의존성 추가 금지. 배포 API 직접 호출 금지. DB migration/apply 금지. 파트 B 범위로 확장 금지.

## 1. 목표

습득자(Finder) 최초 진입 경로에서 Supabase SDK 및 소유자 전용 코드의 정적 의존성을 제거하고, 공개 RPC 호출 중심의 얇은 데이터 경로로 전환한다. 실제 라우트별 gzip 크기를 동일한 조건으로 측정하고, 이전 기준과 비교한다.

기준 측정/보고 시 다음을 구분한다.
- `/scan`
- `/scan/:token/chat` (리포트 표기에서는 `/chat`)
- `/organization-scan/:token`
- Finder 라우트 청크 합계와 공통 App/entry 청크를 구분한다. 공통 청크를 제외한 값만으로 전체 최초 로드량이라고 표현하지 않는다.
- gzip은 동일한 zlib gzip level 9 조건을 사용한다.

## 2. 습득자 경로의 Supabase SDK 제거 및 RPC 전환

- Finder 경로의 정적 import graph에서 `@supabase/supabase-js` 및 Supabase client 모듈이 빠지도록 한다.
- 공개 습득자 RPC 호출을 `src/lib/finder-rpc.ts`로 모은다.
- `finder-rpc.ts`는 PostgREST RPC endpoint를 대상으로 fetch 기반 요청을 수행한다. 공개 경로에서 필요한 URL/key 설정, JSON body, 응답 파싱, 오류 정규화 및 취소(signal) 전달 계약을 한 곳에서 관리한다.
- 기존 Finder가 사용하는 공개 RPC 호출을 누락 없이 전환한다. 호출명과 인자는 기존 DB RPC 계약과 일치시킨다. DB schema 변경이나 DB 적용은 하지 않는다.
- 소유자 미리보기(owner preview)에 필요한 인증/세션 확인은 별도 경계로 둔다. 이 경로에서만 Supabase client를 동적 import하고 Finder 기본 경로의 정적 의존성으로 만들지 않는다.
- 대화 Realtime 구독도 사용자가 해당 기능을 실제로 사용할 때만 동적 import한다. Realtime이 불가능하거나 연결되지 않는 경우 polling으로 전환한다.
- polling fallback 간격은 5초로 한다. 중복 타이머/중복 요청을 방지하고 구독 해제·컴포넌트 unmount 시 정리한다.
- Finder 공개 경로의 조회·제보·대화가 기존 동작과 동일하게 유지되는지 검증한다.

## 3. 게이트 RPC 통합 및 렌더링 정책

- `get_service_features_state` 응답 schema를 실제 호출부와 대조해 확인한다.
- 이 RPC 응답에 maintenance 상태가 포함되는지 확인한다. 포함되지 않는 경우 기존 maintenance RPC와 기능 게이트의 책임을 명시적으로 분리하고, 중복/불필요 RPC를 만들지 않는다.
- 게이트 조회가 끝나기 전에 페이지 전체를 차단하거나 빈 화면으로 대체하지 않는다. 페이지의 기본 구조와 안전한 읽기 UI를 먼저 렌더링하고, 게이트 결과에 따라 제보/전송 등 제한 대상 동작만 제어한다.
- 게이트 네트워크 오류 또는 응답 파싱 실패 시 fail-open 정책을 적용한다. 단, 이 정책은 사용자에게 표시할 오류/제한 상태와 실제 mutation 허용 여부를 혼동하지 않도록 테스트로 고정한다.
- ON / READ_ONLY / OFF의 의미를 모든 Finder 진입점에서 일관되게 적용한다. READ_ONLY에서는 읽기 가능한 화면을 유지하고 쓰기 동작을 막는다. OFF에서는 해당 기능을 제공하지 않는다.
- 게이트 문구 및 상태 안내는 한국어/영어 모두 제공한다. 기존 language/i18n 패턴을 확인하고 신규 중복 사전을 만들지 않는다.

## 4. import graph 및 중복 훅 점검

- Finder 진입점과 세 라우트의 정적 import graph를 생성/검사한다.
- `supabase-js`, 소유자 인증 Provider, 관리자 페이지/관리자 Provider, 소유자 전용 훅이 Finder 초기 그래프에 들어오지 않는지 확인한다.
- 언어 모듈과 `utils`의 import 관계를 살펴 불필요한 정적 의존성을 줄인다. 활성 언어만 로드하는 기존 구조를 깨뜨리지 않는다.
- `use-items`와 Finder 전용 데이터 훅 사이의 중복 query/mutation 및 동일 RPC 호출을 조사한다. 중복 구현을 정리하되 소유자 화면과 Finder 화면의 캐시/권한 경계를 합치지 않는다.
- Realtime 동적 import 및 polling fallback이 Finder 초기 그래프에 Realtime/Supabase SDK를 끌어오지 않는지 확인한다.

## 5. 테스트 요구사항

- `finder-rpc.ts`의 URL/body/header/응답 파싱/HTTP 오류/네트워크 오류/AbortSignal 동작을 테스트한다.
- Finder 공개 RPC 호출이 기존 함수명·인자 계약을 유지하는지 테스트한다.
- owner preview의 동적 import 경계 및 Realtime의 동적 import 경계를 import-graph/source-contract 테스트로 확인한다.
- Realtime 연결 실패 시 5초 polling fallback, 구독 해제, 중복 polling 방지를 테스트한다.
- `get_service_features_state` 응답 schema, maintenance 상태의 포함 여부, ON/READ_ONLY/OFF, fail-open 정책을 순수 함수/단위 테스트로 고정한다.
- 게이트 조회 중에도 페이지 기본 UI가 렌더링되고 쓰기 동작만 게이트에 의해 제어되는지 테스트한다.
- ko/en 게이트 문구 키와 fallback을 테스트한다.
- `use-items` 중복 훅 제거 후 Finder와 owner query key/권한 분리가 유지되는지 확인한다.
- 테스트는 현재 설치된 도구로 수행한다. `@testing-library/react`, `jsdom` 등 새 의존성은 추가하지 않는다.

## 6. 완료 기준 및 보고

- Finder 정적 import graph에서 Supabase SDK 및 owner/admin 전용 모듈이 제거됐음을 근거와 함께 보고한다.
- 공개 RPC, owner preview, Realtime lazy boundary, 5초 polling fallback이 테스트로 확인된다.
- 게이트 schema/maintenance 처리, 비차단 렌더링, fail-open, ON/READ_ONLY/OFF, ko/en 문구가 테스트로 확인된다.
- `use-items` 중복 훅 정리 결과와 영향 범위를 보고한다.
- 세 라우트의 gzip 크기와 공통 App 청크 크기를 분리해 제시하고, 이전과 동일한 측정 조건으로 비교한다.
- typecheck, test, copy lint, production build 및 bundle report 결과를 각각 기록한다.
- 실기기/Preview 검증은 코드 및 CI 검증과 분리해 미검증 항목으로 명시한다.
- 위 완료 기준을 모두 충족하기 전에는 완료로 표시하지 않는다.
