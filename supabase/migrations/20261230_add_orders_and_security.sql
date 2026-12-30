CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  farmer_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  product_title text NOT NULL,
  category text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  price_per_unit numeric NOT NULL CHECK (price_per_unit > 0),
  estimated_total numeric GENERATED ALWAYS AS (
    round(quantity * price_per_unit, 2)
  ) STORED,
  location text NOT NULL,
  fulfillment text NOT NULL,
  status text NOT NULL DEFAULT 'requested'
    CHECK (status IN (
      'requested',
      'accepted',
      'ready',
      'completed',
      'declined',
      'cancelled'
    )),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  buyer_read_at timestamptz,
  CONSTRAINT completed_orders_have_completion_time
    CHECK ((status = 'completed') = (completed_at IS NOT NULL)),
  CONSTRAINT cancelled_orders_have_cancellation_time
    CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

DO $migration$
DECLARE
  listing_id_type text;
BEGIN
  SELECT format_type(column_info.atttypid, column_info.atttypmod)
  INTO listing_id_type
  FROM pg_attribute AS column_info
  WHERE column_info.attrelid = 'public.listings'::regclass
    AND column_info.attname = 'id'
    AND NOT column_info.attisdropped;

  IF listing_id_type IS NULL THEN
    RAISE EXCEPTION 'The public.listings.id column was not found';
  END IF;

  EXECUTE format(
    'ALTER TABLE public.orders ADD COLUMN listing_id %s REFERENCES public.listings (id) ON DELETE SET NULL',
    listing_id_type
  );
END;
$migration$;

CREATE INDEX orders_farmer_created_at_idx
  ON public.orders (farmer_id, created_at DESC);
CREATE INDEX orders_buyer_created_at_idx
  ON public.orders (buyer_id, created_at DESC);
CREATE INDEX orders_listing_id_idx
  ON public.orders (listing_id);
CREATE INDEX orders_farmer_completed_at_idx
  ON public.orders (farmer_id, completed_at DESC)
  WHERE status = 'completed';
CREATE UNIQUE INDEX orders_one_open_request_per_buyer_listing_idx
  ON public.orders (buyer_id, listing_id)
  WHERE status IN ('requested', 'accepted', 'ready');

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.orders TO authenticated;

DROP POLICY IF EXISTS "Order participants can view their own orders"
  ON public.orders;
CREATE POLICY "Order participants can view their own orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    buyer_id = (SELECT auth.uid())
    OR farmer_id = (SELECT auth.uid())
  );

