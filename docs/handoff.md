# SafeTag UX overhaul handoff

- 기준 브랜치: ux-overhaul (main 변경 없음)
- 최신 작업 기준일: 2026-12-20
- 마지막 코드 변경 커밋: 98d2e633f89a301fc8cf6c4b6a9464e1429ab355
- 최신 핸드오프 기록은 본 커밋 다음 문서 커밋으로 갱신 예정
- 운영 DB 변경/적용: 없음
- 비밀키/.env 열람: 없음
- 결제·실제 SMS/알림톡 연동: 없음

## 완료한 작업(부분 완료)

- [x] Vercel Preview build pipeline에 typecheck → Vitest → lint:copy → Vite production build를 연결 (ad6bf81d). `b8d13729` Preview READY 확인.
- [x] 소유자 홈의 보호 보장성 문구를 실제 기능 설명으로 교체: “등록한 물건 관리”, “등록한 소지품을 한곳에서 관리하세요”. (UX-OWNER-01, b8d13729)
- [x] 조직 QR 접수 화면 footer의 검증되지 않은 개인정보 이용 보장 문구를 조직별 처리·보관 안내 확인 문구로 교체. (UX-B2B-02, 98d2e633)

- [x] 기존 nav policy, Radix Dialog sheet, AuthedShell, loading-preview 개발 전용 변경은 선행 커밋에 존재.
- [x] 습득자 랜딩에 h1/부제, 원탭 제보 선택지, 직접 쓰기 경로를 추가.
- [x] 원탭 제보는 getOrStartFinderConversation으로 대화 토큰을 재사용하고 sendFinderMessage를 한 번 호출하도록 구현.
- [x] 채팅에 보낸 퀵칩 숨김, 날짜 구분선, 연락처/금융 패턴 경고, 답장 받기 안내 카드, 공유/PWA 안내를 추가.
- [x] 조직 QR 접수 폼에 이름·연락처 수집 목적/항목/보관기간 확인 필요 안내 초안 추가.
- [x] 푸시 설정의 스캔 알림 문구를 “습득자 제보 알림”으로 변경.
- [x] docs/security/notification-merge.md에 현재 트리거 경로, 시나리오별 notification row/webhook dispatch 수, additive 개선안 및 롤백 검토 절차 작성.
- [x] docs/legal-review.md에 조직 접수 항목과 학교/미성년자 검토 목록 추가.

## 남은 작업 체크리스트

### C — Finder
- [ ] 랜딩 디자인 완성: 컴팩트 카드/메모 SafeTag 기본값 숨김, 언어 전환 UI, 신고/도움말 푸터, 위치 설명 중복 제거, 360x640 CTA 첫 화면 확인.
- [ ] /scan의 미등록/비활성/잘못된 코드/반환 완료/네트워크 예외 상태를 상태별 전용 UI로 정리.
- [ ] 채팅 상단 크롬 완전 통합, 시스템 메시지 구분, 알림톡 OFF 플래그, 공유 실패 대체 경로/복사, visualViewport 키보드 대응 및 저장소 차단 안내.
- [ ] useFinderConversationToken은 직접 /chat 진입 시 자동 생성하는 현재 동작이 남아 있다. 명시적 CTA 전용 시작 정책과 직접 진입 fallback을 설계/테스트할 것.
- [ ] 조직 QR 브랜드 색 대비 로직, CTA의 흰/검정 글자 자동 선택, 4.5:1 미달 시 기본색 fallback, 설정 UI 경고 및 유닛 테스트.
- [ ] 조직 QR 응답의 브랜드 필드 이름/색상 데이터 타입을 실제 RPC 본문과 프런트 계약에 맞춰 확인.

