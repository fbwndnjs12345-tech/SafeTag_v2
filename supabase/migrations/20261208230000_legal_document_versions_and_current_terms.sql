begin;

create table if not exists public.legal_document_versions (
  id uuid primary key default gen_random_uuid(),
  document_type text not null check (document_type in ('terms','privacy')),
  title text not null,
  description text not null,
  content text not null,
  version text not null,
  effective_date date not null,
  archived_at timestamptz not null default now(),
  unique(document_type,version)
);
alter table public.legal_document_versions enable row level security;
revoke all on public.legal_document_versions from public,anon,authenticated;
grant select on public.legal_document_versions to anon,authenticated;
drop policy if exists "Public can read legal document versions" on public.legal_document_versions;
create policy "Public can read legal document versions"
  on public.legal_document_versions for select to anon,authenticated using (true);

insert into public.legal_document_versions(document_type,title,description,content,version,effective_date)
select document_type,title,description,content,version,effective_date
from public.legal_documents
on conflict(document_type,version) do nothing;

update public.legal_documents
set version='v1.08',
    effective_date='2026-12-09',
    updated_at=now(),
    content=content||E'\n\n## 제16조 QR 스캔 위치정보의 처리\n1. SafeTag는 QR 스캔 이용자가 위치정보 제공을 별도로 선택하고 기기·브라우저 권한을 허용한 경우에만 스캔 시점의 위도, 경도, 위치 정확도 및 스캔 시각을 처리할 수 있습니다.\n2. 처리 목적은 분실물 반환 지원, 발견 장소 전달 및 이용자가 요청한 위치 공유입니다. 위치정보는 실시간·상시 추적 목적으로 수집하지 않습니다.\n3. 위치정보 제공은 선택사항이며 거부하더라도 QR 스캔, 물품 공개정보 확인 및 메시지 기능을 이용할 수 있습니다.\n4. 위치정보는 해당 반환 지원 목적에 필요한 범위에서만 물품 소유자에게 제공됩니다. 목적 달성 시 지체 없이 파기하며, 위치정보법에 따라 별도 보유 동의를 받은 경우에도 동의일부터 최대 1년을 초과하여 보유하지 않습니다. 관계 법령에 따른 수집·이용·제공 사실 확인자료는 법령상 기간 동안 별도 보관할 수 있습니다.\n5. 이용자는 기기·브라우저 설정에서 위치 권한을 철회할 수 있으며, 위치정보 관련 문의와 권리 행사는 support@safetag.kr로 요청할 수 있습니다.\n\n## 제17조 기업·학교 워크스페이스 정보 처리\n1. 기업·학교 고객이 워크스페이스를 이용하는 경우 조직명, 조직 유형, 구성원 계정 식별정보, 이메일, 이름, 역할·권한, 초대 및 가입 상태, 공간 정보, 분실물·습득물 정보, 반환 요청, 업무 기록, 이미지 및 감사 로그가 처리될 수 있습니다.\n2. 조직이 워크스페이스 운영 목적과 수단을 결정하는 개인정보 처리에 관하여 조직은 개인정보처리자, SafeTag는 계약 및 위탁 범위에서 수탁자로서 처리합니다. SafeTag가 계정 보안, 서비스 운영 및 법적 의무 이행을 위해 독자적으로 처리하는 정보는 SafeTag가 개인정보처리자로서 책임을 부담합니다.\n3. 조직 관리자는 소속 조직의 업무 목적과 권한 범위에서만 구성원·분실물·반환·감사 정보를 열람해야 하며, 조직은 구성원에게 자체 개인정보 처리 고지와 권리 행사 창구를 안내해야 합니다.\n4. 조직 계약 종료 또는 위탁 종료 시 관련 데이터는 계약과 법령에 따라 반환·이전·삭제합니다. 법령상 보존이 필요한 정보는 분리하여 보관할 수 있습니다.\n\n## 제18조 익명 메시지·신고·차단 정보\n1. QR 스캔을 통한 비회원 메시지 작성은 이름, 이메일 또는 전화번호를 상대방에게 공개하지 않는 방식으로 제공됩니다. 대화 연결을 위해 대화·메시지 식별자, 일회성 또는 임의 토큰, 메시지 내용 및 작성 시각을 처리할 수 있습니다.\n2. 전화번호 비노출은 상대방에게 연락처를 표시하지 않는다는 의미이며, 서비스 보안·장애 대응을 위한 접속기록 등 기술정보가 처리될 수 있음을 의미합니다.\n3. 대화 신고 시 신고 사유, 신고자 식별정보 및 이메일, 대상 대화 식별정보, 신고 시각과 검토·조치 내역을 처리할 수 있습니다. 차단 시 차단 관계, 차단 시각 및 관련 사유를 처리할 수 있습니다.\n4. 신고·차단 및 보안 감사 정보는 신고 검토, 분쟁 대응 및 악용 방지 목적에 필요한 기간 동안 보유한 뒤 파기하거나 식별할 수 없도록 처리합니다.\n\n## 제19조 전자상거래 기록의 보존\n실물 QR 태그 등 재화의 주문·판매가 전자상거래에 해당하는 경우 다음 기록은 「전자상거래 등에서의 소비자보호에 관한 법률」 및 같은 법 시행령에 따라 별도 보존합니다.\n1. 표시·광고에 관한 기록: 6개월\n2. 계약 또는 청약철회 등에 관한 기록: 5년\n3. 대금결제 및 재화 공급에 관한 기록: 5년\n4. 소비자 불만 또는 분쟁처리에 관한 기록: 3년\n위 기간 동안 보존하는 정보는 해당 법령상 목적에 한하여 이용하고 다른 개인정보와 분리하여 접근을 제한합니다.\n\n## 제20조 개인정보 처리방침의 변경 및 법령 안내\n1. 이 처리방침은 「개인정보 보호법」 제30조, 「위치정보의 보호 및 이용 등에 관한 법률」 및 전자상거래 관련 법령을 고려하여 작성합니다.\n2. 개인정보 처리 방식, 수탁자, 국외 이전, 보유기간 또는 서비스 기능이 변경되면 변경사항과 시행일을 사전에 또는 법령이 정하는 방식으로 안내합니다.\n3. 본 처리방침은 2026년 12월 9일부터 시행합니다.';

