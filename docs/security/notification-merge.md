# D1 Finder Report Notification Merge — 확정본

## 목적과 범위

Finder가 QR 스캔 후 메시지를 보내는 흐름에서 스캔 알림과 첫 메시지 알림이 중복 발송되는 문제를 줄인다. 변경은 `public.notify_item_owner_of_finder_message()` 함수 본문 교체에 한정한다. 스캔 트리거, 테이블, 인덱스, RLS 및 정책은 변경하지 않는다.

## 현재 동작과 변경 후 동작

| 시나리오 | 현재 | D1 변경 후 |
|---|---:|---:|
| 스캔 + 첫 Finder 메시지 | 알림 2개 / 푸시 2개 | 알림 1개 / 푸시 1개 |
| 같은 스캔에서 2분 이내 후속 Finder 메시지(기존 메시지 알림 미확인) | 알림 추가 / 푸시 추가 | 기존 알림 갱신 / 푸시 추가 없음 |

## 병합 규칙

- **A — 첫 메시지 병합:** 해당 스캔의 미확인 `scan` 알림이 존재하고 생성 후 30분 이내이며 스캔 푸시가 활성화된 경우, 해당 행을 `message` 유형으로 바꾸고 새 메시지 ID를 연결한다. UPDATE는 새 푸시를 발생시키지 않는다.
- **B — 짧은 시간 내 후속 메시지 병합:** 같은 스캔의 직전 Finder 메시지 알림이 미확인 상태이고 메시지 생성 시각 기준 2분 이내이면 해당 알림의 메시지 ID와 본문만 갱신한다. 새 푸시는 발생하지 않는다.
- **C — 일반 알림:** A 또는 B 조건에 맞지 않으면 기존 방식대로 새 `message` 알림을 삽입한다. 메시지 삽입 자체가 알림 처리 실패로 차단되지 않도록 예외는 경고 로그로 남긴다.

## 위험과 한계

- **읽은 알림은 병합하지 않는다.** 소유자가 이미 읽은 스캔 알림은 보존하고 별도의 메시지 알림을 생성한다.
- **2분 이내 후속 메시지는 새 푸시가 없다.** 기존 미확인 알림의 내용만 갱신하므로, 사용자가 이미 푸시를 확인했거나 알림을 열지 않은 상황에 따라 후속 메시지 인지가 늦어질 수 있다.
- 첫 메시지 병합은 스캔 푸시가 활성화된 경우에만 수행한다. 스캔 푸시가 꺼져 있으면 C 규칙으로 진행한다.
- 30분이 지난 스캔 알림은 첫 메시지 병합 대상이 아니다.
- 다른 Finder가 같은 스캔에 메시지를 보내는 경우에도 B의 동일 스캔·미확인·2분 조건에 맞으면 기존 알림이 갱신될 수 있다. 서로 다른 스캔은 별도로 처리된다.
- 내부 시스템 업데이트 플래그는 병합 업데이트 범위에서만 설정하고 기존 값을 복원한다. 로컬 테스트에서 플래그 복원 및 일반 업데이트 가드 동작을 확인했다.

## 로컬 시나리오 검증 결과

아래는 제공된 로컬 PostgreSQL 결과를 원문 그대로 기록한 것이다.

```text
===== BEFORE (current production functions) =====
B1 scan + first message          -> notifications=2 pushes=2 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true]
B2 + second message (burst)      -> notifications=3 pushes=3 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true, message/unread/scan_id=false/msg=true]
===== AFTER (D1 migration) =====
S1 scan + first message          -> notifications=1 pushes=1 rows=[message/unread/scan_id=true/msg=true]
S2 + second message in <2min     -> notifications=1 pushes=1 rows=[message/unread/scan_id=true/msg=true]
S3 + third after 3 min back-date -> notifications=2 pushes=2 rows=[message/unread/scan_id=true/msg=true, message/unread/scan_id=false/msg=true]
S4 owner already READ scan notif -> notifications=2 pushes=2 rows=[scan/read/scan_id=true/msg=false, message/unread/scan_id=false/msg=true]
S5 scan PUSH off, msg push on    -> notifications=2 pushes=1 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true]
S6 scan notifications disabled   -> notifications=1 pushes=1 rows=[message/unread/scan_id=false/msg=true]
S7 location shared, then message -> notifications=1 pushes=1 rows=[message/unread/scan_id=true/msg=true]
S8 stale (2h) scan notification  -> notifications=2 pushes=2 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true]
S9 internal flag after merge     -> [] (must not be 1)
S9b plain update blocked by guard      -> OK (notification update blocked by guard)
S10 owner message only           -> notifications=1 pushes=1 rows=[scan/unread/scan_id=true/msg=false]
S11 two different finders        -> notifications=2 pushes=2 rows=[message/unread/scan_id=true/msg=true, message/unread/scan_id=true/msg=true]
===== ROLLBACK check =====
===== BEFORE (current production functions) =====
B1 scan + first message          -> notifications=2 pushes=2 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true]
B2 + second message (burst)      -> notifications=3 pushes=3 rows=[scan/unread/scan_id=true/msg=false, message/unread/scan_id=false/msg=true, message/unread/scan_id=false/msg=true]
```

