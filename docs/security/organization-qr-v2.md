# 조직 QR v2 접수 RPC 제안서 (검토 전용)

상태: 제안 / 미승인 / 미적용. 운영 DB에는 적용하지 않는다.

## 현재 RPC 계약

Migration `20261207163000_organization_qr_submission_rate_limit.sql`에서 기존 private RPC는 이름 1~80자, 연락처 4~120자를 필수 검증한다. 두 접수 경로는 QR 토큰별 10분 최대 12건 제한을 사용한다. `organization_lost_found_items.image_paths` 컬럼은 있으나 현재 공개 접수 RPC는 사진 경로를 받지 않는다. 기존 RPC는 유지한다.

## 추가할 RPC (새 이름)

- `public.organization_submit_found_item_v2(p_token uuid,p_title text,p_description text,p_category text,p_reporter_name text default null,p_reporter_contact text default null,p_image_paths text[] default '{}')`
- `public.organization_submit_return_request_v2(p_token uuid,p_claimant_name text default null,p_claimant_contact text default null,p_claim_message text default null)`

선택 입력은 NULL/공백을 NULL로 정규화한다. 이름 1~80자, 연락처 4~120자, 제목 2~120자, 설명 최대 1000자. 허용 연락처 형식은 승인 후 확정한다. 선택 항목을 모두 비울 수 있는지는 개인정보/제품 승인 후 결정한다. 기존 QR token rate limit 10분 12건을 유지하고 서버 측에서 적용한다.

### 사진 경로 검증

전용 bucket과 조직별 prefix를 사용한다. 서버에서 QR 조직과 path 소유권을 확인하고, 외부 URL/다른 조직 prefix/`..` 경로를 거부한다. 최대 3개, JPEG/PNG/WebP, 파일당 최대 5MB, MIME·확장자·실제 시그니처를 검증한다. 서명 업로드 또는 업로드 완료 검증, orphan 정리, 보존·삭제 정책을 설계하기 전에는 사진을 받지 않는다. UI에도 업로드를 노출하지 않는다.

## 적용 전 확인 쿼리 (읽기 전용)

```sql
select
 to_regprocedure('public.organization_submit_found_item(uuid,text,text,text,text,text)') as legacy_found,
 to_regprocedure('public.organization_submit_return_request(uuid,text,text,text)') as legacy_claim,
 to_regclass('public.organization_lost_found_items') as intake_table;

select column_name,data_type,is_nullable
from information_schema.columns
where table_schema='public' and table_name='organization_lost_found_items'
  and column_name in ('reporter_name','reporter_contact','image_paths');

select routine_schema,routine_name
from information_schema.routines
where routine_schema in ('public','private')
  and routine_name like 'organization_submit_%'
order by 1,2;
```

## 적용 후 확인 쿼리 (승인된 검증 환경에서만)

```sql
select
 to_regprocedure('public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[])') as found_v2,
 to_regprocedure('public.organization_submit_return_request_v2(uuid,text,text,text)') as claim_v2;

select routine_name,grantee,privilege_type
from information_schema.routine_privileges
where routine_schema='public'
  and routine_name in ('organization_submit_found_item_v2','organization_submit_return_request_v2')
order by 1,2,3;

select count(*) as rows_with_images
from public.organization_lost_found_items
where cardinality(coalesce(image_paths,'{}'::text[]))>0;
```

검증 케이스: NULL/공백/정상/길이 초과 입력, 잘못된 연락처 형식, 정상·비정상 조직 prefix, MIME/크기/개수 초과, QR 상태/조직 불일치, 10분 12건 초과. 운영 데이터가 아닌 별도 검증 환경에서만 테스트한다.

## 롤백 SQL (승인된 적용 후에만)

```sql
begin;
revoke all on function public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[]) from public,anon,authenticated;
revoke all on function public.organization_submit_return_request_v2(uuid,text,text,text) from public,anon,authenticated;
drop function if exists public.organization_submit_found_item_v2(uuid,text,text,text,text,text,text[]);
drop function if exists public.organization_submit_return_request_v2(uuid,text,text,text);
commit;
```

새 private helper 또는 storage 객체를 추가했다면 해당 객체만 별도 롤백한다. 기존 RPC/RLS/테이블/데이터는 변경하거나 삭제하지 않는다. 이 파일은 제안서이며 migration이 아니다.
