# Finder import graph — 3차 코드 리뷰

## 변경 전
- `src/main.tsx` → `src/App.tsx` 정적 import.
- `src/App.tsx`의 import 블록과 `App()` Provider 트리는 인증·관리자·QueryClient Provider 및 소유자/관리자 라우트 선언을 한 진입 모듈에 함께 포함했다.
- `src/pages/scan.tsx` → `src/hooks/use-items.tsx`, `src/hooks/use-auth.tsx`.
- `src/pages/scan-contact.tsx` → `src/hooks/use-items.tsx`, `src/hooks/use-auth.tsx`.
- `src/lib/language.tsx`가 한국어/영어 사전 객체를 함께 정적으로 포함했다.

## 변경 후
- `src/App.tsx:1-13`은 pathname을 판별해 `FinderApp` 또는 `OwnerApp`을 동적 import한다.
- 기존 인증/관리자 앱과 기존 Provider 트리는 `src/OwnerApp.tsx`로 이동했다.
- `src/FinderApp.tsx`는 습득자 3개 경로만 등록하고 QueryClient를 해당 영역 안에서만 제공한다.
- `src/pages/scan.tsx:6`, `src/pages/scan-contact.tsx:14`는 `src/hooks/use-finder-data.ts`를 사용하며 `use-items` / `use-auth`를 import하지 않는다.
- `src/hooks/use-finder-data.ts`는 공개 item/sticker/message RPC 및 Finder 세션 로직을 제공한다. owner-preview 표시가 필요한 경우 Supabase 세션과 소유 item ID를 직접 조회하며 AuthProvider/context를 요구하지 않는다.
- `src/lib/language.tsx`는 한국어 기본 런타임을 유지하고 영어 사전은 `import("./language-en")`으로 분리한다.

## 미완료 경계
- Finder 앱의 `LanguageProvider`는 기존 사용자 언어 동기화 기능을 공유하므로 Supabase auth client 상태를 조회한다. AuthProvider는 마운트하지 않는다.
- 위치 안내 시트, 신고/차단 UI, 감사 화면, 수동 입력 폼의 개별 lazy chunk 분리는 아직 하지 않았다.
- Kakao Maps/Web Push/Radix의 실제 Finder 초기 chunk 포함 여부는 번들 리포트로 측정해야 한다.

예상 효과는 **측정 필요**다. gzip 수치나 브라우저 성능을 추정하지 않았다.
