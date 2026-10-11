-- Keep the published privacy policy aligned with the optional web-push subscription feature.
begin;
do $$
declare
  v_count integer;
begin
  update public.legal_documents
  set
    version = 'v1.05',
    effective_date = '2026-10-11',
    updated_at = now(),
    content = replace(
      content,
      '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.

6. 관리자 화면에서 처리되는 정보',
      '현재 메시지 기능은 비회원도 이용할 수 있으며, 비회원에게 이름이나 이메일 주소의 입력을 요구하지 않습니다.

6. 웹 푸시 알림 관련 정보
이용자가 웹 푸시 알림을 직접 활성화한 경우, SafeTag는 알림 전송을 위해 푸시 서비스 엔드포인트, 구독 암호화 키, 회원 식별정보, 알림 수신 설정 및 구독 등록·갱신 시각을 처리할 수 있습니다. 푸시 서비스가 만료 정보를 제공하는 경우 해당 정보도 처리할 수 있습니다.
처리 목적은 이용자가 선택한 스캔, 메시지, 고객지원 및 서비스 관련 알림의 전달입니다. 브라우저·기기 설정, 네트워크 상태 또는 푸시 서비스의 기술적 조건에 따라 알림이 전달되지 않을 수 있습니다.
이용자는 SafeTag 설정 또는 브라우저·기기 설정에서 알림을 해제할 수 있습니다. 구독 해제 또는 계정 삭제 시 해당 구독 정보를 삭제하며, 만료되거나 유효하지 않은 구독 정보는 알림 전송 과정에서 정리할 수 있습니다.
7. 관리자 화면에서 처리되는 정보'
    )
  where title = 'SafeTag 개인정보 처리방침'
    and version = 'v1.04'
    and content like '%6. 관리자 화면에서 처리되는 정보%';
  get diagnostics v_count = row_count;
  if v_count <> 1 then
    raise exception 'Expected exactly one current privacy policy row, updated %', v_count;
  end if;
end $$;
commit;
