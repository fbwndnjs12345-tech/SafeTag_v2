# SafeTag 적대적·출시 전 감사 결과 (2026-11-25)

대상: `feat/owner-mobile-app` / PR #26 (Capacitor 소유자 앱)
범위: 저장소 코드 정적 검토, 운영 Supabase 메타데이터·권한 읽기 전용 검사, 기존 보안 회귀 SQL 실행
주의: 본 문서는 침투 테스트 인증서가 아니며, 실제 계정 간 브라우저·앱 E2E 및 실기기 테스트를 대체하지 않습니다.

## 실행한 검사와 결과

| 검사 | 결과 | 근거 / 한계 |
|---|---|---|
| public 테이블 RLS | PASS | 운영 DB의 public 테이블 28개 모두 RLS 활성 |
| SECURITY DEFINER search_path | PASS | anon/authenticated 실행 가능 함수 중 고정 search_path 누락 0개 |
| 비인가 admin RPC 실행 | PASS (제한적) | 저장소 `supabase/tests/security_adversarial.sql`의 admin 무인증 호출 검사 통과 |
| QR/message 잘못된 입력 | PASS (제한적) | null QR token 및 null finder message가 거부됨 |
| 비밀 RPC 권한 | PASS | Web Push secret/delivery-context RPC는 service_role만 실행 가능 |
| Edge Function 상태 | PASS (가용성만) | 운영 Edge Function 8개가 ACTIVE로 확인됨. 실제 발송·인증 플로우 테스트는 별도 |
| Supabase Health Advisor | PASS | 현재 findings 없음 |
| 운영 데이터 무결성 | 기존 감사 결과 참고 | orphan/중복 토큰/잘못된 좌표 등 count 기반 검사 0건. 모든 업무 규칙을 증명하지는 않음 |
| 현재 PR head CI | NOT VERIFIED | PR #26 head `6dcc8233bc98bc6d570cdba5714b40fef4963af7`에 연결된 workflow run을 확인하지 못함. 이전 SHA `713c85c`의 Android APK·iOS simulator·web 빌드 성공 기록은 현재 head 검증이 아님 |
| 실기기 / UI E2E | BLOCKED | Android/iPhone 기기 조작이 없어 실행하지 않음 |

운영 DB에 실행한 보안 회귀 블록은 데이터 변경 없이 권한 메타데이터와 의도적으로 잘못된 입력을 검사했고 예외 없이 종료했습니다. 실제 두 사용자 JWT로 IDOR를 시도하거나 OAuth·QR 카메라·푸시를 end-to-end로 검증한 것은 아닙니다.

## 확인된 보안 설정

- 28/28 public 테이블에 RLS가 활성화되어 있습니다.
- 운영 DB에는 anon 실행 가능 SECURITY DEFINER 함수 12개, authenticated 실행 가능 함수 81개가 있습니다. 이 숫자만으로 취약점은 아닙니다. 공개 QR/습득자 메시지 기능 등 의도된 익명 RPC가 포함됩니다.
- 위 공개 함수 중 고정 `search_path` 누락은 0개입니다.
- anon이 `admin_*` SECURITY DEFINER 함수를 실행할 수 있는지 검사하는 회귀 SQL이 통과했습니다.
- Web Push Edge Function은 JWT 대신 서버 webhook secret을 검증합니다. VAPID private key와 service-role 키는 서버에서만 사용합니다.
- Web Push 발송 대상 endpoint는 HTTPS 및 허용된 push provider 도메인으로 제한됩니다.
- `item-images`는 습득자 QR 화면에서 사진을 보여주기 위해 공개 읽기 정책을 사용합니다. 이 버킷에 민감한 사진을 올리면 안 되며 개인정보 처리방침에 공개 범위를 명확히 고지해야 합니다.
- Supabase Auth의 leaked-password protection은 비활성 상태입니다.
- Supabase Security Advisor는 `pg_net`이 public schema에 설치된 경고를 보고합니다. 현재 검사는 이 경고를 제거하거나 외부 악용 가능성을 증명한 것이 아닙니다.

## 적대적 시나리오 검토

### 통과 또는 방어 코드 확인