update public.legal_documents
set version='v1.6',
    effective_date='2026-12-09',
    updated_at=now(),
    content=content||E'\n\n## 제22조 실물 QR 태그의 주문·배송 및 청약철회\n1. 실물 QR 키링·스티커·러기지 태그 등 재화의 판매 조건, 가격, 배송비, 예상 배송일 및 결제 방법은 주문을 확정하기 전에 화면 또는 판매 채널에서 안내합니다.\n2. 이용자는 「전자상거래 등에서의 소비자보호에 관한 법률」 등 관계 법령에 따라 재화를 공급받은 날부터 7일 이내에 청약철회를 할 수 있습니다. 재화의 내용이 표시·광고 또는 계약 내용과 다르거나 계약과 다르게 이행된 경우에는 법령이 정한 기간 내에 청약철회 등을 할 수 있습니다.\n3. 단순 변심에 따른 반품 비용은 관계 법령이 허용하는 범위에서 이용자가 부담할 수 있으며, 하자·오배송 등 판매자 책임 사유에 따른 반품 비용은 판매자가 부담합니다.\n4. 이용자의 사용 또는 일부 소비로 재화의 가치가 현저히 감소한 경우 등 법령상 청약철회 제한 사유가 있는 경우에는 해당 법령에 따릅니다. 개별 주문 제작 상품 등 청약철회 제한은 법령상 요건을 충족하고 사전에 별도로 고지·동의받은 경우에만 적용합니다.\n5. 환불은 결제 수단과 결제대행사 또는 판매 채널의 절차에 따라 처리하며, 법령상 환급 기한을 준수합니다. SafeTag 외부 판매 채널에서 주문한 경우 해당 채널의 주문·취소·환불 절차도 함께 적용됩니다.\n\n## 제23조 기업·학교 워크스페이스 이용\n1. 기업·학교 고객은 워크스페이스의 관리자 계정을 지정하고 구성원별 최소 권한을 부여해야 합니다.\n2. 조직 고객은 워크스페이스에 등록하는 구성원·분실물·업무·반환 관련 정보의 수집 및 이용에 필요한 적법한 근거와 고지 의무를 부담합니다.\n3. 조직 고객은 구성원 계정의 접근 권한을 최신 상태로 관리하고, 퇴직·전학·계약 종료 등 권한 변경 사유가 발생하면 지체 없이 접근을 회수해야 합니다.\n4. SafeTag는 조직 고객의 지시에 따른 위탁 처리와 서비스 운영에 필요한 독립적 처리를 구분하여 수행합니다.\n\n## 제24조 약관의 시행\n이 약관은 2026년 12월 9일부터 시행합니다.';
