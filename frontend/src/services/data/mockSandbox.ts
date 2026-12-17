import type {
  Achievement,
  CollectionRecord,
  CollectionRequest,
  CollectorPreferences,
  FoodListing,
  FoodSafetyCheck,
  FoodSafetyChecklistData,
  LeaderboardEntry,
  NotificationItem,
  Profile,
} from '@/types/domain';
import { getDefaultChecklist } from '@/utils/urgency';

const STORAGE_KEY = 'annasetu_mock_sandbox_v1';

export interface MockSandboxState {
  currentUserId: string | null;
  profiles: Profile[];
  preferences: CollectorPreferences[];
  listings: FoodListing[];
  safetyChecks: FoodSafetyCheck[];
  requests: CollectionRequest[];
  collections: CollectionRecord[];
  notifications: NotificationItem[];
  achievements: Achievement[];
  userAchievements: Array<{ user_id: string; achievement_id: string; awarded_at: string }>;
}

export const DEMO_DONOR_ID = '11111111-1111-4111-8111-111111111101';
export const DEMO_COLLECTOR_ID = '22222222-2222-4222-8222-222222222201';
export const DEMO_COLLECTOR_2_ID = '22222222-2222-4222-8222-222222222202';

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function minsFromNow(mins: number): string {
  return new Date(Date.now() + mins * 60 * 1000).toISOString();
}

