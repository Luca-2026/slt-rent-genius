-- Approved narrow ACL correction, 2026-11-29. No function bodies or business rows change.
REVOKE EXECUTE ON FUNCTION public.adjust_product_stock(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.adjust_product_stock_delta(text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_email(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_product_stock(text, text, integer), public.adjust_product_stock_delta(text, text, integer), public.get_user_email(uuid), public.enqueue_email(text, jsonb), public.read_email_batch(text, integer, integer), public.move_to_dlq(text, text, bigint, jsonb), public.delete_email(text, bigint) TO service_role;
