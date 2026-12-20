# 조직 QR 접수 선택 항목·사진·브랜드 메타데이터 제안

> 제안 전용. 운영 DB에 적용하지 않는다. 현재 organization_scan_qr 및 organization_submit_found_item RPC 계약과 충돌하므로, 이 제안이 승인·적용되기 전에는 UI가 사진 첨부 또는 이름/연락처 생략을 성공으로 표시하면 안 된다.

## 확인한 현재 계약

- organization_scan_qr(p_token uuid)는 organization_id, organization_name, organization_type, qr_type 및 item/location의 일부 필드만 반환한다. branding 색상은 반환하지 않는다.
- organization_submit_found_item(p_token,p_title,p_description,p_category,p_reporter_name,p_reporter_contact)는 UUID를 반환한다.
- 현재 함수는 p_reporter_name과 p_reporter_contact를 필수 검증한다(이름 1~80자, 연락처 4~120자).
- organization_lost_found_items에는 image_paths text[] 컬럼이 있으나 현재 공개 접수 RPC는 이미지 경로를 받거나 저장하지 않는다.
- organization_submit_return_request도 이름/연락처를 필수 검증하고 UUID를 반환한다.
- QR 종류는 item 또는 location으로 구분되며, location QR만 습득 접수, item QR만 반환 요청 RPC를 허용한다.

## 제안

1. 습득 접수 RPC에 p_image_paths text[] default '{}'를 additive 인자로 추가하고, 업로드 경로가 승인된 organization-intake bucket prefix에 속하는지 검증한다.
2. reporter_name/reporter_contact를 nullable/optional로 바꾸고, 입력된 경우에만 길이·형식 검증한다. 기존 데이터와 기존 6-인자 signature는 호환 wrapper로 유지한다.
3. organization_scan_qr의 응답에 branding에서 allowlist된 primary_color만 추가한다. 로고 URL, 임의 HTML, 연락처 등 불필요한 설정은 반환하지 않는다.
4. UI는 item/location QR 종류에 따라 사용 가능한 행동을 명확히 표시한다. 지원하지 않는 행동은 disabled 상태와 원인을 설명한다.
5. 사진 업로드 경로는 비공개 저장소 및 조직 권한에 맞는 signed URL/검증 RPC를 사용하고, public bucket으로 만들지 않는다.

## 사전 확인 쿼리 (실행 금지)

```sql
select column_name, is_nullable, data_type
from information_schema.columns
where table_schema='public'
  and table_name='organization_lost_found_items'
  and column_name in ('reporter_name','reporter_contact','image_paths');
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and p.proname in ('organization_scan_qr','organization_submit_found_item','organization_submit_return_request');
select column_name, data_type
from information_schema.columns
where table_schema='public' and table_name='organizations'
  and column_name in ('branding','settings');
```

## 사후 확인 쿼리 (실행 금지)

```sql
select count(*) as found_items_with_paths
from public.organization_lost_found_items
where record_type='found' and cardinality(image_paths)>0;
select count(*) as found_items_missing_optional_reporter
from public.organization_lost_found_items
where record_type='found' and (reporter_name is null or reporter_contact is null);
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and p.proname in ('organization_scan_qr','organization_submit_found_item');
```

## 롤백 초안 (실행 금지)

기존 함수 시그니처/구현은 배포 전 별도 백업 migration으로 보존한다. 신규 overload/wrapper와 전용 업로드 prefix만 제거한다. 기존 image_paths 컬럼과 기존 RPC는 삭제하거나 권한을 낮추지 않는다.

```sql
drop function if exists public.organization_submit_found_item(uuid,text,text,text,text,text,text[]);
drop function if exists private.organization_submit_found_item(uuid,text,text,text,text,text,text[]);
-- 신규 업로드 prefix/bucket을 만들었다면 해당 객체와 정책은
-- 데이터 보존 여부를 확인한 뒤 별도 승인 후 제거한다.
```

## 보안 검토

- anon RPC는 현재 rate limit 12회/10분을 유지한다.
- 조직별/QR별 업로드 크기, MIME, 파일명 정규화, 바이러스 검사, 보존 기간을 정한다.
- 조직 QR의 공개 응답은 organization branding의 색상 값만 allowlist하고 원본 settings 전체를 노출하지 않는다.
- 미성년자 접수 시 이름/연락처 입력 정책, 보호자 동의 필요 여부, 담당자 접근 범위를 법무/개인정보 담당자가 승인해야 한다.
