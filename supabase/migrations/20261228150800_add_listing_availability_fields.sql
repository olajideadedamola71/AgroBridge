ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS availability text,
  ADD COLUMN IF NOT EXISTS availability_date date,
  ADD COLUMN IF NOT EXISTS fulfillment text;
