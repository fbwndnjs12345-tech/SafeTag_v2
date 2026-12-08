-- Ensure the published terms disclose the active conversation moderation controls.
begin;
do $terms$
declare
  v_content text;
  v_count integer;
begin
  select content into v_content
  from public.legal_documents
  where document_type='terms' and version='v1.4'
  for update;
  if v_content is null then raise exception 'Current terms document not found'; end if;

  if position('소유자는 원치 않는 대화를 차단할 수 있으며' in v_content)=0 then
    v_content := replace(
      v_content,
      '8. 물품 반환 과정에서 이용자 사이에 발생하는 분쟁은 원칙적으로 당사자 사이에서 해결하여야 합니다.',
      '8. 물품 반환 과정에서 이용자 사이에 발생하는 분쟁은 원칙적으로 당사자 사이에서 해결하여야 합니다.' || E'\n9. 물품 소유자는 원치 않는 대화를 차단할 수 있으며, 차단 후 해당 대화의 습득자는 새 메시지를 보낼 수 없습니다.' || E'\n10. 이용자는 대화 또는 메시지와 관련된 부적절한 행위를 신고할 수 있으며, 운영자는 신고를 검토하고 관련 법령과 운영 기준에 따라 필요한 조치를 할 수 있습니다.'
    );
  end if;

  if position('소유자는 원치 않는 대화를 차단할 수 있으며' in v_content)=0
     or position('이용자는 대화 또는 메시지와 관련된 부적절한 행위를 신고할 수 있으며' in v_content)=0 then
    raise exception 'Terms moderation clause anchor missing; refusing partial update';
  end if;

  update public.legal_documents
     set content=v_content,
         effective_date='2026-12-08',
         updated_at=now()
   where document_type='terms' and version='v1.4';
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'Expected one current terms document; updated %',v_count; end if;
end;
$terms$;
commit;
