-- Internal trigger helper must never be callable through the Data API.
begin;

revoke execute on function public.enforce_item_limit_before_insert() from anon, authenticated;

commit;
