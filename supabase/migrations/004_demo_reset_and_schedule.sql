-- AnnaSetu Migration 004: Authorised Demo Reset & Optional Scheduled Expiry Job

CREATE OR REPLACE FUNCTION public.reset_demo_sandbox()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_actor_is_demo BOOLEAN := FALSE;
  v_donor_1 UUID := '11111111-1111-4111-8111-111111111101';
  v_donor_2 UUID := '11111111-1111-4111-8111-111111111102';
  v_donor_3 UUID := '11111111-1111-4111-8111-111111111103';
  v_coll_1  UUID := '22222222-2222-4222-8222-222222222201';
  v_coll_2  UUID := '22222222-2222-4222-8222-222222222202';
  v_coll_3  UUID := '22222222-2222-4222-8222-222222222203';
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to reset demo sandbox.' USING ERRCODE = '28000';
  END IF;

  SELECT is_demo INTO v_actor_is_demo FROM public.profiles WHERE id = v_actor_id;
  IF NOT COALESCE(v_actor_is_demo, FALSE) THEN
    RAISE EXCEPTION 'Only demo accounts may invoke the demo sandbox reset.' USING ERRCODE = '42501';
  END IF;

  -- Delete ONLY isolated demo operational records; never touch real user records
  DELETE FROM public.notifications WHERE is_demo = TRUE;
  DELETE FROM public.collections WHERE is_demo = TRUE;
  DELETE FROM public.collection_requests WHERE is_demo = TRUE;
  DELETE FROM public.food_safety_checks WHERE listing_id IN (SELECT id FROM public.food_listings WHERE is_demo = TRUE);
  DELETE FROM public.food_listings WHERE is_demo = TRUE;

  -- Re-seed fresh dynamic demo listings if demo donor profiles exist
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_donor_1) THEN
    INSERT INTO public.food_listings (
      id, donor_id, title, description, category, dietary_type, quantity, unit, weight_kg,
      ingredients, allergens, prepared_at, safe_consume_by, storage_conditions,
      refrigeration_required, packaging_condition, pickup_address, city, postal_code,
      latitude, longitude, pickup_start, pickup_end, contact_person, contact_number,
      pickup_instructions, status, is_demo
    )
    VALUES
      (
        '33333333-3333-4333-8333-333333333301', v_donor_1,
        'Fresh Dal Tadka, Jeera Rice & Roti Trays',
        'Surplus lunch trays from corporate buffet service, packed hot in food-grade stainless/foil trays.',
        'cooked_meals', 'vegetarian', 45, 'portions', 18.0,
        'Toor dal, basmati rice, whole wheat flour, cumin, ghee', 'Gluten, Dairy (ghee)',
        NOW() - INTERVAL '90 minutes', NOW() + INTERVAL '50 minutes',
        'Kept hot above 60C in insulated chafing containers', FALSE, 'Sealed food-grade aluminium trays',
        'Plot 14, Gokhale Road, Dadar West', 'Mumbai', '400028',
        19.0178, 72.8302, NOW() - INTERVAL '15 minutes', NOW() + INTERVAL '45 minutes',
        'Rohan Kulkarni', '+91-98201-11201', 'Use service gate near Gokhale Road', 'available', TRUE
      ),
      (
        '33333333-3333-4333-8333-333333333302', v_donor_2,
        'Whole Wheat Multigrain Loaves & Croissants',
        'End-of-day unsold artisan breads and buns baked this morning.',
        'bakery', 'vegetarian', 28, 'boxes', 14.0,
        'Whole wheat flour, yeast, olive oil, sesame seeds', 'Gluten, Sesame',
        NOW() - INTERVAL '5 hours', NOW() + INTERVAL '4 hours 30 minutes',
        'Ambient dry racks away from moisture', FALSE, 'Kraft ventilated bakery boxes',
        '16th Road, Pali Hill, Bandra West', 'Mumbai', '400050',
        19.0607, 72.8295, NOW(), NOW() + INTERVAL '4 hours',
        'Meera Dsouza', '+91-98201-11202', 'Ask for bakery supervisor at rear counter', 'available', TRUE
      ),
      (
        '33333333-3333-4333-8333-333333333303', v_donor_3,
        'Chilled Paneer Biryani & Raita Packs',
        'Unused banquet event packs stored immediately in walk-in chiller.',
        'cooked_meals', 'vegetarian', 30, 'kg', 30.0,
        'Basmati rice, paneer, curd, whole spices', 'Dairy',
        NOW() - INTERVAL '2 hours', NOW() + INTERVAL '2 hours 10 minutes',
        'Chilled at 4C in commercial walk-in refrigerator', TRUE, 'Tamper-evident microwaveable boxes',
        'Sector 17, Palm Beach Road, Vashi', 'Navi Mumbai', '400703',
        19.0745, 72.9978, NOW(), NOW() + INTERVAL '2 hours',
        'Arjun Nair', '+91-98201-11203', 'Report to banquet loading bay B', 'available', TRUE
      ),
      (
        '33333333-3333-4333-8333-333333333304', v_donor_1,
        'Seasonal Bananas, Apples & Tomatoes Crate',
        'Fresh produce surplus from morning kitchen prep.',
        'fruits_vegetables', 'vegan', 22, 'kg', 22.0,
        'Bananas, apples, tomatoes', 'None known',
        NOW() - INTERVAL '3 hours', NOW() + INTERVAL '7 hours',
        'Cool dry produce crates', FALSE, 'Ventilated plastic crates',
        'Plot 14, Gokhale Road, Dadar West', 'Mumbai', '400028',
        19.0178, 72.8302, NOW(), NOW() + INTERVAL '6 hours',
        'Rohan Kulkarni', '+91-98201-11201', 'Bring returnable crates or bags', 'available', TRUE
      ),
      (
        '33333333-3333-4333-8333-333333333305', v_donor_3,
        'Sealed Tetra-Pak Milk & Curd Cartons',
        'Unopened dairy cartons with 48h shelf buffer.',
        'dairy', 'vegetarian', 16, 'kg', 16.0,
        'Pasteurised toned milk and plain curd', 'Dairy',
        NOW() - INTERVAL '6 hours', NOW() + INTERVAL '5 hours',
        'Refrigerated below 5C', TRUE, 'Factory-sealed cartons',
        'Sector 17, Palm Beach Road, Vashi', 'Navi Mumbai', '400703',
        19.0745, 72.9978, NOW(), NOW() + INTERVAL '4 hours 30 minutes',
        'Arjun Nair', '+91-98201-11203', 'Requires insulated cooler box', 'available', TRUE
      ),
      (
        '33333333-3333-4333-8333-333333333306', v_donor_2,
        'Historical Completed: Poha & Khichdi Breakfast',
        'Previously completed morning rescue for verified impact baseline.',
        'cooked_meals', 'vegan', 25, 'kg', 25.0,
        'Flattened rice, moong dal, turmeric, peanuts', 'Peanuts',
        NOW() - INTERVAL '30 hours', NOW() - INTERVAL '20 hours',
        'Insulated hot containers', FALSE, 'Steel vessels',
        '16th Road, Pali Hill, Bandra West', 'Mumbai', '400050',
        19.0607, 72.8295, NOW() - INTERVAL '29 hours', NOW() - INTERVAL '22 hours',
        'Meera Dsouza', '+91-98201-11202', 'Completed demo rescue', 'completed', TRUE
      );

    INSERT INTO public.food_safety_checks (listing_id, checklist_data, declaration_confirmed, declared_by)
    SELECT id,
      '{"handled_hygienically":true,"appropriately_packaged":true,"storage_conditions_disclosed":true,"preparation_time_provided":true,"safe_consume_by_provided":true,"allergens_disclosed":true,"refrigeration_disclosed":true,"not_visibly_spoiled":true,"within_applicable_safety_limits":true}'::jsonb,
      TRUE, donor_id
    FROM public.food_listings WHERE is_demo = TRUE
    ON CONFLICT (listing_id) DO NOTHING;
  END IF;

  RETURN jsonb_build_object('status', 'reset_complete');
END;
$$;

GRANT EXECUTE ON FUNCTION public.reset_demo_sandbox() TO authenticated;

-- Optional Supabase pg_cron schedule (run in SQL editor if pg_cron extension is enabled):
-- SELECT cron.schedule('annasetu-expire-listings', '*/5 * * * *', $$SELECT public.expire_stale_listings();$$);

