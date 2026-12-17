import { isSupabaseConfigured, supabase } from '@/services/supabase/client';
import { authHeaders, API_BASE_URL } from '@/services/api/backendClient';
import { loadMockState, saveMockState } from '@/services/data/mockSandbox';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import type { FoodListing } from '@/types/domain';
import type {
  DemandRecord,
  FoodPassportData,
  RescueEvent,
  SplitAllocationRecord,
  SplitAllocationRequest,
  SplitAllocationSummary,
} from '@/types/v2';

export const v2DataService = {
  // ---------------- Smart Split Allocation ----------------
  async getSplitAllocationSummary(listingId: string): Promise<SplitAllocationSummary> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_listing_allocation_summary', {
        p_listing_id: listingId,
      });
      if (error) throw new Error(error.message);
      return data;
    }
    const mock = loadMockState();
    const v2 = loadMockV2State();
    const listing = mock.listings.find((l) => l.id === listingId);
    if (!listing) throw new Error('Listing not found.');
    const allocs = v2.splitAllocations.filter((a) => a.listing_id === listingId);
    const reserved = allocs.filter((a) => a.status === 'reserved').reduce((s, a) => s + a.allocated_quantity, 0);
    const collected = allocs.filter((a) => a.status === 'collected').reduce((s, a) => s + a.allocated_quantity, 0);
    const completed = allocs.filter((a) => a.status === 'completed').reduce((s, a) => s + a.allocated_quantity, 0);
    return {
      listing_id: listing.id,
      allocation_mode: (listing as FoodListing & { allocation_mode?: 'whole' | 'split' }).allocation_mode || 'whole',
      total_quantity: listing.quantity,
      minimum_claim_quantity: 10,
      unit: listing.unit,
      reserved_quantity: reserved,
      collected_quantity: collected,
      completed_quantity: completed,
      remaining_quantity: Math.max(0, listing.quantity - (reserved + collected + completed)),
    };
  },

  async getSplitRequestsForListing(listingId: string): Promise<SplitAllocationRequest[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('split_allocation_requests')
        .select('*, collector:profiles!collector_id(organisation_name)')
        .eq('listing_id', listingId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        ...(r as unknown as SplitAllocationRequest),
        collector_name: (r.collector as { organisation_name?: string } | null)?.organisation_name,
      }));
    }
    const mock = loadMockState();
    const v2 = loadMockV2State();
    return v2.splitRequests
      .filter((r) => r.listing_id === listingId)
      .map((r) => ({
        ...r,
        collector_name: mock.profiles.find((p) => p.id === r.collector_id)?.organisation_name || 'Collector',
      }));
  },

  async getSplitAllocationsForListing(listingId: string): Promise<SplitAllocationRecord[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('split_allocations')
        .select('*, collector:profiles!collector_id(organisation_name)')
        .eq('listing_id', listingId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((a: Record<string, unknown>) => ({
        ...(a as unknown as SplitAllocationRecord),
        collector_name: (a.collector as { organisation_name?: string } | null)?.organisation_name,
      }));
    }
    const mock = loadMockState();
    const v2 = loadMockV2State();
    return v2.splitAllocations
      .filter((a) => a.listing_id === listingId)
      .map((a) => ({
        ...a,
        collector_name: mock.profiles.find((p) => p.id === a.collector_id)?.organisation_name || 'Collector',
      }));
  },

  async requestPartialCollection(params: {
    listingId: string;
    collectorId: string;
    requestedQuantity: number;
    requestedPickupAt: string;
    contactPerson: string;
    contactNumber: string;
    transportAvailable: boolean;
    handlingAccepted: boolean;
    message?: string;
  }): Promise<{ request_id: string; status: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('request_partial_collection', {
        p_listing_id: params.listingId,
        p_requested_quantity: params.requestedQuantity,
        p_requested_pickup_at: params.requestedPickupAt,
        p_contact_person: params.contactPerson,
        p_contact_number: params.contactNumber,
        p_transport_available: params.transportAvailable,
        p_handling_requirements_accepted: params.handlingAccepted,
        p_message: params.message || null,
      });
      if (error) throw new Error(error.message);
      return data;
    }
    const mock = loadMockState();
    const v2 = loadMockV2State();
    const listing = mock.listings.find((l) => l.id === params.listingId);
    if (!listing) throw new Error('Listing not found.');
    const summary = await this.getSplitAllocationSummary(params.listingId);
    if (params.requestedQuantity <= 0 || params.requestedQuantity > summary.remaining_quantity) {
      throw new Error(`Requested quantity must be between 1 and ${summary.remaining_quantity} ${listing.unit}.`);
    }
    const dup = v2.splitRequests.some(
      (r) => r.listing_id === params.listingId && r.collector_id === params.collectorId && r.status === 'pending'
    );
    if (dup) throw new Error('You already have a pending partial request on this listing.');

    const reqId = `sreq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    v2.splitRequests.unshift({
      id: reqId,
      listing_id: params.listingId,
      collector_id: params.collectorId,
      requested_quantity: params.requestedQuantity,
      unit: listing.unit,
      requested_pickup_at: params.requestedPickupAt,
      contact_person: params.contactPerson,
      contact_number: params.contactNumber,
      transport_available: params.transportAvailable,
      message: params.message,
      status: 'pending',
      created_at: new Date().toISOString(),
    });
    saveMockV2State(v2);
    return { request_id: reqId, status: 'pending' };
  },

  async approvePartialCollection(
    requestId: string,
    donorId: string
  ): Promise<{
    allocation_id: string;
    collection_reference: string;
    pickup_code: string;
    pickup_qr_token: string;
    remaining_quantity: number;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('approve_partial_collection', {
        p_request_id: requestId,
      });
      if (error) throw new Error(error.message);
      return data;
    }
    const mock = loadMockState();
    const v2 = loadMockV2State();
    const req = v2.splitRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Partial request not found.');
    const listing = mock.listings.find((l) => l.id === req.listing_id);
    if (!listing || listing.donor_id !== donorId) throw new Error('Unauthorised.');
    const summary = await this.getSplitAllocationSummary(listing.id);
    if (req.requested_quantity > summary.remaining_quantity) {
      throw new Error(`Over-allocation prevented: only ${summary.remaining_quantity} ${listing.unit} remaining.`);
    }
    req.status = 'accepted';
    const ref = `ASP-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const qrToken = `qr_${Math.random().toString(36).slice(2)}${Date.now()}`;
    const allocId = `salloc-${Date.now()}`;
    const collectorOrg = mock.profiles.find((p) => p.id === req.collector_id)?.organisation_name || 'Collector';
    const donorOrg = mock.profiles.find((p) => p.id === donorId)?.organisation_name || 'Donor';

    v2.splitAllocations.unshift({
      id: allocId,
      listing_id: listing.id,
      request_id: req.id,
      donor_id: donorId,
      collector_id: req.collector_id,
      allocated_quantity: req.requested_quantity,
      unit: listing.unit,
      collection_reference: ref,
      pickup_code_plain: code,
      pickup_qr_token_plain: qrToken,
      status: 'reserved',
      created_at: new Date().toISOString(),
    });
    v2.passports[ref] = {
      collection_reference: ref,
      mode: 'split',
      food_title: listing.title,
      category: listing.category,
      dietary_type: listing.dietary_type,
      original_quantity: listing.quantity,
      allocated_quantity: req.requested_quantity,
      unit: listing.unit,
      prepared_at: listing.prepared_at,
      safe_consume_by: listing.safe_consume_by,
      storage_conditions: listing.storage_conditions,
      allergens: listing.allergens,
      donor_organisation: donorOrg,
      collector_organisation: collectorOrg,
      city: listing.city,
      status: 'reserved',
      events: [
        {
          id: `pe-${Date.now()}`,
          event_type: 'allocation_reserved',
          event_title: `Split Allocation Approved (${req.requested_quantity} ${listing.unit})`,
          actor_role: 'donor',
          actor_organisation: donorOrg,
          occurred_at: new Date().toISOString(),
        },
      ],
    };

    const remaining = summary.remaining_quantity - req.requested_quantity;
    if (remaining <= 0) {
      listing.status = 'reserved';
      saveMockState(mock);
    }
    saveMockV2State(v2);
    return {
      allocation_id: allocId,
      collection_reference: ref,
      pickup_code: code,
      pickup_qr_token: qrToken,
      remaining_quantity: Math.max(0, remaining),
    };
  },

  async confirmPartialPickup(params: {
    allocationId: string;
    actorId: string;
    pickupCode?: string;
    pickupQrToken?: string;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('confirm_partial_pickup', {
        p_allocation_id: params.allocationId,
        p_pickup_code: params.pickupCode || null,
        p_pickup_qr_token: params.pickupQrToken || null,
      });
      if (error) throw new Error(error.message);
      if (data && typeof data === 'object' && (data as { verified?: boolean; error?: string }).verified === false) {
        throw new Error((data as { error?: string }).error || 'Pickup verification failed.');
      }
      return;
    }
    const v2 = loadMockV2State();
    const alloc = v2.splitAllocations.find((a) => a.id === params.allocationId);
    if (!alloc) throw new Error('Allocation not found.');
    if (params.actorId !== alloc.donor_id && params.actorId !== alloc.collector_id) {
      throw new Error('Unauthorised.');
    }
    if (alloc.status === 'collected') return;
    if (alloc.status !== 'reserved') {
      throw new Error(`Pickup cannot be confirmed in status ${alloc.status}.`);
    }
    if (params.actorId === alloc.collector_id) {
      const attempts = alloc.pickup_code_attempts ?? 0;
      if (attempts >= 5) {
        throw new Error(
          'Pickup verification locked after 5 failed attempts. Ask the donor to reissue pickup credentials.'
        );
      }
      const codeOk = Boolean(params.pickupCode && params.pickupCode.trim() === alloc.pickup_code_plain);
      const qrOk = Boolean(params.pickupQrToken && params.pickupQrToken.trim() === alloc.pickup_qr_token_plain);
      if (!codeOk && !qrOk) {
        alloc.pickup_code_attempts = attempts + 1;
        saveMockV2State(v2);
        const rem = Math.max(0, 5 - alloc.pickup_code_attempts);
        throw new Error(
          rem === 0
            ? 'Maximum verification attempts reached (5/5). Locked until donor reissues pickup credentials.'
            : `Invalid pickup code or QR verification token (${rem} attempts remaining).`
        );
      }
    }
    alloc.status = 'collected';
    const passport = v2.passports[alloc.collection_reference];
    if (passport) {
      passport.status = 'collected';
      passport.pickup_confirmed_at = new Date().toISOString();
      passport.events.push({
        id: `pe-pu-${Date.now()}`,
        event_type: 'pickup_confirmed',
        event_title: 'Pickup Verified',
        actor_role: 'collector',
        occurred_at: new Date().toISOString(),
      });
    }
    saveMockV2State(v2);
  },

  async reissuePartialPickupCredentials(
    allocationId: string,
    actorId: string
  ): Promise<{ pickup_code: string; pickup_qr_token: string; collection_reference: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('reissue_partial_pickup_credentials', {
        p_allocation_id: allocationId,
      });
      if (error) throw new Error(error.message);
      return data as { pickup_code: string; pickup_qr_token: string; collection_reference: string };
    }
    const v2 = loadMockV2State();
    const alloc = v2.splitAllocations.find((a) => a.id === allocationId);
    if (!alloc) throw new Error('Split allocation not found.');
    if (alloc.donor_id !== actorId) throw new Error('Only the listing donor may reissue credentials.');
    if (alloc.status !== 'reserved') throw new Error('Credentials can only be reissued while reserved.');
    const nextCode = String(Math.floor(100000 + Math.random() * 900000));
    const nextQr = `QR-${Math.random().toString(36).slice(2, 12).toUpperCase()}`;
    alloc.pickup_code_plain = nextCode;
    alloc.pickup_qr_token_plain = nextQr;
    alloc.pickup_code_attempts = 0;
    saveMockV2State(v2);
    return {
      pickup_code: nextCode,
      pickup_qr_token: nextQr,
      collection_reference: alloc.collection_reference,
    };
  },

  async confirmPartialRedistribution(params: {
    allocationId: string;
    weightKg?: number;
    mealsServed?: number;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('confirm_partial_redistribution', {
        p_allocation_id: params.allocationId,
        p_actual_redistributed_weight_kg: params.weightKg ?? null,
        p_actual_meals_served: params.mealsServed ?? null,
      });
      if (error) throw new Error(error.message);
      return;
    }
    const v2 = loadMockV2State();
    const alloc = v2.splitAllocations.find((a) => a.id === params.allocationId);
    if (!alloc) throw new Error('Allocation not found.');
    alloc.status = 'completed';
    alloc.actual_redistributed_weight_kg = params.weightKg ?? null;
    alloc.actual_meals_served = params.mealsServed ?? null;
    const passport = v2.passports[alloc.collection_reference];
    if (passport) {
      passport.status = 'completed';
      passport.redistribution_confirmed_at = new Date().toISOString();
      passport.verified_weight_kg = params.weightKg ?? null;
      passport.actual_meals_served = params.mealsServed ?? null;
      passport.events.push({
        id: `pe-red-${Date.now()}`,
        event_type: 'redistribution_completed',
        event_title: `Community Redistribution Confirmed (${params.mealsServed ?? 0} meals served)`,
        actor_role: 'collector',
        occurred_at: new Date().toISOString(),
      });
    }
    saveMockV2State(v2);
  },

  // ---------------- Optimiser Call ----------------
  async optimiseSplitPlan(listing: FoodListing, remainingQty: number) {
    const mock = loadMockState();
    const v2 = loadMockV2State();
    const candidates = mock.profiles
      .filter((p) => p.role === 'collector')
      .map((p) => {
        const prefs = mock.preferences.find((pr) => pr.collector_id === p.id);
        const dem = v2.demandRecords
          .filter((d) => d.collector_id === p.id && d.status !== 'cancelled')
          .reduce((s, d) => s + Math.max(0, d.required_quantity - (d.fulfilled_quantity || 0)), 0);
        return {
          collector_id: p.id,
          organisation_name: p.organisation_name,
          available_capacity: prefs?.maximum_collection_capacity || 100,
          capacity_unit: listing.unit,
          unmet_demand: dem || 80,
          accepted_food_categories: prefs?.accepted_food_categories || ['cooked_meals'],
          accepted_dietary_types: prefs?.accepted_dietary_types || ['vegetarian'],
          refrigeration_available: prefs?.refrigeration_available ?? true,
          transport_available: true,
          latitude: p.latitude,
          longitude: p.longitude,
        };
      });

    if (isSupabaseConfigured && supabase) {
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_BASE_URL}/api/v2/allocation/optimise`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            listing: {
              id: listing.id,
              title: listing.title,
              category: listing.category,
              dietary_type: listing.dietary_type,
              total_quantity: listing.quantity,
              remaining_quantity: remainingQty,
              minimum_claim_quantity: 10,
              unit: listing.unit,
              safe_consume_by: listing.safe_consume_by,
              pickup_end: listing.pickup_end,
              refrigeration_required: listing.refrigeration_required,
              latitude: listing.latitude,
              longitude: listing.longitude,
            },
            candidates,
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) return await res.json();
      } catch {
        // Fallback below
      }
    }

    // Deterministic client fallback matching OR-Tools logic when FastAPI is offline
    let rem = remainingQty;
    const allocs = [];
    for (const c of candidates) {
      if (rem <= 0) break;
      const take = Math.min(rem, c.unmet_demand, c.available_capacity);
      if (take > 0) {
        rem -= take;
        allocs.push({
          collector_id: c.collector_id,
          organisation_name: c.organisation_name,
          allocated_quantity: take,
          unit: listing.unit,
          approximate_distance_km: null,
          reasons: [`Matches unmet demand (${c.unmet_demand} ${listing.unit})`],
        });
      }
    }
    return {
      listing_id: listing.id,
      total_available: remainingQty,
      allocated_total: remainingQty - rem,
      unallocated_quantity: rem,
      utilisation_percent: remainingQty > 0 ? Math.round(((remainingQty - rem) / remainingQty) * 1000) / 10 : 0,
      unit: listing.unit,
      solver_used: 'deterministic_greedy_fallback',
      allocations: allocs,
      note: 'Recommendation only — requires donor approval.',
    };
  },

  // ---------------- SOS Rescue ----------------
  async getRescueEvents(): Promise<RescueEvent[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('rescue_events')
        .select('*, listing:food_listings(title)')
        .order('created_at', { ascending: false });
      return (data || []).map((e: Record<string, unknown>) => ({
        ...(e as unknown as RescueEvent),
        listing_title: (e.listing as { title?: string } | null)?.title,
      }));
    }
    return loadMockV2State().rescueEvents;
  },

  async activateSosRescue(listing: FoodListing, donorId: string, reason = 'Approaching safe collection deadline'): Promise<RescueEvent> {
    if (new Date(listing.safe_consume_by).getTime() - Date.now() < 20 * 60000) {
      throw new Error('Cannot activate SOS rescue with under 20 minutes remaining.');
    }
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('rescue_events')
        .insert({
          listing_id: listing.id,
          donor_id: donorId,
          trigger_mode: 'manual',
          reason,
          latest_feasible_pickup_at: new Date(new Date(listing.pickup_end).getTime() - 20 * 60000).toISOString(),
          status: 'active',
          is_demo: Boolean(listing.is_demo),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const v2 = loadMockV2State();
    const ev: RescueEvent = {
      id: `sos-${Date.now()}`,
      listing_id: listing.id,
      listing_title: listing.title,
      donor_id: donorId,
      trigger_mode: 'manual',
      reason,
      escalation_level: 1,
      latest_feasible_pickup_at: new Date(new Date(listing.pickup_end).getTime() - 20 * 60000).toISOString(),
      status: 'active',
      alerts_sent: 3,
      created_at: new Date().toISOString(),
    };
    v2.rescueEvents.unshift(ev);
    saveMockV2State(v2);
    return ev;
  },

  // ---------------- Demand Intelligence ----------------
  async getDemandRecords(): Promise<DemandRecord[]> {
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from('demand_records')
        .select('*, collector:profiles!collector_id(organisation_name)')
        .order('created_at', { ascending: false });
      return (data || []).map((d: Record<string, unknown>) => ({
        ...(d as unknown as DemandRecord),
        collector_name: (d.collector as { organisation_name?: string } | null)?.organisation_name,
      }));
    }
    return loadMockV2State().demandRecords;
  },

  async createDemandRecord(input: Omit<DemandRecord, 'id' | 'created_at' | 'status'>): Promise<DemandRecord> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('demand_records')
        .insert({ ...input, status: 'open' })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const v2 = loadMockV2State();
    const rec: DemandRecord = {
      ...input,
      id: `dem-${Date.now()}`,
      fulfilled_quantity: 0,
      status: 'open',
      created_at: new Date().toISOString(),
    };
    v2.demandRecords.unshift(rec);
    saveMockV2State(v2);
    return rec;
  },

  // ---------------- Food Passport ----------------
  async getFoodPassport(reference: string): Promise<FoodPassportData | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_public_food_passport', {
        p_reference: reference,
      });
      if (!error && data) return data as FoodPassportData;
      return null;
    }
    const v2 = loadMockV2State();
    return v2.passports[reference] || null;
  },
};

