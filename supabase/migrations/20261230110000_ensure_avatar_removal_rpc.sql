CREATE OR REPLACE FUNCTION public.clear_my_avatar_url()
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

  UPDATE public.profiles
  SET avatar_url = NULL
  WHERE id = current_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.clear_my_avatar_url() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clear_my_avatar_url() TO authenticated;

NOTIFY pgrst, 'reload schema';
