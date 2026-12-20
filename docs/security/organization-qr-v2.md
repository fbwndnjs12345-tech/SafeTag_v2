# 조직 QR v2 접수 RPC 제안서 (검토 전용)

상태: 제안 / 미승인 / 미적용  
범위: 기존 `organization_submit_found_item`, `organization_submit_return_request` RPC를 유지하고 새 이름의 RPC를 추가한다. 운영 DB에는 적용하지 않는다.

## 1. 현재 계약과 UI 기준

현재 migration `20261207163000_organization_qr_submission_rate_limit.sql` 기준:

- `private.organization_submit_found_item(p_token uuid,p_title text,p_description text,p_category text,p_reporter_name text,p_reporter_contact text)`는 이름(1~80자)과 연락처(4~120자)를 필수 검증한다.
- `private.organization_submit_return_request(p_token uuid,p_claimant_name text,p_claimant_contact text,p_claim_message text)`도 이름과 연락처를 필수 검증한다.
- 두 경로 모두 QR 토큰 단위 10분 창 최대 12건 제한을 사용한다.
- `organization_lost_found_items.image_paths text[]` 컬럼은 있으나 공개 습득 접수 RPC는 사진 경로를 받지 않는다.

현재 UI는 이름·연락처를 필수로 표시한다. 이름은 접수 내용 확인 또는 소유 확인, 연락처는 담당자의 후속 안내에 쓰인다. 보관 기간은 각 조직의 개인정보 처리 기준 확인이 필요하다는 초안만 안내한다. 사진 업로드 컨트롤은 노출하지 않는다.

## 2. 새 RPC 계약 (기존 RPC 유지)

추가할 이름:

- `public.organization_submit_found_item_v2`
- `public.organization_submit_return_request_v2`

제안 입력:

| RPC | 입력 | 검증 |
|---|---|---|
| found v2 | `p_token uuid, p_title text, p_description text, p_category text, p_reporter_name text default null, p_reporter_contact text default null, p_image_paths text[] default '{}'` | 제목 2~120자, 설명 0~1000자, 이름 선택 1~80자, 연락처 선택 4~120자, 경로 최대 3개 |
| claim v2 | `p_token uuid, p_claimant_name text default null, p_claimant_contact text default null, p_claim_message text default null` | 이름 선택 1~80자, 연락처 선택 4~120자, 설명 0~1000자 |

선택 입력은 NULL 또는 공백이면 NULL로 정규화한다. 하나만 입력하는 것을 허용할지, 둘 다 비워도 되는지는 제품·개인정보 담당자 승인 후 확정한다. 선택 항목이 비어 있어도 접수 확인을 위한 익명 접수 ID를 반환해야 한다.

### 사진 경로 검증

- 브라우저가 임의 경로를 전달하는 방식은 허용하지 않는다. 서버가 발급한 짧은 수명의 업로드 서명 또는 업로드 완료 검증 절차를 먼저 설계한다.
- 경로는 지정된 전용 Storage bucket의 조직별 prefix 및 해당 QR의 조직 ID에 귀속되는지 서버에서 검증한다.
- 경로 개수 최대 3개, 허용 MIME은 JPEG/PNG/WebP, 파일당 최대 5MB, 확장자·MIME·실제 파일 시그니처를 함께 검증한다.
- `.. `, 절대 URL, 외부 호스트, 임의 bucket, 다른 조직 prefix는 거부한다.
- 이미지가 업로드되었지만 RPC가 실패한 경우의 orphan 정리 정책과 보존 기간을 별도로 정한다.
- 사진 저장이 준비되기 전에는 이 인자를 사용하지 않고 UI에도 업로드를 표시하지 않는다.

### 입력·속도 제한

