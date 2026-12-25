DROP FUNCTION IF EXISTS public.get_public_farmer_profiles();

CREATE OR REPLACE FUNCTION public.get_public_farmer_profiles()
RETURNS TABLE (
  id uuid,
  full_name text,
  farm_name text,
  location text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT profile.id, profile.full_name, profile.farm_name, profile.location
  FROM public.profiles AS profile
  WHERE profile.role = 'farmer';
$function$;

REVOKE ALL ON FUNCTION public.get_public_farmer_profiles() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_public_farmer_profiles() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_farmer_profiles() TO anon, authenticated;
