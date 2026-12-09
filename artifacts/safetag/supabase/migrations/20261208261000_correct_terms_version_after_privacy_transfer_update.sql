update public.legal_documents
set version='v1.6',
    effective_date='2026-12-09',
    updated_at=now(),
    content=left(content,position(E'\n\n## 제22조 개인정보의 국외 이전' in content)-1)
where document_type='terms'
  and position(E'\n\n## 제22조 개인정보의 국외 이전' in content)>0;