- QR 공개 조회 RPC는 소유자 이메일·전화번호·내부 계정 인증 정보를 반환하지 않고 제한된 물건 필드만 반환합니다.
- finder 대화는 QR token과 별도 무작위 conversation token을 함께 요구합니다.
- finder 메시지는 빈 문자열 및 1,000자 초과를 거부하고, 대화별 분당 메시지 수를 제한합니다.
- QR scan 생성은 물건별 advisory lock과 분당 60건 전역 제한을 적용합니다. 여러 conversation으로 이 제한을 우회할 수는 없습니다. 다만 1개 물건에서 최대 60건/분까지 알림을 유발할 수 있어 임계값 조정·알림 집계는 운영 정책으로 검토할 수 있습니다.
- item 등록 RPC는 로그인 사용자, QR 스티커의 배송/할당 상태, 서비스 기능 상태를 서버에서 검사합니다.
- item 이미지 Storage 경로는 사용자 ID 하위 경로를 사용하며 Storage 정책도 소유자 경로를 확인합니다.
- 사용자 프로필 UPDATE 권한은 테이블 수준으로 넓지만, 운영 DB의 BEFORE UPDATE 트리거가 일반 사용자의 email/is_active/item_limit 및 약관 동의 필드 변경을 거부하고 프로필/언어 변경에 기능 권한 검사를 적용합니다. 컬럼별 GRANT로 최소 권한화하는 것이 추가 hardening 권장 사항입니다.

### 수정 또는 추가 검증이 필요한 위험

1. **중간 — QR 스캔 알림 폭주 가능성 (제한 우회 취약점은 아님)**
   - QR scan 생성은 물건별 advisory lock과 분당 60건 전역 제한을 적용하며, 새 conversation을 만들어도 같은 물건의 제한을 우회하지 못합니다.
   - 다만 60건/분은 사용자에게 알림 폭주를 일으킬 수 있으므로 더 낮은 임계값, 중복 scan 억제, 알림 집계 및 abuse 모니터링을 검토합니다.

2. **중간 — 계정 삭제의 부분 실패 (브랜치 수정안 추가)**
   - 기존 클라이언트는 Storage를 먼저 삭제한 뒤 계정 RPC를 호출해, DB 삭제가 실패하면 사진만 먼저 사라질 수 있었습니다.
   - PR 브랜치에 durable cleanup job, service-role 전용 claim/finish RPC, 5분 cron worker, 계정 삭제 Edge Function을 추가했습니다.
   - 이 수정은 아직 migration/Edge Function 배포 전이므로 운영에 적용된 해결책으로 간주하지 않습니다.

3. **중간 — 비밀번호 재설정 요청 제한 (브랜치 수정안 추가)**
   - 기존 코드는 `x-forwarded-for` 및 Content-Length에 의존했습니다.
   - PR 브랜치에서 Cloudflare edge IP 사용, IP+이메일 해시 기반 제한, 스트리밍 body-size 제한을 추가했습니다.
   - Supabase edge 환경에서 `cf-connecting-ip` 제공 여부를 staging에서 확인해야 합니다. 누락 시 fail-closed 503으로 처리합니다.

4. **중간 — Web Push 전달 신뢰성 (브랜치 수정안 추가)**
   - 기존 알림 trigger는 `pg_net`을 통한 fire-and-forget 호출이었습니다.
   - PR 브랜치에 durable queue, retry/backoff, 10회 실패 dead-letter, 1분 worker, stable notification tag 및 provider 실패 시 503 응답을 추가했습니다.
   - 마이그레이션과 Edge Function은 아직 배포 전이며 실제 provider 전달 테스트가 필요합니다.

5. **중간 — SECURITY DEFINER 권한 표면**
   - anon/authenticated 실행 가능 함수가 다수 존재합니다.
   - search_path 고정 및 일부 admin 무인증 차단 검사는 통과했지만, 각 함수 overload의 호출자 권한, 객체 소유권, 입력 경계에 대한 staging negative test를 계속 수행해야 합니다. blanket revoke는 공개 QR 기능을 깨뜨릴 수 있습니다.

## 이번 작업에서 PR 브랜치에 추가한 수정안 (미배포)

