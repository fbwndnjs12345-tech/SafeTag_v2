# 무료 물품 등록 한도 정책 검토안

## 현재 확인된 정책

- `users.item_limit`은 사용자별 한도다.
- `get_my_item_quota()`가 현재 사용자 행의 `item_limit`과 등록 수를 반환하며 클라이언트는 값을 그대로 표시한다.
- 신규 사용자 기본값은 3이다. 기존 사용자 행은 기본값 변경만으로 수정되지 않는다.
- 테스트 계정은 1000으로 설정되어 있으므로 UI는 한도가 20을 초과하면 한도 숫자를 노출하지 않고 등록 개수만 표시한다.
- 기존 사용자별 `item_limit` 분포는 사용자가 별도로 제공하기 전까지 미확인으로 둔다.

## 결정이 필요한 선택지

1. **기존 사용자 유지(권장 검토안):** 기존 행의 `item_limit` 값을 그대로 유지하고 신규 사용자에게만 기본값 3을 적용한다.
2. **기존 사용자 일괄 조정:** 사용자가 제공한 분포와 사업 정책을 확인한 뒤 별도 승인으로 결정한다. 현 단계에서는 업데이트 SQL을 실행하지 않는다.

## additive migration 제안 — 적용 금지

기존 사용자 행을 변경하지 않고 신규 행의 기본값만 3으로 명시하는 제안이다. 현재 스키마 기본값도 3으로 확인되어 있으므로 실질 변경이 없는지 먼저 스키마 상태를 확인한다.

```sql
-- PROPOSAL ONLY. Do not apply without explicit approval.
alter table public.users
  alter column item_limit set default 3;
```

### 적용 전 확인 쿼리

```sql
select column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'users'
  and column_name = 'item_limit';

select item_limit, count(*) as users
from public.users
group by item_limit
order by item_limit;

select count(*) as null_item_limit_users
from public.users
where item_limit is null;
```

### 적용 후 확인 쿼리

```sql
select column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'users'
  and column_name = 'item_limit';

select item_limit, count(*) as users
from public.users
group by item_limit
order by item_limit;
```

기존 행의 분포가 바뀌지 않아야 한다. 신규 사용자 행 생성 시 기본값 3이 적용되는지는 별도 테스트 환경에서 확인한다.

### 롤백 제안

현재 확인된 이전 기본값은 3이므로 롤백은 같은 기본값을 복원한다. 적용 전 쿼리에서 다른 값이 확인되면 해당 값을 승인받아 복원해야 한다.

```sql
-- PROPOSAL ONLY. Restore the pre-change default captured before migration.
alter table public.users
  alter column item_limit set default 3;
```

## 미결정 / 적용 제한

- 기존 사용자 분포 데이터: 사용자 제공 대기.
- 기존 사용자 유지/조정 결정: 미결정.
- 이 문서는 제안서이며 운영 DB 변경이나 migration 적용은 수행하지 않았다.
