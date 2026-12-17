import type {
  DemandRecord,
  FoodPassportData,
  RescueEvent,
  SplitAllocationRecord,
  SplitAllocationRequest,
} from '@/types/v2';

const V2_STORAGE_KEY = 'annasetu_v2_mock_store_v1';

export interface MockV2State {
  splitRequests: SplitAllocationRequest[];
  splitAllocations: SplitAllocationRecord[];
  rescueEvents: RescueEvent[];
  demandRecords: DemandRecord[];
  passports: Record<string, FoodPassportData>;
  recurringSchedules: Array<{
    id: string;
    donor_id: string;
    title: string;
    frequency: 'daily' | 'weekly';
    weekdays: string[];
    expected_quantity: number;
    unit: string;
    category: string;
    pickup_window: string;
    status: 'active' | 'paused' | 'cancelled';
    created_at: string;
  }>;
  eventPlans: Array<{
    id: string;
    donor_id: string;
    event_name: string;
    event_date: string;
    location: string;
    expected_attendance: number;
    food_category: string;
    estimated_surplus_meals: number;
    status: 'planned' | 'confirmed' | 'completed';
    standby_ngos: number;
    created_at: string;
  }>;
  volunteerTasks: Array<{
    id: string;
    collection_reference: string;
    food_title: string;
    pickup_area: string;
    drop_area: string;
    volunteer_id?: string | null;
    volunteer_name?: string | null;
    vehicle_type: string;
    status: 'open' | 'assigned' | 'picked_up' | 'delivered';
    created_at: string;
  }>;
  recoveryListings: Array<{
    id: string;
    donor_id: string;
    title: string;
    waste_type: string;
    quantity_kg: number;
    assessment_notes: string;
    recovery_method: 'composting' | 'biogas' | 'pending';
    partner_id?: string | null;
    partner_name?: string | null;
    status: 'available' | 'requested' | 'approved' | 'recovered';
    created_at: string;
  }>;
  temperatureLogs: Array<{
    id: string;
    listing_id: string;
    stage: 'donation' | 'pickup' | 'delivery';
    temperature_c: number;
    observer_name: string;
    notes: string;
    recorded_at: string;
  }>;
}

