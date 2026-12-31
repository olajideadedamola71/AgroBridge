ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS phone_secondary text;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profile rows are restricted to their owner"
  ON public.profiles;
CREATE POLICY "Profile rows are restricted to their owner"
  ON public.profiles
  AS RESTRICTIVE
  FOR ALL
  TO public
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can read their own profile"
  ON public.profiles;
CREATE POLICY "Users can read their own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can create their own profile"
  ON public.profiles;
CREATE POLICY "Users can create their own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

REVOKE UPDATE, DELETE ON TABLE public.profiles
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_my_profile(
  p_full_name text,
  p_phone text,
  p_phone_secondary text,
  p_location text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  normalized_phone text :=
    regexp_replace(btrim(coalesce(p_phone, '')), '[[:space:]().-]', '', 'g');
  normalized_secondary_phone text :=
    regexp_replace(
      btrim(coalesce(p_phone_secondary, '')),
      '[[:space:]().-]',
      '',
      'g'
    );
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_full_name IS NULL OR btrim(p_full_name) = '' THEN
    RAISE EXCEPTION 'Name is required';
  END IF;

  IF normalized_phone !~ '^(0[0-9]{10}|[+][1-9][0-9]{7,14})$' THEN
    RAISE EXCEPTION 'Enter a valid phone number';
  END IF;

  IF normalized_secondary_phone <> ''
    AND normalized_secondary_phone !~ '^(0[0-9]{10}|[+][1-9][0-9]{7,14})$'
  THEN
    RAISE EXCEPTION 'Enter a valid second phone number';
  END IF;

  UPDATE public.profiles
  SET
    full_name = btrim(p_full_name),
    phone = btrim(p_phone),
    phone_secondary = NULLIF(btrim(coalesce(p_phone_secondary, '')), ''),
    location = btrim(coalesce(p_location, ''))
  WHERE id = current_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_my_profile(text, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_my_profile(text, text, text, text)
  TO authenticated;