export function buildInitialMockState(): MockSandboxState {
  const donor1: Profile = {
    id: DEMO_DONOR_ID,
    full_name: 'Rohan Kulkarni',
    organisation_name: 'Sahyadri Grand Kitchen',
    role: 'donor',
    organisation_type: 'Restaurant',
    phone: '+91-98201-11201',
    address: 'Plot 14, Gokhale Road, Dadar West',
    city: 'Mumbai',
    postal_code: '400028',
    latitude: 19.0178,
    longitude: 72.8302,
    verification_status: 'verified',
    is_demo: true,
    created_at: hoursFromNow(-240),
    updated_at: hoursFromNow(-12),
  };

  const donor2: Profile = {
    id: '11111111-1111-4111-8111-111111111102',
    full_name: 'Meera Dsouza',
    organisation_name: 'Bandra Hearth Bakery',
    role: 'donor',
    organisation_type: 'Bakery',
    phone: '+91-98201-11202',
    address: '16th Road, Pali Hill, Bandra West',
    city: 'Mumbai',
    postal_code: '400050',
    latitude: 19.0607,
    longitude: 72.8295,
    verification_status: 'verified',
    is_demo: true,
    created_at: hoursFromNow(-300),
    updated_at: hoursFromNow(-24),
  };

  const donor3: Profile = {
    id: '11111111-1111-4111-8111-111111111103',
    full_name: 'Arjun Nair',
    organisation_name: 'Vashi Emerald Banquets',
    role: 'donor',
    organisation_type: 'Hotel',
    phone: '+91-98201-11203',
    address: 'Sector 17, Palm Beach Road, Vashi',
    city: 'Navi Mumbai',
    postal_code: '400703',
    latitude: 19.0745,
    longitude: 72.9978,
    verification_status: 'verified',
    is_demo: true,
    created_at: hoursFromNow(-180),
    updated_at: hoursFromNow(-10),
  };

  const coll1: Profile = {
    id: DEMO_COLLECTOR_ID,
    full_name: 'Ananya Deshmukh',
    organisation_name: 'Dadar Seva Community Kitchen',
    role: 'collector',
    organisation_type: 'Community Kitchen',
    phone: '+91-98202-22301',
    address: 'Dr. Ambedkar Road, Dadar East',
    city: 'Mumbai',
    postal_code: '400014',
    latitude: 19.0195,
    longitude: 72.8432,
    registration_details: 'MH/MUM/NGO/2021/04821',
    verification_status: 'verified',
    is_demo: true,
    created_at: hoursFromNow(-260),
    updated_at: hoursFromNow(-8),
  };

  const coll2: Profile = {
    id: DEMO_COLLECTOR_2_ID,
    full_name: 'Imran Shaikh',
    organisation_name: 'Mahim Hope Food Bank',
    role: 'collector',
    organisation_type: 'Food Bank',
    phone: '+91-98202-22302',
    address: 'L.J. Road, Mahim West',
    city: 'Mumbai',
    postal_code: '400016',
    latitude: 19.0368,
    longitude: 72.8423,
    registration_details: 'MH/MUM/FB/2019/09123',
    verification_status: 'verified',
    is_demo: true,
    created_at: hoursFromNow(-310),
    updated_at: hoursFromNow(-5),
  };

  const coll3: Profile = {
    id: '22222222-2222-4222-8222-222222222203',
    full_name: 'Priya Sawant',
    organisation_name: 'Nerul Annapurna Shelter',
    role: 'collector',
    organisation_type: 'Shelter',
    phone: '+91-98202-22303',
    address: 'Sector 19, Nerul East',
    city: 'Navi Mumbai',
    postal_code: '400706',
    latitude: 19.033,
    longitude: 73.0297,
    registration_details: 'MH/NM/SH/2023/01587',
    verification_status: 'pending_review',
    is_demo: true,
    created_at: hoursFromNow(-120),
    updated_at: hoursFromNow(-4),
  };

  const preferences: CollectorPreferences[] = [
    {
      id: 'pref-1',
      collector_id: coll1.id,
      daily_food_requirement: 80,
      requirement_unit: 'kg',
      maximum_collection_capacity: 120,
      capacity_unit: 'kg',
      accepted_food_categories: ['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy'],
      accepted_dietary_types: ['vegetarian', 'vegan', 'other'],
      refrigeration_available: true,
      storage_capabilities: 'Commercial 4C chiller & insulated hot-holding cabinets',
      operating_hours: '07:00 - 23:00',
      updated_at: hoursFromNow(-6),
    },
    {
      id: 'pref-2',
      collector_id: coll2.id,
      daily_food_requirement: 100,
      requirement_unit: 'kg',
      maximum_collection_capacity: 150,
      capacity_unit: 'kg',
      accepted_food_categories: ['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other'],
      accepted_dietary_types: ['vegetarian', 'vegan', 'non_vegetarian', 'other'],
      refrigeration_available: true,
      storage_capabilities: 'Walk-in cold room & insulated van',
      operating_hours: '06:00 - 22:30',
      updated_at: hoursFromNow(-6),
    },
    {
      id: 'pref-3',
      collector_id: coll3.id,
      daily_food_requirement: 45,
      requirement_unit: 'kg',
      maximum_collection_capacity: 60,
      capacity_unit: 'kg',
      accepted_food_categories: ['bakery', 'fruits_vegetables', 'packaged_food', 'cooked_meals'],
      accepted_dietary_types: ['vegetarian', 'vegan'],
      refrigeration_available: false,
      storage_capabilities: 'Dry storage racks only',
      operating_hours: '08:00 - 21:00',
      updated_at: hoursFromNow(-6),
    },
  ];

  const fullChecklist = getDefaultChecklist(true);

  const listings: FoodListing[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      donor_id: donor1.id,
      title: 'Fresh Dal Tadka, Jeera Rice & Roti Trays',
      description: 'Surplus lunch trays from corporate buffet service, packed hot in clean stainless/foil trays.',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 45,
      unit: 'portions',
      weight_kg: 18,
      image_url: '/images/cat-cooked-meals.jpg',
      ingredients: 'Toor dal, basmati rice, whole wheat flour, cumin, ghee',
      allergens: 'Gluten, Dairy (ghee)',
      prepared_at: minsFromNow(-90),
      safe_consume_by: minsFromNow(50),
      storage_conditions: 'Kept hot above 60C in insulated chafing containers',
      refrigeration_required: false,
      packaging_condition: 'Sealed food-grade aluminium trays',
      pickup_address: 'Plot 14, Gokhale Road, Dadar West',
      city: 'Mumbai',
      postal_code: '400028',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: minsFromNow(-15),
      pickup_end: minsFromNow(45),
      contact_person: 'Rohan Kulkarni',
      contact_number: '+91-98201-11201',
      pickup_instructions: 'Use service gate near Gokhale Road',
      status: 'available',
      is_demo: true,
      created_at: minsFromNow(-40),
      updated_at: minsFromNow(-40),
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      donor_id: donor2.id,
      title: 'Whole Wheat Multigrain Loaves & Croissants',
      description: 'End-of-day unsold artisan breads baked this morning, ready for distribution.',
      category: 'bakery',
      dietary_type: 'vegetarian',
      quantity: 28,
      unit: 'boxes',
      weight_kg: 14,
      image_url: '/images/cat-bakery.jpg',
      ingredients: 'Whole wheat flour, yeast, olive oil, sesame seeds',
      allergens: 'Gluten, Sesame',
      prepared_at: hoursFromNow(-5),
      safe_consume_by: hoursFromNow(4.5),
      storage_conditions: 'Ambient dry racks away from moisture',
      refrigeration_required: false,
      packaging_condition: 'Kraft ventilated bakery boxes',
      pickup_address: '16th Road, Pali Hill, Bandra West',
      city: 'Mumbai',
      postal_code: '400050',
      latitude: 19.0607,
      longitude: 72.8295,
      pickup_start: hoursFromNow(0),
      pickup_end: hoursFromNow(4),
      contact_person: 'Meera Dsouza',
      contact_number: '+91-98201-11202',
      pickup_instructions: 'Ask for bakery supervisor at rear counter',
      status: 'available',
      is_demo: true,
      created_at: hoursFromNow(-1),
      updated_at: hoursFromNow(-1),
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      donor_id: donor3.id,
      title: 'Chilled Paneer Biryani & Raita Packs',
      description: 'Unused banquet packs stored immediately in commercial walk-in chiller.',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 30,
      unit: 'kg',
      weight_kg: 30,
      image_url: '/images/cat-cooked-meals.jpg',
      ingredients: 'Basmati rice, paneer, curd, whole spices',
      allergens: 'Dairy',
      prepared_at: hoursFromNow(-2),
      safe_consume_by: hoursFromNow(2.2),
      storage_conditions: 'Chilled at 4C in commercial walk-in refrigerator',
      refrigeration_required: true,
      packaging_condition: 'Tamper-evident microwaveable boxes',
      pickup_address: 'Sector 17, Palm Beach Road, Vashi',
      city: 'Navi Mumbai',
      postal_code: '400703',
      latitude: 19.0745,
      longitude: 72.9978,
      pickup_start: hoursFromNow(0),
      pickup_end: hoursFromNow(2),
      contact_person: 'Arjun Nair',
      contact_number: '+91-98201-11203',
      pickup_instructions: 'Report to banquet loading bay B',
      status: 'available',
      is_demo: true,
      created_at: hoursFromNow(-1.5),
      updated_at: hoursFromNow(-1.5),
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      donor_id: donor1.id,
      title: 'Seasonal Bananas, Apples & Tomatoes Crate',
      description: 'Fresh surplus produce crates sorted and washed.',
      category: 'fruits_vegetables',
      dietary_type: 'vegan',
      quantity: 22,
      unit: 'kg',
      weight_kg: 22,
      image_url: '/images/cat-produce.jpg',
      ingredients: 'Bananas, apples, tomatoes',
      allergens: 'None known',
      prepared_at: hoursFromNow(-3),
      safe_consume_by: hoursFromNow(7),
      storage_conditions: 'Cool dry produce crates',
      refrigeration_required: false,
      packaging_condition: 'Ventilated plastic crates',
      pickup_address: 'Plot 14, Gokhale Road, Dadar West',
      city: 'Mumbai',
      postal_code: '400028',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: hoursFromNow(0),
      pickup_end: hoursFromNow(6),
      contact_person: 'Rohan Kulkarni',
      contact_number: '+91-98201-11201',
      pickup_instructions: 'Bring returnable crates or bags',
      status: 'available',
      is_demo: true,
      created_at: hoursFromNow(-2),
      updated_at: hoursFromNow(-2),
    },
    {
      id: '33333333-3333-4333-8333-333333333305',
      donor_id: donor3.id,
      title: 'Sealed Tetra-Pak Milk & Curd Cartons',
      description: 'Unopened dairy cartons kept refrigerated below 5C.',
      category: 'dairy',
      dietary_type: 'vegetarian',
      quantity: 16,
      unit: 'kg',
      weight_kg: 16,
      image_url: '/images/cat-cooked-meals.jpg',
      ingredients: 'Pasteurised toned milk and plain curd',
      allergens: 'Dairy',
      prepared_at: hoursFromNow(-6),
      safe_consume_by: hoursFromNow(5),
      storage_conditions: 'Refrigerated below 5C',
      refrigeration_required: true,
      packaging_condition: 'Factory-sealed cartons',
      pickup_address: 'Sector 17, Palm Beach Road, Vashi',
      city: 'Navi Mumbai',
      postal_code: '400703',
      latitude: 19.0745,
      longitude: 72.9978,
      pickup_start: hoursFromNow(0),
      pickup_end: hoursFromNow(4.5),
      contact_person: 'Arjun Nair',
      contact_number: '+91-98201-11203',
      pickup_instructions: 'Requires insulated cooler box',
      status: 'available',
      is_demo: true,
      created_at: hoursFromNow(-2.5),
      updated_at: hoursFromNow(-2.5),
    },
    {
      id: '33333333-3333-4333-8333-333333333306',
      donor_id: donor2.id,
      title: 'Morning Poha & Moong Khichdi Rescue',
      description: 'Completed community breakfast donation.',
      category: 'cooked_meals',
      dietary_type: 'vegan',
      quantity: 25,
      unit: 'kg',
      weight_kg: 25,
      image_url: '/images/cat-cooked-meals.jpg',
      ingredients: 'Flattened rice, moong dal, turmeric, peanuts',
      allergens: 'Peanuts',
      prepared_at: hoursFromNow(-30),
      safe_consume_by: hoursFromNow(-20),
      storage_conditions: 'Insulated hot vessels',
      refrigeration_required: false,
      packaging_condition: 'Food-grade steel vessels',
      pickup_address: '16th Road, Pali Hill, Bandra West',
      city: 'Mumbai',
      postal_code: '400050',
      latitude: 19.0607,
      longitude: 72.8295,
      pickup_start: hoursFromNow(-29),
      pickup_end: hoursFromNow(-22),
      contact_person: 'Meera Dsouza',
      contact_number: '+91-98201-11202',
      pickup_instructions: 'Completed rescue',
      status: 'completed',
      is_demo: true,
      created_at: hoursFromNow(-31),
      updated_at: hoursFromNow(-24),
    },
    {
      id: '33333333-3333-4333-8333-333333333307',
      donor_id: donor1.id,
      title: 'Corporate Seminar Dry Snack Boxes',
      description: 'Completed snack box rescue for evening shelter distribution.',
      category: 'packaged_food',
      dietary_type: 'vegetarian',
      quantity: 35,
      unit: 'boxes',
      weight_kg: 17.5,
      image_url: '/images/cat-bakery.jpg',
      ingredients: 'Roasted makhana, whole wheat crackers, dates',
      allergens: 'Gluten, Tree nuts',
      prepared_at: hoursFromNow(-72),
      safe_consume_by: hoursFromNow(-50),
      storage_conditions: 'Dry ambient storage',
      refrigeration_required: false,
      packaging_condition: 'Individually sealed boxes',
      pickup_address: 'Plot 14, Gokhale Road, Dadar West',
      city: 'Mumbai',
      postal_code: '400028',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: hoursFromNow(-70),
      pickup_end: hoursFromNow(-60),
      contact_person: 'Rohan Kulkarni',
      contact_number: '+91-98201-11201',
      pickup_instructions: 'Completed rescue',
      status: 'completed',
      is_demo: true,
      created_at: hoursFromNow(-74),
      updated_at: hoursFromNow(-64),
    },
  ];

  const safetyChecks: FoodSafetyCheck[] = listings.map((l) => ({
    id: `sc-${l.id}`,
    listing_id: l.id,
    checklist_data: fullChecklist,
    declaration_confirmed: true,
    declared_by: l.donor_id,
    declared_at: l.created_at,
  }));

  const requests: CollectionRequest[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      listing_id: '33333333-3333-4333-8333-333333333306',
      collector_id: coll1.id,
      requested_pickup_at: hoursFromNow(-27),
      contact_person: 'Ananya Deshmukh',
      contact_number: '+91-98202-22301',
      transport_available: true,
      handling_requirements_accepted: true,
      message: 'Insulated van ready for morning pickup.',
      status: 'accepted',
      is_demo: true,
      created_at: hoursFromNow(-28),
      responded_at: hoursFromNow(-27.5),
      updated_at: hoursFromNow(-27.5),
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      listing_id: '33333333-3333-4333-8333-333333333307',
      collector_id: coll2.id,
      requested_pickup_at: hoursFromNow(-68),
      contact_person: 'Imran Shaikh',
      contact_number: '+91-98202-22302',
      transport_available: true,
      handling_requirements_accepted: true,
      message: 'Picking up for Mahim shelter evening meals.',
      status: 'accepted',
      is_demo: true,
      created_at: hoursFromNow(-69),
      responded_at: hoursFromNow(-68.5),
      updated_at: hoursFromNow(-68.5),
    },
  ];

  const collections: CollectionRecord[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      listing_id: '33333333-3333-4333-8333-333333333306',
      request_id: '44444444-4444-4444-8444-444444444401',
      donor_id: donor2.id,
      collector_id: coll1.id,
      collection_reference: 'AS-DEMO-0001',
      pickup_code_expires_at: hoursFromNow(-20),
      pickup_confirmed_at: hoursFromNow(-26),
      pickup_confirmed_by: donor2.id,
      actual_collected_quantity: 25,
      actual_collected_weight_kg: 25,
      actual_redistributed_weight_kg: 25,
      actual_meals_served: 62,
      redistribution_confirmed_at: hoursFromNow(-24),
      condition_notes: 'Warm and cleanly packed.',
      status: 'completed',
      is_demo: true,
      created_at: hoursFromNow(-27.5),
      updated_at: hoursFromNow(-24),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      listing_id: '33333333-3333-4333-8333-333333333307',
      request_id: '44444444-4444-4444-8444-444444444402',
      donor_id: donor1.id,
      collector_id: coll2.id,
      collection_reference: 'AS-DEMO-0002',
      pickup_code_expires_at: hoursFromNow(-50),
      pickup_confirmed_at: hoursFromNow(-67),
      pickup_confirmed_by: donor1.id,
      actual_collected_quantity: 35,
      actual_collected_weight_kg: 17.5,
      actual_redistributed_weight_kg: 17.5,
      actual_meals_served: 45,
      redistribution_confirmed_at: hoursFromNow(-64),
      condition_notes: 'Sealed intact snack boxes.',
      status: 'completed',
      is_demo: true,
      created_at: hoursFromNow(-68.5),
      updated_at: hoursFromNow(-64),
    },
  ];

  const achievements: Achievement[] = [
    {
      id: 'ach-1',
      slug: 'first-food-rescue',
      name: 'First Food Rescue',
      description: 'Completed your first verified surplus food redistribution.',
      icon: 'Award',
      qualification_type: 'completed_count',
      qualification_threshold: 1,
    },
    {
      id: 'ach-2',
      slug: 'hunger-hero',
      name: 'Hunger Hero',
      description: 'Completed 5 verified food redistributions.',
      icon: 'HeartHandshake',
      qualification_type: 'completed_count',
      qualification_threshold: 5,
    },
    {
      id: 'ach-3',
      slug: 'green-champion',
      name: 'Green Champion',
      description: 'Rescued 50 kg or more of surplus food.',
      icon: 'Leaf',
      qualification_type: 'kg_rescued',
      qualification_threshold: 50,
    },
    {
      id: 'ach-4',
      slug: '100-kg-rescuer',
      name: '100 kg Rescuer',
      description: 'Verified 100 kg of surplus food kept out of landfill.',
      icon: 'Trophy',
      qualification_type: 'kg_rescued',
      qualification_threshold: 100,
    },
    {
      id: 'ach-5',
      slug: 'community-guardian',
      name: 'Community Guardian',
      description: 'Completed 10 verified community food deliveries.',
      icon: 'ShieldCheck',
      qualification_type: 'completed_count',
      qualification_threshold: 10,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      user_id: donor1.id,
      type: 'urgent_expiry',
      title: 'Urgent Window: Dal Tadka & Jeera Rice Trays',
      message: 'Less than 1 hour remains on your Dadar West lunch tray listing.',
      related_entity_id: '33333333-3333-4333-8333-333333333301',
      related_entity_type: 'listing',
      is_read: false,
      created_at: minsFromNow(-10),
    },
    {
      id: 'notif-2',
      user_id: coll1.id,
      type: 'urgent_rescue',
      title: 'Urgent Rescue Nearby (1.4 km)',
      message: 'Sahyadri Grand Kitchen posted 45 portions of Fresh Dal Tadka & Rice expiring soon.',
      related_entity_id: '33333333-3333-4333-8333-333333333301',
      related_entity_type: 'listing',
      is_read: false,
      created_at: minsFromNow(-12),
    },
  ];

  return {
    currentUserId: null,
    profiles: [donor1, donor2, donor3, coll1, coll2, coll3],
    preferences,
    listings,
    safetyChecks,
    requests,
    collections,
    notifications,
    achievements,
    userAchievements: [
      { user_id: donor1.id, achievement_id: 'ach-1', awarded_at: hoursFromNow(-64) },
      { user_id: donor2.id, achievement_id: 'ach-1', awarded_at: hoursFromNow(-24) },
      { user_id: coll1.id, achievement_id: 'ach-1', awarded_at: hoursFromNow(-24) },
      { user_id: coll2.id, achievement_id: 'ach-1', awarded_at: hoursFromNow(-64) },
    ],
  };
}

