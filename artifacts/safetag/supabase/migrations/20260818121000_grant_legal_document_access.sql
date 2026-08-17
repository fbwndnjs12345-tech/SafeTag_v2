grant select on public.legal_documents to anon, authenticated;
grant update on public.legal_documents to authenticated;
revoke insert, delete on public.legal_documents from anon, authenticated;