CREATE OR REPLACE FUNCTION public.create_order_request(
  p_listing_id text,
  p_quantity numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  listing_row public.listings%ROWTYPE;
  new_order_id uuid;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS buyer_profile
    WHERE buyer_profile.id = current_user_id
      AND buyer_profile.role = 'buyer'
  ) THEN
    RAISE EXCEPTION 'A buyer account is required to place an order';
  END IF;

  SELECT listing.*
  INTO listing_row
  FROM public.listings AS listing
  WHERE listing.id::text = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This listing could not be found';
  END IF;

  IF listing_row.farmer_id = current_user_id THEN
    RAISE EXCEPTION 'You cannot order your own listing';
  END IF;

  IF listing_row.farmer_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.profiles AS farmer_profile
    WHERE farmer_profile.id = listing_row.farmer_id
      AND farmer_profile.role = 'farmer'
  ) THEN
    RAISE EXCEPTION 'This listing is not available from a farmer account';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Enter a quantity greater than zero';
  END IF;

  IF listing_row.unit IS NULL THEN
    RAISE EXCEPTION 'This listing has no valid selling unit';
  END IF;

  IF listing_row.unit NOT IN ('kg', 'tonne')
    AND p_quantity <> trunc(p_quantity)
  THEN
    RAISE EXCEPTION 'This listing requires a whole-number quantity';
  END IF;

  IF listing_row.quantity_available IS NULL
    OR listing_row.quantity_available < p_quantity
  THEN
    RAISE EXCEPTION 'There is not enough stock for this request';
  END IF;

  IF listing_row.price IS NULL OR listing_row.price <= 0 THEN
    RAISE EXCEPTION 'This listing has an invalid price';
  END IF;

  BEGIN
    INSERT INTO public.orders (
      buyer_id,
      farmer_id,
      listing_id,
      product_title,
      category,
      quantity,
      unit,
      price_per_unit,
      location,
      fulfillment
    )
    VALUES (
      current_user_id,
      listing_row.farmer_id,
      listing_row.id,
      listing_row.title,
      listing_row.category,
      p_quantity,
      listing_row.unit,
      listing_row.price,
      listing_row.location,
      COALESCE(listing_row.fulfillment, 'pickup')
    )
    RETURNING id INTO new_order_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'You already have an active request for this listing';
  END;

  RETURN new_order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.respond_to_order(
  p_order_id uuid,
  p_next_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  order_row public.orders%ROWTYPE;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT order_record.*
  INTO order_row
  FROM public.orders AS order_record
  WHERE order_record.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR order_row.farmer_id <> current_user_id THEN
    RAISE EXCEPTION 'This order could not be found';
  END IF;

  IF order_row.status = 'requested' AND p_next_status = 'accepted' THEN
    UPDATE public.listings
    SET quantity_available = quantity_available - order_row.quantity
    WHERE id::text = order_row.listing_id::text
      AND farmer_id = current_user_id
      AND quantity_available >= order_row.quantity;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventory changed or is insufficient; refresh and review this request';
    END IF;
  ELSIF p_next_status IS NULL OR NOT (
    (order_row.status = 'requested' AND p_next_status = 'declined')
    OR (order_row.status = 'accepted' AND p_next_status = 'ready')
    OR (order_row.status = 'ready' AND p_next_status = 'completed')
  ) THEN
    RAISE EXCEPTION 'This order cannot move to the requested status';
  END IF;

  UPDATE public.orders
  SET
    status = p_next_status,
    responded_at = now(),
    completed_at = CASE
      WHEN p_next_status = 'completed' THEN now()
      ELSE NULL
    END,
    buyer_read_at = NULL
  WHERE id = p_order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cancel_my_order_request(
  p_order_id uuid
)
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

  UPDATE public.orders
  SET
    status = 'cancelled',
    responded_at = now(),
    cancelled_at = now()
  WHERE id = p_order_id
    AND buyer_id = current_user_id
    AND status = 'requested';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'This order is not available to cancel';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_farmer_orders()
RETURNS TABLE (
  id uuid,
  listing_id text,
  product text,
  category text,
  quantity numeric,
  unit text,
  price_per_unit numeric,
  estimated_total numeric,
  location text,
  fulfillment text,
  status text,
  created_at timestamptz,
  responded_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  buyer_name text,
  buyer_email text,
  buyer_read_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    order_record.id,
    order_record.listing_id::text,
    order_record.product_title,
    order_record.category,
    order_record.quantity,
    order_record.unit,
    order_record.price_per_unit,
    order_record.estimated_total,
    order_record.location,
    order_record.fulfillment,
    order_record.status,
    order_record.created_at,
    order_record.responded_at,
    order_record.completed_at,
    order_record.cancelled_at,
    CASE
      WHEN order_record.status IN ('accepted', 'ready', 'completed')
        THEN COALESCE(NULLIF(btrim(buyer_profile.full_name), ''), 'Buyer')
      ELSE split_part(
        COALESCE(NULLIF(btrim(buyer_profile.full_name), ''), 'Buyer'),
        ' ',
        1
      )
    END,
    CASE
      WHEN order_record.status IN ('accepted', 'ready', 'completed')
        THEN buyer_account.email::text
      ELSE NULL
    END,
    order_record.buyer_read_at
  FROM public.orders AS order_record
  LEFT JOIN public.profiles AS buyer_profile
    ON buyer_profile.id = order_record.buyer_id
  LEFT JOIN auth.users AS buyer_account
    ON buyer_account.id = order_record.buyer_id
  WHERE order_record.farmer_id = current_user_id
  ORDER BY order_record.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_buyer_orders()
RETURNS TABLE (
  id uuid,
  listing_id text,
  product text,
  category text,
  quantity numeric,
  unit text,
  price_per_unit numeric,
  estimated_total numeric,
  location text,
  fulfillment text,
  status text,
  created_at timestamptz,
  responded_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  farmer_name text,
  farmer_phone text,
  farmer_email text,
  buyer_read_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    order_record.id,
    order_record.listing_id::text,
    order_record.product_title,
    order_record.category,
    order_record.quantity,
    order_record.unit,
    order_record.price_per_unit,
    order_record.estimated_total,
    order_record.location,
    order_record.fulfillment,
    order_record.status,
    order_record.created_at,
    order_record.responded_at,
    order_record.completed_at,
    order_record.cancelled_at,
    COALESCE(
      NULLIF(btrim(farmer_profile.farm_name), ''),
      NULLIF(btrim(farmer_profile.full_name), ''),
      'Local farmer'
    ),
    CASE
      WHEN order_record.status IN ('accepted', 'ready', 'completed')
        THEN farmer_profile.phone
      ELSE NULL
    END,
    CASE
      WHEN order_record.status IN ('accepted', 'ready', 'completed')
        THEN farmer_account.email::text
      ELSE NULL
    END,
    order_record.buyer_read_at
  FROM public.orders AS order_record
  LEFT JOIN public.profiles AS farmer_profile
    ON farmer_profile.id = order_record.farmer_id
  LEFT JOIN auth.users AS farmer_account
    ON farmer_account.id = order_record.farmer_id
  WHERE order_record.buyer_id = current_user_id
  ORDER BY order_record.created_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_my_order_responses_read()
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

  UPDATE public.orders
  SET buyer_read_at = now()
  WHERE buyer_id = current_user_id
    AND status <> 'requested'
    AND buyer_read_at IS NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_order_request(text, numeric)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.respond_to_order(uuid, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_my_order_request(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_farmer_orders()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_buyer_orders()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_my_order_responses_read()
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_order_request(text, numeric)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_order(uuid, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_my_order_request(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_farmer_orders()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_buyer_orders()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_my_order_responses_read()
  TO authenticated;
