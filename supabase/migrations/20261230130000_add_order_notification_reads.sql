ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS farmer_read_at timestamptz;

CREATE OR REPLACE FUNCTION public.mark_my_order_requests_read()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS farmer_profile
    WHERE farmer_profile.id = current_user_id
      AND farmer_profile.role = 'farmer'
  ) THEN
    RAISE EXCEPTION 'A farmer account is required';
  END IF;

  UPDATE public.orders
  SET farmer_read_at = now()
  WHERE farmer_id = current_user_id
    AND status = 'requested'
    AND farmer_read_at IS NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_unread_order_notification_count()
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  account_role text;
  unread_count integer;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT account_profile.role
  INTO account_role
  FROM public.profiles AS account_profile
  WHERE account_profile.id = current_user_id;

  IF account_role = 'buyer' THEN
    SELECT count(*)::integer
    INTO unread_count
    FROM public.orders AS order_record
    WHERE order_record.buyer_id = current_user_id
      AND order_record.status IN ('accepted', 'declined', 'ready', 'completed')
      AND order_record.buyer_read_at IS NULL;
  ELSIF account_role = 'farmer' THEN
    SELECT count(*)::integer
    INTO unread_count
    FROM public.orders AS order_record
    WHERE order_record.farmer_id = current_user_id
      AND order_record.status = 'requested'
      AND order_record.farmer_read_at IS NULL;
  ELSE
    RAISE EXCEPTION 'A buyer or farmer profile is required';
  END IF;

  RETURN unread_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_my_order_requests_read()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_unread_order_notification_count()
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.mark_my_order_requests_read()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_unread_order_notification_count()
  TO authenticated;

NOTIFY pgrst, 'reload schema';
