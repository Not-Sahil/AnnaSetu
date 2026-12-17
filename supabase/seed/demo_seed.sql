-- AnnaSetu Seed Script: Mumbai & Navi Mumbai Fictional Hackathon Demo Data
-- Note: Create the 6 demo auth.users via Supabase Dashboard Auth or Admin API with these UUIDs
-- before running this seed script, OR use the provided backend/scripts/seed_demo.py helper.
-- Demo Accounts:
--   Donor 1: donor.demo@annasetu.org (Sahyadri Grand Kitchen, Dadar West)
--   Donor 2: bakery.demo@annasetu.org (Bandra Hearth Bakery, Bandra West)
--   Donor 3: hotel.demo@annasetu.org (Vashi Emerald Banquets, Vashi Navi Mumbai)
--   Collector 1: collector.demo@annasetu.org (Dadar Seva Community Kitchen, Dadar East)
--   Collector 2: foodbank.demo@annasetu.org (Mahim Hope Food Bank, Mahim)
--   Collector 3: shelter.demo@annasetu.org (Nerul Annapurna Shelter, Nerul Navi Mumbai)

DO $$
DECLARE
  v_donor_1 UUID;
  v_donor_2 UUID;
  v_donor_3 UUID;
  v_coll_1  UUID;
  v_coll_2  UUID;
  v_coll_3  UUID;
  v_req_hist UUID := '44444444-4444-4444-8444-444444444401';
  v_col_hist UUID := '55555555-5555-4555-8555-555555555501';