function buildInitialV2State(): MockV2State {
  const today = new Date().toISOString().slice(0, 10);
  return {
    splitRequests: [],
    splitAllocations: [],
    rescueEvents: [],
    demandRecords: [
      {
        id: 'dem-1',
        collector_id: '22222222-2222-4222-8222-222222222201',
        collector_name: 'Dadar Seva Community Kitchen',
        demand_date: today,
        food_category: 'cooked_meals',
        dietary_type: 'vegetarian',
        required_quantity: 120,
        fulfilled_quantity: 45,
        unit: 'portions',
        city: 'Mumbai',
        latitude: 19.0195,
        longitude: 72.8432,
        notes: 'Evening shelter dinner requirement',
        status: 'partially_fulfilled',
        created_at: new Date().toISOString(),
      },
      {
        id: 'dem-2',
        collector_id: '22222222-2222-4222-8222-222222222202',
        collector_name: 'Mahim Hope Food Bank',
        demand_date: today,
        food_category: 'cooked_meals',
        dietary_type: 'vegetarian',
        required_quantity: 100,
        fulfilled_quantity: 0,
        unit: 'portions',
        city: 'Mumbai',
        latitude: 19.0368,
        longitude: 72.8423,
        notes: 'Community lunch packs',
        status: 'open',
        created_at: new Date().toISOString(),
      },
      {
        id: 'dem-3',
        collector_id: '22222222-2222-4222-8222-222222222203',
        collector_name: 'Nerul Annapurna Shelter',
        demand_date: today,
        food_category: 'bakery',
        dietary_type: 'vegetarian',
        required_quantity: 80,
        fulfilled_quantity: 20,
        unit: 'portions',
        city: 'Navi Mumbai',
        latitude: 19.033,
        longitude: 73.0297,
        notes: 'Morning breakfast loaves',
        status: 'partially_fulfilled',
        created_at: new Date().toISOString(),
      },
    ],
    passports: {
      'AS-DEMO-0001': {
        collection_reference: 'AS-DEMO-0001',
        mode: 'whole',
        food_title: 'Morning Poha & Moong Khichdi Rescue',
        category: 'cooked_meals',
        dietary_type: 'vegan',
        original_quantity: 25,
        allocated_quantity: 25,
        unit: 'kg',
        prepared_at: new Date(Date.now() - 30 * 3600000).toISOString(),
        safe_consume_by: new Date(Date.now() - 20 * 3600000).toISOString(),
        storage_conditions: 'Insulated hot vessels',
        allergens: 'Peanuts',
        donor_organisation: 'Bandra Hearth Bakery',
        collector_organisation: 'Dadar Seva Community Kitchen',
        city: 'Mumbai',
        status: 'completed',
        pickup_confirmed_at: new Date(Date.now() - 26 * 3600000).toISOString(),
        redistribution_confirmed_at: new Date(Date.now() - 24 * 3600000).toISOString(),
        verified_weight_kg: 25,
        actual_meals_served: 62,
        events: [
          {
            id: 'pe-1',
            event_type: 'listing_published',
            event_title: 'Food Handling Declarations Completed & Published',
            actor_role: 'donor',
            actor_organisation: 'Bandra Hearth Bakery',
            occurred_at: new Date(Date.now() - 29 * 3600000).toISOString(),
          },
          {
            id: 'pe-2',
            event_type: 'pickup_confirmed',
            event_title: 'Pickup Verified with One-Time Code',
            actor_role: 'collector',
            actor_organisation: 'Dadar Seva Community Kitchen',
            occurred_at: new Date(Date.now() - 26 * 3600000).toISOString(),
          },
          {
            id: 'pe-3',
            event_type: 'redistribution_completed',
            event_title: 'Community Redistribution Confirmed (62 meals served)',
            actor_role: 'collector',
            actor_organisation: 'Dadar Seva Community Kitchen',
            occurred_at: new Date(Date.now() - 24 * 3600000).toISOString(),
          },
        ],
      },
    },
    recurringSchedules: [
      {
        id: 'rec-1',
        donor_id: '11111111-1111-4111-8111-111111111102',
        title: 'Closing-Hour Multigrain Loaves Draft',
        frequency: 'weekly',
        weekdays: ['Mon', 'Wed', 'Fri'],
        expected_quantity: 25,
        unit: 'boxes',
        category: 'bakery',
        pickup_window: '20:30 - 22:00',
        status: 'active',
        created_at: new Date().toISOString(),
      },
    ],
    eventPlans: [
      {
        id: 'evt-1',
        donor_id: '11111111-1111-4111-8111-111111111103',
        event_name: 'The Great Indian Wedding Reception — Vashi',
        event_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        location: 'Palm Beach Road, Vashi, Navi Mumbai',
        expected_attendance: 900,
        food_category: 'cooked_meals',
        estimated_surplus_meals: 300,
        status: 'planned',
        standby_ngos: 3,
        created_at: new Date().toISOString(),
      },
    ],
    volunteerTasks: [
      {
        id: 'vt-1',
        collection_reference: 'AS-DEMO-0001',
        food_title: 'Chilled Paneer Biryani & Raita Packs',
        pickup_area: 'Vashi Sector 17, Navi Mumbai',
        drop_area: 'Dadar East, Mumbai',
        volunteer_id: null,
        volunteer_name: null,
        vehicle_type: 'Insulated Van / 4-Wheeler',
        status: 'open',
        created_at: new Date().toISOString(),
      },
    ],
    recoveryListings: [
      {
        id: 'recov-1',
        donor_id: '11111111-1111-4111-8111-111111111101',
        title: 'Vegetable Prep Peels & Overripe Produce',
        waste_type: 'Uncooked plant prep waste (non-edible)',
        quantity_kg: 38,
        assessment_notes: 'Sorted free of plastics and packaging; suitable for anaerobic digestion or composting.',
        recovery_method: 'biogas',
        partner_id: null,
        partner_name: 'Navi Mumbai Bio-Energy Cooperative',
        status: 'available',
        created_at: new Date().toISOString(),
      },
    ],
    temperatureLogs: [
      {
        id: 'temp-1',
        listing_id: '33333333-3333-4333-8333-333333333303',
        stage: 'donation',
        temperature_c: 4.1,
        observer_name: 'Arjun Nair (Kitchen Lead)',
        notes: 'Logged from walk-in chiller probe before packing',
        recorded_at: new Date(Date.now() - 45 * 60000).toISOString(),
      },
    ],
  };
}

export function loadMockV2State(): MockV2State {
  try {
    const raw = localStorage.getItem(V2_STORAGE_KEY);
    if (!raw) {
      const fresh = buildInitialV2State();
      saveMockV2State(fresh);
      return fresh;
    }
    return JSON.parse(raw) as MockV2State;
  } catch {
    const fresh = buildInitialV2State();
    saveMockV2State(fresh);
    return fresh;
  }
}

export function saveMockV2State(state: MockV2State): void {
  try {
    localStorage.setItem(V2_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('annasetu:v2-change'));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetMockV2State(): MockV2State {
  const fresh = buildInitialV2State();
  saveMockV2State(fresh);
  return fresh;
}

