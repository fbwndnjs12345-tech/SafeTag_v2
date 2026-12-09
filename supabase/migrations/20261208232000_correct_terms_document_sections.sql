update public.legal_documents
set content=left(content,position(E'\n\n## 제16조 QR 스캔 위치정보의 처리' in content)-1)
  || substring(content from position(E'\n\n## 제22조 실물 QR 태그의 주문·배송 및 청약철회' in content))
where document_type='terms'
  and position(E'\n\n## 제16조 QR 스캔 위치정보의 처리' in content)>0
  and position(E'\n\n## 제22조 실물 QR 태그의 주문·배송 및 청약철회' in content)>0;