## D1 사전·사후 드라이런 및 확인 SQL

아래 SQL은 제공된 D1 dry run과 read-only 확인문이다. 드라이런은 실제 Finder RPC를 실행한 뒤 의도적으로 예외를 발생시켜 전체 트랜잭션을 롤백한다. 예외 메시지가 결과이며 데이터는 저장되지 않고 푸시도 발송되지 않는다.

```sql
-- D1 DRY RUN (safe): runs the real finder RPCs, counts the notifications they create,
-- then RAISES AN EXCEPTION on purpose so the whole statement is rolled back.
-- Nothing is saved and no push is sent. The "error" text IS the result.
-- Run it BEFORE applying the migration (expect first=2, second=3)
-- and AFTER applying it (expect first=1, second=1).
do $dry$
declare
  v_col text;
  v_item uuid; v_owner uuid; v_qr uuid; v_conv uuid;
  v_before uuid[];
  v_first int; v_second int;
  v_rows text;
begin
  select column_name into v_col
  from information_schema.columns
  where table_schema = 'public' and table_name = 'items' and column_name like '%qr%token%'
  order by column_name limit 1;
  if v_col is null then raise exception 'D1_DRY_RUN: no qr token column found on items'; end if;

  execute format('select id, user_id, %I from public.items where user_id is not null order by id limit 1', v_col)
    into v_item, v_owner, v_qr;
  if v_item is null then raise exception 'D1_DRY_RUN: no item with an owner found'; end if;

  select coalesce(array_agg(id), '{}') into v_before from public.notifications where item_id = v_item;

  select conversation_token into v_conv from public.start_finder_conversation(v_qr);
  perform public.send_finder_message(v_qr, v_conv, 'D1 dry run message 1');
  select count(*) into v_first from public.notifications where item_id = v_item and id <> all(v_before);

  perform public.send_finder_message(v_qr, v_conv, 'D1 dry run message 2');
  select count(*) into v_second from public.notifications where item_id = v_item and id <> all(v_before);

  select coalesce(string_agg(n.type || '/' || case when n."read" then 'read' else 'unread' end ||
                             '/scan_id=' || (n.scan_id is not null)::text || '/msg=' || (n.message_id is not null)::text, ', '), 'none')
    into v_rows
  from public.notifications n where n.item_id = v_item and n.id <> all(v_before);

  raise exception 'D1_DRY_RUN (rolled back, nothing saved): notifications after message 1 = %, after message 2 = %. rows=[%]. Expected BEFORE migration 2 / 3, AFTER migration 1 / 1.',
    v_first, v_second, v_rows;
end
$dry$;

-- Read-only: confirms which version of the trigger function is live.
select p.proname,
       (p.prosrc like '%finder-report:%') as d1_applied,
       p.prosecdef as security_definer,
       p.proconfig as config
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'notify_item_owner_of_finder_message';
```

기대값:
- 마이그레이션 전: 첫 메시지 후 2개, 두 번째 메시지 후 누적 3개.
- 마이그레이션 후: 첫 메시지 후 1개, 두 번째 메시지 후 누적 1개.
- 확인 쿼리의 `d1_applied` 값은 함수 본문에 `finder-report:` 잠금 키가 존재하는지 나타낸다.

## 운영 적용 순서

1. **백업** — 운영 DB 백업과 복구 가능 여부를 확인한다.
2. **드라이런** — 마이그레이션 적용 전 D1 dry run을 실행하고 기존 기대값(2 / 3)을 확인한다.
3. **적용** — 지정된 마이그레이션 SQL을 운영 DB에 적용한다.
4. **검증 쿼리** — 함수 본문 확인 쿼리에서 `d1_applied = true`인지 확인한다.
5. **드라이런** — 동일한 D1 dry run을 다시 실행하고 변경 후 기대값(1 / 1)을 확인한다.
6. **폰 테스트** — 실제 휴대전화에서 스캔, 첫 Finder 메시지, 2분 이내 후속 메시지, 읽음 상태 및 푸시 설정 조합을 점검한다.
7. **필요 시 롤백** — 문제가 확인되면 제공된 롤백 SQL로 이전 함수 본문을 복원하고 재검증한다.

## 파일

- 마이그레이션: `supabase/migrations/20261221120000_merge_finder_report_notifications.sql`
- 롤백: `docs/security/rollback/20261221120000_merge_finder_report_notifications.rollback.sql`

**운영 DB 적용은 사용자가 수행한다.** 이 변경은 문서 및 SQL 파일 준비만 완료하며, 이 작업에서 운영 DB 적용이나 배포는 수행하지 않는다.
