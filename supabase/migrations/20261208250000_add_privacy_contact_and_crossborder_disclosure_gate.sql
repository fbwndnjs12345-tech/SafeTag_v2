begin;

insert into public.legal_document_versions(document_type,title,description,content,version,effective_date)
select document_type,title,description,content,version,effective_date
from public.legal_documents
where document_type='privacy'
on conflict(document_type,version) do nothing;

update public.legal_documents
set version='v1.09',
    effective_date='2026-12-09',
    updated_at=now(),
    content=replace(
      content,
      '이 처리방침은 「개인정보 보호법」 제30조, 「위치정보의 보호 및 이용 등에 관한 법률」 및 전자상거래 관련 법령을 고려하여 작성합니다.',
      '이 처리방침은 「개인정보 보호법」 제30조, 「위치정보의 보호 및 이용 등에 관한 법률」, 「전자상거래 등에서의 소비자보호에 관한 법률」 및 서비스에 적용되는 범위의 「정보통신망 이용촉진 및 정보보호 등에 관한 법률」상 정보보호 관련 규정을 고려하여 작성합니다.'
    )||E'\n\n## 제21조 개인정보 보호업무 담당부서 및 권리 행사\n1. 개인정보 보호업무 및 개인정보 관련 고충 처리를 담당하는 부서는 SafeTag 개인정보 보호 담당부서입니다.\n2. 문의 및 권리 행사 접수 이메일: support@safetag.kr\n3. 현재 별도의 전화 상담 채널은 운영하지 않으며, 개인정보 열람·정정·삭제·처리정지 요청, 개인정보 침해 신고 및 고충은 위 이메일로 접수할 수 있습니다.\n4. SafeTag는 접수된 요청을 확인하고 관계 법령에서 정한 절차와 기간에 따라 처리 결과를 회신합니다.\n5. 개인정보 침해 신고 또는 분쟁 조정이 필요한 경우 개인정보침해 신고센터(국번 없이 118) 및 개인정보 분쟁조정위원회(1833-6972)를 이용할 수 있습니다.\n\n※ 국외 이전 수탁자의 정확한 이전 국가·항목·시점·방법·보유기간은 각 공급자와 체결한 계약 및 실제 처리 리전 확인을 완료한 후 별도 표로 공개해야 합니다. 확인되지 않은 국외 이전 내역을 임의로 단정하지 않습니다.'
where document_type='privacy';

commit;
