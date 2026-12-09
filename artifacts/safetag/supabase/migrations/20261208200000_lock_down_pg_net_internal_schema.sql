begin;

-- pg_net is an internal server-side transport used by the SECURITY DEFINER
-- notification dispatcher. Never expose its request/response queues or HTTP
-- execution functions to browser roles.
revoke all on schema net from public,anon,authenticated;
revoke all on all functions in schema net from public,anon,authenticated;
revoke all on all tables in schema net from public,anon,authenticated;
revoke all on all sequences in schema net from public,anon,authenticated;

commit;