export function loadMockState(): MockSandboxState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const init = buildInitialMockState();
      saveMockState(init);
      return init;
    }
    return JSON.parse(raw) as MockSandboxState;
  } catch {
    const init = buildInitialMockState();
    saveMockState(init);
    return init;
  }
}

export function saveMockState(state: MockSandboxState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('annasetu:mock-change'));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function resetMockState(keepCurrentUser = true): MockSandboxState {
  const prev = loadMockState();
  const fresh = buildInitialMockState();
  fresh.currentUserId = keepCurrentUser ? prev.currentUserId : null;
  saveMockState(fresh);
  return fresh;
}

export function evaluateMockAchievements(state: MockSandboxState, userId: string): void {
  const completed = state.collections.filter(
    (c) => c.status === 'completed' && (c.donor_id === userId || c.collector_id === userId)
  );
  const count = completed.length;
  const totalKg = completed.reduce(
    (acc, c) => acc + (c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? 0),
    0
  );

  for (const ach of state.achievements) {
    const qualifies =
      (ach.qualification_type === 'completed_count' && count >= ach.qualification_threshold) ||
      (ach.qualification_type === 'kg_rescued' && totalKg >= ach.qualification_threshold);
    const already = state.userAchievements.some(
      (ua) => ua.user_id === userId && ua.achievement_id === ach.id
    );
    if (qualifies && !already) {
      state.userAchievements.push({
        user_id: userId,
        achievement_id: ach.id,
        awarded_at: new Date().toISOString(),
      });
      state.notifications.unshift({
        id: `notif-ach-${ach.id}-${userId}`,
        user_id: userId,
        type: 'achievement_unlocked',
        title: `Achievement Unlocked: ${ach.name}`,
        message: ach.description,
        related_entity_id: ach.id,
        related_entity_type: 'achievement',
        is_read: false,
        created_at: new Date().toISOString(),
      });
    }
  }
}

