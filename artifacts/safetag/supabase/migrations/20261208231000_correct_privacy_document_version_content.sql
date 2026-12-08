update public.legal_documents
set version='v1.08',
    effective_date='2026-12-09',
    updated_at=now(),
    content=left(content,position(E'\n\n## 제22조 실물 QR 태그의 주문·배송 및 청약철회' in content)-1)
where document_type='privacy'
  and position(E'\n\n## 제22조 실물 QR 태그의 주문·배송 및 청약철회' in content)>0;