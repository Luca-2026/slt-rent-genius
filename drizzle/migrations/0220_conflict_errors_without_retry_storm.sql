DO $$
DECLARE f record; d text;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('settle_deposit','select_rental_payment_method','save_rental_order_amendment','save_sales_order_amendment','slt_cms_validate_delta')
      AND p.prosrc LIKE '%40001%'
  LOOP
    d := regexp_replace(pg_get_functiondef(f.oid), 'ERRCODE\s*=\s*''40001''', 'ERRCODE=''PT409''', 'g');
    EXECUTE d;
  END LOOP;
END $$;