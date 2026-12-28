ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS avatar_url text;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'avatars',
  'avatars',
  true,
  2097151,
  ARRAY['image/jpeg', 'image/png']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Anyone can view avatars" ON storage.objects;
CREATE POLICY "Anyone can view avatars"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload their own avatars" ON storage.objects;
CREATE POLICY "Users can upload their own avatars"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

DROP POLICY IF EXISTS "Users can change their own avatars" ON storage.objects;
CREATE POLICY "Users can change their own avatars"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
)
WITH CHECK (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

DROP POLICY IF EXISTS "Users can delete their own avatars" ON storage.objects;
CREATE POLICY "Users can delete their own avatars"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'avatars'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

DROP FUNCTION IF EXISTS public.set_my_avatar_url(text);
CREATE FUNCTION public.set_my_avatar_url(p_avatar_url text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  avatar_object_path text;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_avatar_url IS NULL OR p_avatar_url !~
    ('/storage/v1/object/public/avatars/' || current_user_id::text ||
      '/avatar-[0-9]+[.](jpg|png)([?]v=[0-9]+)?$')
  THEN
    RAISE EXCEPTION 'Avatar URL must point to your own avatar';
  END IF;

  avatar_object_path := split_part(
    regexp_replace(
      p_avatar_url,
      '^.*?/storage/v1/object/public/avatars/',
      ''
    ),
    '?',
    1
  );

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS avatar
    WHERE avatar.bucket_id = 'avatars'
      AND avatar.name = avatar_object_path
  ) THEN
    RAISE EXCEPTION 'Avatar upload was not found';
  END IF;

  UPDATE public.profiles
  SET avatar_url = p_avatar_url
  WHERE id = current_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_my_avatar_url(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_avatar_url(text) TO authenticated;

DROP FUNCTION IF EXISTS public.get_public_farmer_profiles();
CREATE FUNCTION public.get_public_farmer_profiles()
RETURNS TABLE (
  id uuid,
  full_name text,
  farm_name text,
  location text,
  avatar_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    profile.id,
    profile.full_name,
    profile.farm_name,
    profile.location,
    profile.avatar_url
  FROM public.profiles AS profile
  WHERE profile.role = 'farmer';
$function$;

REVOKE ALL ON FUNCTION public.get_public_farmer_profiles() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_farmer_profiles() TO anon, authenticated;
