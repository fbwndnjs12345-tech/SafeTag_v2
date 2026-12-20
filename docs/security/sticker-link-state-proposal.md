# Sticker linkage state — additive migration proposal

상태: 제안 전용 / 미적용  
Feature flag: `STICKER_LINK_STATE_ENABLED = false`  
운영 DB 적용: 없음

## 판단 근거와 보류 사유

현재 프런트에서 확인한 `qr_active`와 `qr_token`만으로는 실물 스티커가 실제 사용자에게 전달되어 활성화되었는지 확정할 수 없다. QR 사용 가능 여부와 실물 스티커 연결 여부를 같은 상태로 취급하지 않는다.

따라서 `getItemState(item, scans, conversations)`는 기본적으로 `sticker-link-needed` 상태를 노출하지 않는다. 이 상태는 권한 있는 활성화 이벤트의 데이터 소스와 운영 흐름이 확인된 뒤에만 기능 플래그를 켠다.

## 제안 스키마 (미적용)

검토 후보: `public.items.sticker_linked_at timestamptz NULL`

- null: 실물 스티커 연결 확인 전
- timestamp: 앱 내 코드 스캔 등 권한 있는 활성화 플로우가 완료된 시각
- 기존 RLS/RPC/정책은 변경하지 않는다.
- 실제 활성화 플로우가 별도 테이블 또는 이벤트로 이미 기록되는지 먼저 확인하고, 중복 필드를 만들지 않는다.

## 적용 전 확인 쿼리

```sql
SELECT to_regclass('public.items') AS items_table;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'items'
  AND column_name IN ('qr_active', 'qr_token', 'sticker_linked_at')
ORDER BY column_name;
```

## 적용 제안 SQL (승인 전 실행 금지)

```sql
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS sticker_linked_at timestamptz NULL;
```

## 적용 후 확인 쿼리

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'items'
  AND column_name = 'sticker_linked_at';
```

## 롤백 SQL (신규 컬럼에 데이터가 기록되지 않은 경우에만)

```sql
ALTER TABLE public.items
  DROP COLUMN IF EXISTS sticker_linked_at;
```

## 플래그 활성화 조건

1. 앱의 스티커 활성화 경로와 서버 이벤트를 확인한다.
2. 기존 데이터와 신규 이벤트의 일관성 및 권한 검사를 테스트한다.
3. RLS 변경 없이 해당 컬럼을 안전하게 읽을 수 있는지 검증한다.
4. 법률·운영 문구를 검토한 뒤 별도 카드에서 플래그 활성화를 승인한다.

이 제안은 운영 DB에 적용되지 않았으며, 스티커 연결 상태 기능은 비활성 상태다.