### D — Owner
- [ ] 홈 분실 모드 상시 액션 및 확인, 히어로 카피/장식 개선, 새 제보·미읽음 카드, 스마트스토어 배너.
- [ ] 최근 활동 이벤트 타입/삭제 물품 필터/기간 제한/상세 이동 정합성.
- [ ] 무료 한도 3 단일 상수화 및 서버 측 한도와 일치 여부 확인.
- [ ] 상태 머신 파생 및 목록 정렬.
- [ ] 관리 시트의 분실/QR 비활성 확인, 등록/수정 카테고리/메모/사진 안내/검증.
- [ ] 소유자 채팅 발신자 라벨/미리보기/읽지 않음/위치 카드/맥락 퀵답장/반환 2단계 확인.
- [ ] 위치 역지오코딩 fallback/재시도, 설정의 위치 보관·삭제 진입점.
- [ ] 스캔 알림 트리거가 현행 DB에서 제보 시점에만 작동하는지 운영 DB 적용 상태 확인(미확인).

### E — B2B / cleanup
- [ ] staff RLS와 UI 버튼 권한 정합성 전수 확인.
- [ ] 조직 QR 비활성화 확인은 현재 window.confirm 수준이며 공통 AlertDialog로 교체.
- [ ] 초대 수락 완료 목록 접기/초대 버튼 중복 등 B2B 잔여 화면 검수.
- [ ] /admin/orders 메뉴 노출 여부를 기능 플래그와 함께 검증.
- [ ] /loading-preview production route 차단 결과 검증.

### Verification
- [ ] 현재 최신 HEAD typecheck 통과 확인.
- [ ] 최신 HEAD production build 통과 확인.
- [ ] lint script 없음: package scripts 확인 후 copy lint와 정적 검사 스크립트를 lint 단계에 연결.
- [ ] nav-policy, format-date, chip dedupe, brand contrast, dialog body-style restoration unit tests.
- [ ] Playwright 360x640/390x844 screenshots (/tmp only).
- [ ] scan route chunk size 측정 후 docs/ux-audit.md 기록.
- [ ] 수동 QA: 새로고침, 뒤로가기, 시트 open/close, chat 복귀, keyboard focus, safe area, 360x640/390x844.

## Blockers / known risks

0. GitHub Actions가 runner_id=0 / steps 없음으로 실패하는 문제는 지속. Vercel Preview를 실제 검증 경로로 사용하도록 변경했으며 GitHub Actions 원인 자체는 미해결.

1. GitHub file contents API로 파일별 커밋을 생성했다. 변경 후 커밋마다 Preview 빌드를 확인하는 흐름이 필요하지만, 마지막으로 생성한 Vercel build dpl_AW9VJh3M28PHUTG328MS4hKCR4q9가 QUEUED 상태에 머물러 최신 C 변경의 typecheck/build를 확인하지 못했다. 검증되지 않은 변경이 포함된 커밋이 있으므로 완료로 간주하지 않는다.
2. artifacts/safetag/package.json에 별도 lint 스크립트가 없으며 테스트 프레임워크 설치/설정 여부도 미확인.
3. 운영 Supabase DB의 실제 migration 적용 상태, 알림 구독 수, webhook/push delivery 결과, IP rate limit 헤더 지원 여부는 미확인.
4. 조직별 개인정보 보관 기간 및 학교·미성년자 처리 법적 근거는 법무/개인정보 담당자 확인 필요.
5. UI 변경에 대한 실제 브라우저/모바일 스크린샷과 접근성 QA 미수행.

## 다음 재개 순서

1. 최신 코드 HEAD 98d2e633의 Vercel Preview가 QUEUED 상태. 이전 코드 HEAD b8d13729 Preview는 READY. 최신 변경의 typecheck/test/lint/build 검증은 배포 완료 후 확인해야 함.
2. C Finder 잔여 작업을 마무리하고 각 커밋마다 Preview build READY를 확인한다.
3. D 소유자 앱을 진행하고 E 정리 작업을 진행한다.
4. 테스트·lint·번들 측정·Playwright 및 수동 QA를 마친 후 최종 보고한다.