- 이름 1~80자, 연락처 4~120자, 제목 2~120자, 설명 0~1000자.
- 연락처는 전화번호·이메일 등 제품에서 허용할 형식을 정한 뒤 정규식과 정규화 규칙을 함께 적용한다. 임의 문자열을 연락처로 저장하지 않는다.
- 기존 QR 토큰별 10분 12건 제한을 유지한다. 추가로 IP/기기 신호 기반 제한을 검토하되 신뢰할 수 없는 클라이언트 값을 인증 수단으로 사용하지 않는다.
- rate limit은 새 v2 RPC 내부에서 서버 측으로 적용하고, 초과 시 기존과 같은 안정적인 오류 코드 `QR_SUBMISSION_RATE_LIMITED`를 반환한다.

## 3. 구현 전 확인 쿼리 (읽기 전용)

```sql
select
  to_regprocedure('public.organization_submit_found_item(uuid,text,text,text,text,text)') as legacy_found_rpc,
  to_regprocedure('public.organization_submit_return_request(uuid,text,text,text)') as legacy_claim_rpc,
  to_regclass('public.organization_lost_found_items') as intake_table;

select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'organization_lost_found_items'
  and column_name in ('reporter_name','reporter_contact','image_paths')
order by ordinal_position;

select routine_schema, routine_name, routine_type
from information_schema.routines
where routine_schema in ('public','private')
  and routine_name in (
    'organization_submit_found_item',
    'organization_submit_return_request',
    'organization_submit_found_item_v2',
    'organization_submit_return_request_v2'
  )
order by routine_schema, routine_name;
```

## 4. 구현 후 확인 쿼리 (적용 승인 후에만 실행)

```sql
select
  to_regprocedure('public.organization_submit_found_item(uuid,text,text,text,text,text)') as legacy_found_rpc,
  to_regprocedure('public.organization_submit_return_request(uuid,text,text,text)') as legacy_claim_rpc,
  to_regprocedure('public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[])') as found_v2_rpc,
  to_regprocedure('public.organization_submit_return_request_v2(uuid,text,text,text)') as claim_v2_rpc;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and routine_name in ('organization_submit_found_item_v2','organization_submit_return_request_v2')
order by routine_name, grantee, privilege_type;

select count(*) as intake_rows_with_image_paths
from public.organization_lost_found_items
where cardinality(coalesce(image_paths, '{}'::text[])) > 0;
```

추가로 승인된 테스트 QR로 다음을 검증한다: 이름·연락처 각각 NULL/공백/정상/길이 초과, 유효하지 않은 연락처 형식, 정상·비정상 이미지 prefix, MIME/크기/개수 초과, QR 상태·조직 소속 불일치, 10분 12건 초과. 테스트 데이터는 운영이 아닌 별도 검증 환경에서 사용한다.

## 5. 롤백 SQL (적용 승인 후에만 실행)

기존 RPC와 테이블을 변경·삭제하지 않는다. 새 v2 RPC만 제거한다.

```sql
begin;
revoke all on function public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[]) from public, anon, authenticated;
revoke all on function public.organization_submit_return_request_v2(uuid,text,text,text) from public, anon, authenticated;
drop function if exists public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[]);
drop function if exists public.organization_submit_return_request_v2(uuid,text,text,text);
commit;
```

새 private helper, 전용 bucket 또는 storage policy를 추가한 경우 해당 객체만 별도 롤백 계획으로 제거한다. 기존 RPC, 기존 RLS 정책, 기존 테이블 데이터는 롤백 대상에 포함하지 않는다.

## 6. 승인 게이트

- [ ] 개인정보 담당자가 이름·연락처 선택 수집과 보관 기간을 승인
- [ ] 업로드 서명·Storage 경로 소유권 검증 설계 승인
- [ ] 사진 파일 크기·형식·개수·삭제 정책 승인
- [ ] RPC 권한과 rate limit을 별도 검증 환경에서 테스트
- [ ] 적용 전/후 확인 쿼리 결과 검토
- [ ] 명시적 운영 적용 승인

이 문서는 제안서이며 migration이 아니다. 운영 DB에 적용하지 않는다.