export function computeMockLeaderboard(
  state: MockSandboxState,
  role: 'donor' | 'collector',
  period: 'weekly' | 'monthly' | 'all_time'
): LeaderboardEntry[] {
  const cutoffMs =
    period === 'weekly'
      ? Date.now() - 7 * 86400000
      : period === 'monthly'
        ? Date.now() - 30 * 86400000
        : -Infinity;

  return state.profiles
    .filter((p) => p.role === role)
    .map((p) => {
      const cols = state.collections.filter((c) => {
        if (c.status !== 'completed') return false;
        const matchUser = role === 'donor' ? c.donor_id === p.id : c.collector_id === p.id;
        if (!matchUser) return false;
        return new Date(c.redistribution_confirmed_at || c.created_at).getTime() >= cutoffMs;
      });
      const totalKg = cols.reduce(
        (sum, c) => sum + (c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? 0),
        0
      );
      const meals = cols.reduce((sum, c) => sum + (c.actual_meals_served ?? 0), 0);
      return {
        user_id: p.id,
        organisation_name: p.organisation_name,
        organisation_type: p.organisation_type,
        city: p.city,
        completed_donations: cols.length,
        total_kg_rescued: Math.round(totalKg * 100) / 100,
        actual_meals_served: meals,
      };
    })
    .filter((e) => e.completed_donations > 0)
    .sort((a, b) => b.total_kg_rescued - a.total_kg_rescued || b.completed_donations - a.completed_donations);
}

export type { FoodSafetyChecklistData };