- `artifacts/safetag/src/lib/account.ts`: 클라이언트에서 Storage를 먼저 지우던 로직을 제거하고 `delete-account` Edge Function으로 위임.
- `artifacts/safetag/supabase/migrations/20261125090000_durable_account_deletion_cleanup.sql`: 계정 삭제 cleanup queue, service_role 전용 claim/finish/cancel RPC, 5분 cron worker.
- `artifacts/safetag/supabase/functions/delete-account/index.ts` 및 `account-deletion-cleanup/index.ts`: 최근 재인증·최종 관리자 보호·삭제 요청 제한·재시도 가능한 Storage 정리.
- `artifacts/safetag/supabase/functions/password-reset-request/index.ts`: Cloudflare edge IP, IP 및 이메일 해시 rate limit, 스트리밍 8 KiB body limit, enumeration-resistant response.
- `artifacts/safetag/supabase/migrations/20261125091000_durable_web_push_delivery.sql`: 알림 durable queue, exponential backoff, 최대 10회 후 dead-letter, 1분 cron worker.
- `supabase/functions/web-push-queue-worker/index.ts` 및 `supabase/functions/web-push/index.ts`: 큐 worker, provider 오류 시 재시도 가능한 503, push endpoint allowlist, 안정적인 notification tag.
- **중요:** 새 migration은 저장소에 추가했을 뿐 운영 DB에 적용하지 않았습니다. Edge Function도 아직 배포하지 않았습니다. SQL migration/cron/worker는 staging에 적용해 동작 검증 후 운영 배포해야 합니다.

## 최신 브랜치 검증 상태 (2026-11-25)

- 최신 PR head 기준 상태를 확인했으나, 이후 커밋이 추가되면 CI 상태도 다시 확인해야 합니다.
- GitHub Actions workflow runs: 아직 없음. 새 Deno type-check workflow를 추가했으나 실행 결과는 확인되지 않았습니다.
- Vercel Preview: 최신 확인 시 pending. 앞선 커밋의 Vercel success는 최신 head 검증으로 간주하지 않습니다.
- 로컬 실행 환경에 Deno/PostgreSQL/Supabase CLI가 없어 신규 Edge Function과 SQL migration을 이 세션에서 직접 실행 검증하지 못했습니다.

## 모바일 앱 출시 차단 항목

- Native FCM/APNs 토큰 등록·갱신·해제·발송이 구현되지 않았습니다. Web Push는 네이티브 백그라운드 푸시가 아닙니다.
- Supabase Auth Redirect URL에 `safetag://auth/callback`이 실제 등록되어 있는지 확인이 필요합니다.
- Google/Kakao/Naver 실제 OAuth 공급자 callback 설정 및 실기기 왕복 테스트가 필요합니다.
- 최신 PR head에서 web/typecheck/Android APK/iOS simulator CI를 다시 실행하고 APK artifact가 생성되는지 확인해야 합니다.
- Android 서명 AAB, iOS 배포용 archive/IPA, provisioning 및 스토어 설정이 필요합니다.
- 기본 앱 아이콘/스플래시 교체, 개인정보/위치정보 고지, 계정 삭제 정책, 모니터링 및 롤백 절차가 필요합니다.
- Android/iPhone 실기기에서 로그인, cold start session, QR finder web, 메시지, 파일 업로드, 권한 거부, 네트워크 단절/복구 및 알림을 확인해야 합니다.

## 저장소 구조 관련 주의

PR #23은 Expo 기반 소유자 앱, PR #26은 Capacitor 기반 소유자 앱을 각각 제안하고 있습니다. 두 구현을 동시에 main에 병합하지 말고, 최종 앱 아키텍처 하나만 선택해야 합니다. 현재 검토 대상은 PR #26입니다.

## 판정

**현재 출시 승인 불가.** 코드와 운영 DB의 일부 보안 회귀 검사는 통과했지만, 위 abuse·삭제 신뢰성 hardening, leaked-password protection, 네이티브 푸시, 최신 head CI, staging IDOR/E2E 및 실기기 검증이 남아 있습니다. PR #26은 Draft 상태를 유지하고 운영 DB 설정이나 main 브랜치에는 이 감사 과정에서 변경을 가하지 않았습니다.
