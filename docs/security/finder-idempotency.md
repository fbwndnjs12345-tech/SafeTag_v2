# 습득자 대화 시작 멱등성 제안서

> 제안 전용 문서. 이 SQL과 RPC 변경은 실행·배포하지 않는다. 운영 DB 적용 금지. 기존 RLS, rate limit, RPC 권한을 약화하지 않는다.

## 목적

같은 QR에서 여러 탭/기기가 거의 동시에 대화를 시작할 때 중복 scans/conversations가 생길 수 있다. 클라이언트는 24시간 토큰 재사용, sessionStorage 우선 복원, Web Locks API, 미지원 브라우저의 BroadcastChannel 조정으로 중복 가능성을 낮춘다. 브라우저 저장소를 지우거나 시크릿 창을 쓰면 클라이언트만으로는 완전한 멱등성을 보장할 수 없으므로 서버 요청 ID를 추가하는 방안을 제안한다.

## 클라이언트 요청 ID 계약

- 최초 명시적 제보 액션에서 crypto.randomUUID()로 client_request_id를 생성한다.
- 같은 탭 재시도/중복 탭 요청에는 동일 ID를 사용한다. ID와 QR 토큰의 연결은 24시간 만료로 저장한다.
- 서버는 (qr_token, client_request_id) 조합을 유일하게 취급하고, 동일 요청이면 기존 conversation token을 반환한다.
- 기존 conversation token이 유효하면 새 요청 ID보다 기존 대화 재사용이 우선이다.
- 요청 ID는 인증 수단이 아니다. QR 토큰 검증, 기존 RPC 권한, rate limit, 소유자 정보 비노출을 그대로 유지한다.
- 응답 유실 후 재시도는 동일 요청 ID를 사용한다. 만료/삭제된 세션에서 새 제보를 시작할 때만 새 ID를 발급한다.

## 제안 스키마 초안 (실행 금지)

아래는 설계 검토용 형태다. 실제 스키마/함수 소유자와 보안 검토 전에는 migration으로 옮기지 않는다.

```sql
create table if not exists private.finder_request_idempotency (
  qr_token_hash text not null,
  client_request_id uuid not null,
  conversation_token uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (qr_token_hash, client_request_id)
);

create index if not exists finder_request_idempotency_expiry_idx
  on private.finder_request_idempotency (expires_at);

revoke all on private.finder_request_idempotency from anon, authenticated, public;
```

기존 start_finder_conversation의 안전한 트랜잭션 경계 안에서 요청 ID를 조회/기록하고, 이미 존재하면 연결된 대화 토큰을 반환하는 additive RPC signature 또는 별도 wrapper를 검토한다. 기존 RPC를 삭제하거나 권한을 변경하지 않는다.

## 적용 전 확인 쿼리 (실행 금지)

```sql
select to_regclass('private.finder_request_idempotency') as proposed_table;
select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.proname = 'start_finder_conversation';
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'private' and table_name = 'finder_request_idempotency';
```

## 적용 후 확인 쿼리 (실행 금지)

```sql
select count(*) as duplicate_request_keys
from (
  select qr_token_hash, client_request_id
  from private.finder_request_idempotency
  group by qr_token_hash, client_request_id
  having count(*) > 1
) duplicates;
select count(*) as expired_rows
from private.finder_request_idempotency
where expires_at <= now();
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'private' and table_name = 'finder_request_idempotency';
```

## 롤백 SQL 초안 (실행 금지)

```sql
drop index if exists private.finder_request_idempotency_expiry_idx;
drop table if exists private.finder_request_idempotency;
```

RPC를 별도 wrapper로 추가했다면 그 wrapper만 별도로 제거한다. 기존 start_finder_conversation과 기존 권한/RLS는 롤백 과정에서도 변경하지 않는다.

## 미결정 사항

- QR token hash 방식과 pepper 보관 위치
- 대화 토큰의 참조 무결성 및 실제 conversations/scans 테이블 관계
- 중복 요청 시 scan row/notification trigger가 한 번만 생성되는지 트랜잭션 보장
- 만료 row 청소 주기 및 운영 관측 지표
- 익명 요청 rate limit과 멱등성 키 재사용 정책

상기 사항을 검토한 뒤 별도 승인과 migration 리뷰를 거쳐야 한다.
