-- Bring the published privacy document text into sync with moderation data actually stored.
begin;
do $legal$
declare
  v_privacy text;
  v_original text;
  v_count integer;
begin
  select content into v_original
  from public.legal_documents
  where document_type='privacy' and version in ('v1.06','v1.07')
  for update;
  if v_original is null then raise exception 'Current privacy document not found'; end if;
  v_privacy := v_original;

  if position('6. 서비스 운영 및 보안' in v_privacy)=0
     or position('현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.' in v_privacy)=0
     or position('5. 메시지' in v_privacy)=0
     or position('7. 외부 인프라 제공자의 보안 기능 활용' in v_privacy)=0 then
    raise exception 'Current privacy document anchors do not match; refusing partial update';
  end if;

  v_privacy := replace(
    v_privacy,
    '6. 서비스 운영 및 보안' || E'\n서비스의 정상적인 운영' || E'\n비정상적인 이용 및 서비스 악용 방지' || E'\n오류 및 장애 대응' || E'\n서비스 보안 관리',
    '6. 서비스 운영 및 보안' || E'\n서비스의 정상적인 운영' || E'\n비정상적인 이용 및 서비스 악용 방지' || E'\n오류 및 장애 대응' || E'\n서비스 보안 관리' || E'\n7. 신고 및 악용 방지' || E'\n대화 및 메시지 관련 신고 접수, 검토, 처리와 부정 이용 방지'
  );
  v_privacy := replace(
    v_privacy,
    '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.',
    '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.' || E'\n대화 신고가 접수된 경우 신고 사유, 신고한 회원 식별정보, 신고 회원의 이메일 주소, 신고 대상 대화 식별정보 및 접수 시각을 신고 검토와 악용 방지 목적으로 처리할 수 있습니다. 대화 차단 상태와 차단 시각 및 사유도 메시지 보안과 분쟁 대응을 위해 처리할 수 있습니다. 관리자 조치가 이루어진 경우 조치자 식별정보, 조치 내용, 대상 식별정보, 처리 시각 및 필요한 범위의 조치 메타데이터를 보안 감사와 분쟁 대응 목적으로 기록할 수 있습니다.'
  );
  v_privacy := replace(
    v_privacy,
    '5. 메시지' || E'\n메시지 기능 제공, 분실물 반환 지원 및 서비스 운영에 필요한 기간 동안 보유합니다.',
    '5. 메시지 및 신고·차단·관리자 보안 감사 기록' || E'\n메시지는 분실물 반환 지원과 서비스 운영에 필요한 기간 동안 보유합니다. 신고·차단 및 관리자 보안 감사 기록은 신고 검토, 분쟁 대응, 악용 방지와 보안 감사에 필요한 기간 동안 보유하며, 목적 달성 또는 관계 법령상 보존기간 종료 후 지체 없이 파기하거나 식별할 수 없도록 처리합니다.'
  );
  v_privacy := replace(
    v_privacy,
    '7. 외부 인프라 제공자의 보안 기능 활용',
    '7. 외부 인프라 제공자의 보안 기능 활용' || E'\n8. 신고 및 차단 기능의 권한 검증과 서버 측 메시지 전송 제한'
  );
  v_privacy := replace(
    v_privacy,
    '이 개인정보 처리방침은 2026년 9월 29일부터 시행합니다.',
    '이 개인정보 처리방침은 2026년 12월 8일부터 시행합니다.'
  );

  update public.legal_documents
     set version='v1.07',
         effective_date='2026-12-08',
         updated_at=now(),
         content=v_privacy
   where document_type='privacy' and version in ('v1.06','v1.07');
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'Expected one current privacy document; updated %',v_count; end if;

  update public.legal_documents
     set effective_date='2026-12-08',
         updated_at=now(),
         content=replace(
           content,
           '이 약관은 2026년 9월 29일부터 시행합니다.',
           '이 약관은 2026년 12월 8일부터 시행합니다.'
         )
   where document_type='terms' and version='v1.4';
  get diagnostics v_count = row_count;
  if v_count <> 1 then raise exception 'Expected one current terms document; updated %',v_count; end if;
end;
$legal$;
commit;