BEGIN
  SELECT id INTO v_donor_1 FROM auth.users WHERE email = 'donor.demo@annasetu.org' LIMIT 1;
  SELECT id INTO v_donor_2 FROM auth.users WHERE email = 'bakery.demo@annasetu.org' LIMIT 1;
  SELECT id INTO v_donor_3 FROM auth.users WHERE email = 'hotel.demo@annasetu.org' LIMIT 1;
  SELECT id INTO v_coll_1  FROM auth.users WHERE email = 'collector.demo@annasetu.org' LIMIT 1;
  SELECT id INTO v_coll_2  FROM auth.users WHERE email = 'foodbank.demo@annasetu.org' LIMIT 1;
  SELECT id INTO v_coll_3  FROM auth.users WHERE email = 'shelter.demo@annasetu.org' LIMIT 1;

  -- Ensure all 6 demo auth users exist before seeding
  IF v_donor_1 IS NOT NULL AND v_donor_2 IS NOT NULL AND v_donor_3 IS NOT NULL
     AND v_coll_1 IS NOT NULL AND v_coll_2 IS NOT NULL AND v_coll_3 IS NOT NULL THEN
    INSERT INTO public.profiles (id, full_name, organisation_name, role, organisation_type, phone, address, city, postal_code, latitude, longitude, verification_status, is_demo)
    VALUES
      (v_donor_1, 'Rohan Kulkarni', 'Sahyadri Grand Kitchen', 'donor', 'Restaurant', '+91-98201-11201', 'Plot 14, Gokhale Road, Dadar West', 'Mumbai', '400028', 19.0178, 72.8302, 'verified', TRUE),
      (v_donor_2, 'Meera Dsouza', 'Bandra Hearth Bakery', 'donor', 'Bakery', '+91-98201-11202', '16th Road, Pali Hill, Bandra West', 'Mumbai', '400050', 19.0607, 72.8295, 'verified', TRUE),
      (v_donor_3, 'Arjun Nair', 'Vashi Emerald Banquets', 'donor', 'Hotel', '+91-98201-11203', 'Sector 17, Palm Beach Road, Vashi', 'Navi Mumbai', '400703', 19.0745, 72.9978, 'verified', TRUE),
      (v_coll_1, 'Ananya Deshmukh', 'Dadar Seva Community Kitchen', 'collector', 'Community Kitchen', '+91-98202-22301', 'Dr. Ambedkar Road, Dadar East', 'Mumbai', '400014', 19.0195, 72.8432, 'verified', TRUE),
      (v_coll_2, 'Imran Shaikh', 'Mahim Hope Food Bank', 'collector', 'Food Bank', '+91-98202-22302', 'L.J. Road, Mahim West', 'Mumbai', '400016', 19.0368, 72.8423, 'verified', TRUE),
      (v_coll_3, 'Priya Sawant', 'Nerul Annapurna Shelter', 'collector', 'Shelter', '+91-98202-22303', 'Sector 19, Nerul East', 'Navi Mumbai', '400706', 19.0330, 73.0297, 'pending_review', TRUE)
    ON CONFLICT (id) DO UPDATE SET is_demo = TRUE;

    INSERT INTO public.collector_preferences (collector_id, daily_food_requirement, requirement_unit, maximum_collection_capacity, capacity_unit, accepted_food_categories, accepted_dietary_types, refrigeration_available, storage_capabilities, operating_hours)
    VALUES
      (v_coll_1, 80, 'kg', 120, 'kg', ARRAY['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy'], ARRAY['vegetarian', 'vegan', 'other'], TRUE, 'Commercial 4C chiller & hot-holding cabinets', '07:00 - 23:00'),
      (v_coll_2, 100, 'kg', 150, 'kg', ARRAY['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other'], ARRAY['vegetarian', 'vegan', 'non_vegetarian', 'other'], TRUE, 'Walk-in cold room & insulated van', '06:00 - 22:30'),
      (v_coll_3, 45, 'kg', 60, 'kg', ARRAY['bakery', 'fruits_vegetables', 'packaged_food', 'cooked_meals'], ARRAY['vegetarian', 'vegan'], FALSE, 'Dry storage racks only', '08:00 - 21:00')
    ON CONFLICT (collector_id) DO NOTHING;

    -- Reset and seed dynamic listings
    DELETE FROM public.food_listings WHERE is_demo = TRUE;

    INSERT INTO public.food_listings (
      id, donor_id, title, description, category, dietary_type, quantity, unit, weight_kg,
      ingredients, allergens, prepared_at, safe_consume_by, storage_conditions,
      refrigeration_required, packaging_condition, pickup_address, city, postal_code,
      latitude, longitude, pickup_start, pickup_end, contact_person, contact_number,
      pickup_instructions, status, is_demo
    )
    VALUES
      ('33333333-3333-4333-8333-333333333301', v_donor_1, 'Fresh Dal Tadka, Jeera Rice & Roti Trays', 'Surplus lunch trays from corporate buffet service, packed hot in food-grade trays.', 'cooked_meals', 'vegetarian', 45, 'portions', 18.0, 'Toor dal, basmati rice, whole wheat flour, cumin', 'Gluten, Dairy', NOW() - INTERVAL '90 minutes', NOW() + INTERVAL '50 minutes', 'Insulated hot holding above 60C', FALSE, 'Sealed aluminium trays', 'Plot 14, Gokhale Road, Dadar West', 'Mumbai', '400028', 19.0178, 72.8302, NOW() - INTERVAL '15 minutes', NOW() + INTERVAL '45 minutes', 'Rohan Kulkarni', '+91-98201-11201', 'Use service gate near Gokhale Road', 'available', TRUE),
      ('33333333-3333-4333-8333-333333333302', v_donor_2, 'Whole Wheat Multigrain Loaves & Croissants', 'End-of-day unsold artisan breads baked this morning.', 'bakery', 'vegetarian', 28, 'boxes', 14.0, 'Whole wheat flour, yeast, olive oil, sesame seeds', 'Gluten, Sesame', NOW() - INTERVAL '5 hours', NOW() + INTERVAL '4 hours 30 minutes', 'Ambient dry racks', FALSE, 'Ventilated kraft bakery boxes', '16th Road, Pali Hill, Bandra West', 'Mumbai', '400050', 19.0607, 72.8295, NOW(), NOW() + INTERVAL '4 hours', 'Meera Dsouza', '+91-98201-11202', 'Ask for bakery supervisor at rear counter', 'available', TRUE),
      ('33333333-3333-4333-8333-333333333303', v_donor_3, 'Chilled Paneer Biryani & Raita Packs', 'Unused banquet packs stored immediately in walk-in chiller.', 'cooked_meals', 'vegetarian', 30, 'kg', 30.0, 'Basmati rice, paneer, curd, whole spices', 'Dairy', NOW() - INTERVAL '2 hours', NOW() + INTERVAL '2 hours 10 minutes', 'Chilled at 4C in commercial refrigerator', TRUE, 'Tamper-evident microwaveable boxes', 'Sector 17, Palm Beach Road, Vashi', 'Navi Mumbai', '400703', 19.0745, 72.9978, NOW(), NOW() + INTERVAL '2 hours', 'Arjun Nair', '+91-98201-11203', 'Report to banquet loading bay B', 'available', TRUE),
      ('33333333-3333-4333-8333-333333333304', v_donor_1, 'Seasonal Bananas, Apples & Tomatoes Crate', 'Fresh produce surplus from morning prep.', 'fruits_vegetables', 'vegan', 22, 'kg', 22.0, 'Bananas, apples, tomatoes', 'None known', NOW() - INTERVAL '3 hours', NOW() + INTERVAL '7 hours', 'Cool dry produce crates', FALSE, 'Ventilated plastic crates', 'Plot 14, Gokhale Road, Dadar West', 'Mumbai', '400028', 19.0178, 72.8302, NOW(), NOW() + INTERVAL '6 hours', 'Rohan Kulkarni', '+91-98201-11201', 'Bring returnable crates or bags', 'available', TRUE),
      ('33333333-3333-4333-8333-333333333305', v_donor_3, 'Sealed Tetra-Pak Milk & Curd Cartons', 'Unopened dairy cartons with refrigerated buffer.', 'dairy', 'vegetarian', 16, 'kg', 16.0, 'Pasteurised toned milk and curd', 'Dairy', NOW() - INTERVAL '6 hours', NOW() + INTERVAL '5 hours', 'Refrigerated below 5C', TRUE, 'Factory-sealed cartons', 'Sector 17, Palm Beach Road, Vashi', 'Navi Mumbai', '400703', 19.0745, 72.9978, NOW(), NOW() + INTERVAL '4 hours 30 minutes', 'Arjun Nair', '+91-98201-11203', 'Requires insulated cooler box', 'available', TRUE),
      ('33333333-3333-4333-8333-333333333306', v_donor_2, 'Morning Poha & Moong Khichdi Rescue', 'Completed community breakfast donation.', 'cooked_meals', 'vegan', 25, 'kg', 25.0, 'Flattened rice, moong dal, turmeric, peanuts', 'Peanuts', NOW() - INTERVAL '30 hours', NOW() - INTERVAL '20 hours', 'Insulated hot vessels', FALSE, 'Food-grade steel vessels', '16th Road, Pali Hill, Bandra West', 'Mumbai', '400050', 19.0607, 72.8295, NOW() - INTERVAL '29 hours', NOW() - INTERVAL '22 hours', 'Meera Dsouza', '+91-98201-11202', 'Completed rescue', 'completed', TRUE);

    INSERT INTO public.food_safety_checks (listing_id, checklist_data, declaration_confirmed, declared_by)
    SELECT id,
      '{"handled_hygienically":true,"appropriately_packaged":true,"storage_conditions_disclosed":true,"preparation_time_provided":true,"safe_consume_by_provided":true,"allergens_disclosed":true,"refrigeration_disclosed":true,"not_visibly_spoiled":true,"within_applicable_safety_limits":true}'::jsonb,
      TRUE, donor_id
    FROM public.food_listings WHERE is_demo = TRUE;

    -- Historical completed collection for verified impact & achievement baseline
    INSERT INTO public.collection_requests (id, listing_id, collector_id, requested_pickup_at, contact_person, contact_number, transport_available, handling_requirements_accepted, message, status, is_demo, responded_at)
    VALUES (v_req_hist, '33333333-3333-4333-8333-333333333306', v_coll_1, NOW() - INTERVAL '27 hours', 'Ananya Deshmukh', '+91-98202-22301', TRUE, TRUE, 'Ready with insulated containers.', 'accepted', TRUE, NOW() - INTERVAL '28 hours')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.collections (
      id, listing_id, request_id, donor_id, collector_id, collection_reference,
      pickup_code_hash, pickup_code_expires_at, pickup_confirmed_at, pickup_confirmed_by,
      actual_collected_quantity, actual_collected_weight_kg, actual_redistributed_weight_kg,
      actual_meals_served, redistribution_confirmed_at, condition_notes, status, is_demo
    )
    VALUES (
      v_col_hist, '33333333-3333-4333-8333-333333333306', v_req_hist, v_donor_2, v_coll_1, 'AS-DEMO-0001',
      encode(sha256(convert_to('123456', 'UTF8')), 'hex'), NOW() - INTERVAL '20 hours', NOW() - INTERVAL '26 hours', v_donor_2,
      25, 25.0, 25.0, 62, NOW() - INTERVAL '24 hours', 'Warm and cleanly packed.', 'completed', TRUE
    )
    ON CONFLICT (id) DO NOTHING;

    PERFORM public.evaluate_user_achievements(v_donor_2);
    PERFORM public.evaluate_user_achievements(v_coll_1);
  END IF;
END $$;

