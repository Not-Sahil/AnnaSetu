import { isSupabaseConfigured, supabase } from '@/services/supabase/client';
import {
  fetchSuitableCollectorsForListing,
  type CollectorRecommendation,
} from '@/services/api/backendClient';
import { evaluateMatchFallback } from '@/utils/matching';
import type {
  Achievement,
  CollectionRecord,
  CollectionRequest,
  CollectorPreferences,
  FoodListing,
  FoodSafetyCheck,
  FoodSafetyChecklistData,
  ImpactSummary,
  LeaderboardEntry,
  NotificationItem,
  Profile,
} from '@/types/domain';
import { aggregateVerifiedImpact } from '@/utils/impact';
import {
  computeMockLeaderboard,
  DEMO_COLLECTOR_2_ID,
  DEMO_COLLECTOR_ID,
  DEMO_DONOR_ID,
  evaluateMockAchievements,
  loadMockState,
  resetMockState,
  saveMockState,
} from './mockSandbox';

export interface CreateListingInput {
  title: string;
  description: string;
  category: FoodListing['category'];
  dietary_type: FoodListing['dietary_type'];
  quantity: number;
  unit: FoodListing['unit'];
  weight_kg?: number | null;
  image_url?: string | null;
  ingredients?: string;
  allergens?: string;
  prepared_at: string;
  packaged_at?: string | null;
  safe_consume_by: string;
  storage_conditions: string;
  refrigeration_required: boolean;
  packaging_condition: string;
  pickup_address: string;
  city: string;
  postal_code?: string;
  latitude: number;
  longitude: number;
  pickup_start: string;
  pickup_end: string;
  contact_person: string;
  contact_number: string;
  pickup_instructions?: string;
  allocation_mode?: 'whole' | 'split';
  minimum_claim_quantity?: number | null;
  status: 'draft' | 'available';
  checklist_data: FoodSafetyChecklistData;
}

export interface CreateRequestInput {
  listing_id: string;
  requested_pickup_at: string;
  contact_person: string;
  contact_number: string;
  transport_available: boolean;
  handling_requirements_accepted: boolean;
  message?: string;
}

function hydrateMockListing(l: FoodListing): FoodListing {
  const state = loadMockState();
  const donor = state.profiles.find((p) => p.id === l.donor_id);
  const safety = state.safetyChecks.find((s) => s.listing_id === l.id) || null;
  const reqCount = state.requests.filter((r) => r.listing_id === l.id).length;

  // Enforce automatic expiry visibility dynamically
  const expired =
    (l.status === 'available' || l.status === 'draft') &&
    new Date(l.safe_consume_by).getTime() <= Date.now();

  return {
    ...l,
    status: expired ? 'expired' : l.status,
    donor_profile: donor
      ? {
          id: donor.id,
          organisation_name: donor.organisation_name,
          organisation_type: donor.organisation_type,
          city: donor.city,
          verification_status: donor.verification_status,
        }
      : undefined,
    safety_check: safety,
    request_count: reqCount,
  };
}

export const dataService = {
  // ---------------- Profiles & Preferences ----------------
  async getProfile(userId: string): Promise<Profile | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    }
    const state = loadMockState();
    return state.profiles.find((p) => p.id === userId) || null;
  },

  async updateProfile(userId: string, updates: Partial<Profile>): Promise<Profile> {
    // Strip protected fields on client side too (also enforced by DB trigger)
    const safeUpdates = { ...updates };
    delete safeUpdates.role;
    delete safeUpdates.verification_status;
    delete safeUpdates.id;

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .update(safeUpdates)
        .eq('id', userId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const state = loadMockState();
    const idx = state.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error('Profile not found.');
    state.profiles[idx] = {
      ...state.profiles[idx],
      ...safeUpdates,
      updated_at: new Date().toISOString(),
    };
    saveMockState(state);
    return state.profiles[idx];
  },

  async getCollectorPreferences(collectorId: string): Promise<CollectorPreferences | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collector_preferences')
        .select('*')
        .eq('collector_id', collectorId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    }
    const state = loadMockState();
    return state.preferences.find((p) => p.collector_id === collectorId) || null;
  },

  async upsertCollectorPreferences(
    collectorId: string,
    prefs: Partial<CollectorPreferences>
  ): Promise<CollectorPreferences> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collector_preferences')
        .upsert({ ...prefs, collector_id: collectorId }, { onConflict: 'collector_id' })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }
    const state = loadMockState();
    const idx = state.preferences.findIndex((p) => p.collector_id === collectorId);
    const updated: CollectorPreferences = {
      id: idx >= 0 ? state.preferences[idx].id : `pref-${Date.now()}`,
      collector_id: collectorId,
      daily_food_requirement: prefs.daily_food_requirement ?? 50,
      requirement_unit: prefs.requirement_unit ?? 'kg',
      maximum_collection_capacity: prefs.maximum_collection_capacity ?? 100,
      capacity_unit: prefs.capacity_unit ?? 'kg',
      accepted_food_categories: prefs.accepted_food_categories ?? ['cooked_meals', 'bakery'],
      accepted_dietary_types: prefs.accepted_dietary_types ?? ['vegetarian', 'vegan'],
      refrigeration_available: prefs.refrigeration_available ?? false,
      storage_capabilities: prefs.storage_capabilities ?? 'Ambient dry storage',
      operating_hours: prefs.operating_hours ?? '08:00 - 21:00',
      updated_at: new Date().toISOString(),
    };
    if (idx >= 0) state.preferences[idx] = updated;
    else state.preferences.push(updated);
    saveMockState(state);
    return updated;
  },

  // ---------------- Storage ----------------
  async uploadFoodImage(userId: string, file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Only JPEG, PNG, or WebP images are supported.');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image size must be 5 MB or smaller.');
    }

    if (isSupabaseConfigured && supabase) {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from('food-images').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from('food-images').getPublicUrl(path);
      return data.publicUrl;
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read selected image.'));
      reader.readAsDataURL(file);
    });
  },

  // ---------------- Food Listings ----------------
  async getAvailableListings(): Promise<FoodListing[]> {
    const nowIso = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('food_listings')
        .select(
          '*, donor_profile:profiles!donor_id(id, organisation_name, organisation_type, city, verification_status), safety_check:food_safety_checks(*)'
        )
        .eq('status', 'available')
        .gt('safe_consume_by', nowIso)
        .order('safe_consume_by', { ascending: true });
      if (error) throw new Error(error.message);
      return (data || []).map((row: Record<string, unknown>) => ({
        ...(row as unknown as FoodListing),
        safety_check: Array.isArray(row.safety_check)
          ? (row.safety_check[0] as FoodSafetyCheck | undefined) ?? null
          : (row.safety_check as FoodSafetyCheck | null),
      }));
    }
    const state = loadMockState();
    return state.listings
      .map(hydrateMockListing)
      .filter((l) => l.status === 'available' && new Date(l.safe_consume_by).getTime() > Date.now())
      .sort((a, b) => new Date(a.safe_consume_by).getTime() - new Date(b.safe_consume_by).getTime());
  },

  async getDonorListings(donorId: string): Promise<FoodListing[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('food_listings')
        .select(
          '*, safety_check:food_safety_checks(*), collection_requests(count)'
        )
        .eq('donor_id', donorId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((row: Record<string, unknown>) => ({
        ...(row as unknown as FoodListing),
        safety_check: Array.isArray(row.safety_check)
          ? (row.safety_check[0] as FoodSafetyCheck | undefined) ?? null
          : (row.safety_check as FoodSafetyCheck | null),
        request_count: Array.isArray(row.collection_requests)
          ? ((row.collection_requests[0] as { count?: number } | undefined)?.count ?? 0)
          : 0,
      }));
    }
    const state = loadMockState();
    return state.listings
      .filter((l) => l.donor_id === donorId)
      .map(hydrateMockListing)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getListingById(listingId: string): Promise<FoodListing | null> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('food_listings')
        .select(
          '*, donor_profile:profiles!donor_id(id, organisation_name, organisation_type, city, verification_status), safety_check:food_safety_checks(*)'
        )
        .eq('id', listingId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const row = data as Record<string, unknown>;
      return {
        ...(row as unknown as FoodListing),
        safety_check: Array.isArray(row.safety_check)
          ? (row.safety_check[0] as FoodSafetyCheck | undefined) ?? null
          : (row.safety_check as FoodSafetyCheck | null),
      };
    }
    const state = loadMockState();
    const found = state.listings.find((l) => l.id === listingId);
    return found ? hydrateMockListing(found) : null;
  },

  async createListing(donorId: string, input: CreateListingInput, isDemo = false): Promise<FoodListing> {
    // Server-equivalent validation guard
    if (input.quantity <= 0) throw new Error('Quantity must be greater than zero.');
    if (new Date(input.pickup_end) <= new Date(input.pickup_start)) {
      throw new Error('Pickup end time must be after pickup start time.');
    }
    if (new Date(input.pickup_end) > new Date(input.safe_consume_by)) {
      throw new Error('Pickup window must end before the declared safe-consume-by deadline.');
    }
    if (new Date(input.safe_consume_by).getTime() <= Date.now()) {
      throw new Error('Expired food cannot be published.');
    }

    const { checklist_data, ...listingFields } = input;
    const allChecked = Object.values(checklist_data).every(Boolean);
    if (input.status === 'available' && !allChecked) {
      throw new Error('All required food handling declarations must be completed before publishing.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data: created, error } = await supabase
        .from('food_listings')
        .insert({ ...listingFields, donor_id: donorId, is_demo: isDemo })
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      const { error: safetyErr } = await supabase.from('food_safety_checks').insert({
        listing_id: created.id,
        checklist_data,
        declaration_confirmed: allChecked,
        declared_by: donorId,
      });
      if (safetyErr) throw new Error(safetyErr.message);

      return created;
    }

    const state = loadMockState();
    const nowIso = new Date().toISOString();
    const id = `listing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newListing: FoodListing = {
      ...listingFields,
      id,
      donor_id: donorId,
      is_demo: isDemo || donorId === DEMO_DONOR_ID,
      created_at: nowIso,
      updated_at: nowIso,
    };
    state.listings.unshift(newListing);
    state.safetyChecks.push({
      id: `sc-${id}`,
      listing_id: id,
      checklist_data,
      declaration_confirmed: allChecked,
      declared_by: donorId,
      declared_at: nowIso,
    });

    if (newListing.status === 'available') {
      // Notify collectors in mock mode
      for (const p of state.profiles.filter((pr) => pr.role === 'collector')) {
        state.notifications.unshift({
          id: `notif-new-${id}-${p.id}`,
          user_id: p.id,
          type: 'new_listing',
          title: 'New Surplus Food Available',
          message: `"${newListing.title}" (${newListing.quantity} ${newListing.unit}) was posted in ${newListing.city}.`,
          related_entity_id: id,
          related_entity_type: 'listing',
          is_read: false,
          created_at: nowIso,
        });
      }
    }

    saveMockState(state);
    return hydrateMockListing(newListing);
  },

  async updateListing(
    listingId: string,
    donorId: string,
    updates: Partial<CreateListingInput>
  ): Promise<FoodListing> {
    const { checklist_data, ...listingUpdates } = updates;
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('food_listings')
        .update(listingUpdates)
        .eq('id', listingId)
        .eq('donor_id', donorId)
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      if (checklist_data) {
        await supabase
          .from('food_safety_checks')
          .update({
            checklist_data,
            declaration_confirmed: Object.values(checklist_data).every(Boolean),
          })
          .eq('listing_id', listingId);
      }
      return data;
    }

    const state = loadMockState();
    const idx = state.listings.findIndex((l) => l.id === listingId && l.donor_id === donorId);
    if (idx === -1) throw new Error('Listing not found or unauthorised.');
    const existing = state.listings[idx];
    if (['reserved', 'collected', 'completed'].includes(existing.status)) {
      throw new Error(`Cannot edit food details once listing is ${existing.status}.`);
    }
    state.listings[idx] = {
      ...existing,
      ...listingUpdates,
      updated_at: new Date().toISOString(),
    };
    if (checklist_data) {
      const scIdx = state.safetyChecks.findIndex((s) => s.listing_id === listingId);
      if (scIdx >= 0) {
        state.safetyChecks[scIdx].checklist_data = checklist_data;
        state.safetyChecks[scIdx].declaration_confirmed = Object.values(checklist_data).every(Boolean);
      }
    }
    saveMockState(state);
    return hydrateMockListing(state.listings[idx]);
  },

  async cancelListing(listingId: string, donorId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('food_listings')
        .update({ status: 'cancelled' })
        .eq('id', listingId)
        .eq('donor_id', donorId)
        .in('status', ['draft', 'available']);
      if (error) throw new Error(error.message);
      return;
    }
    const state = loadMockState();
    const idx = state.listings.findIndex((l) => l.id === listingId && l.donor_id === donorId);
    if (idx === -1) throw new Error('Listing not found or unauthorised.');
    if (!['draft', 'available'].includes(state.listings[idx].status)) {
      throw new Error('Only draft or available listings can be cancelled directly.');
    }
    state.listings[idx].status = 'cancelled';
    state.listings[idx].updated_at = new Date().toISOString();
    saveMockState(state);
  },

  // ---------------- Collection Requests ----------------
  async submitCollectionRequest(collectorId: string, input: CreateRequestInput): Promise<CollectionRequest> {
    if (!input.handling_requirements_accepted) {
      throw new Error('You must acknowledge storage and handling requirements.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collection_requests')
        .insert({
          ...input,
          collector_id: collectorId,
          status: 'pending',
        })
        .select('*')
        .single();
      if (error) {
        if (error.message.includes('idx_requests_one_pending_per_collector') || error.code === '23505') {
          throw new Error('You already have an active request for this listing.');
        }
        throw new Error(error.message);
      }
      return data;
    }

    const state = loadMockState();
    const listing = state.listings.find((l) => l.id === input.listing_id);
    if (!listing) throw new Error('Food listing not found.');
    if (listing.status !== 'available') {
      throw new Error(`This listing is ${listing.status} and cannot accept new requests.`);
    }
    if (new Date(listing.safe_consume_by).getTime() <= Date.now()) {
      throw new Error('Cannot request collection for expired food.');
    }
    const dup = state.requests.some(
      (r) =>
        r.listing_id === input.listing_id &&
        r.collector_id === collectorId &&
        ['pending', 'accepted'].includes(r.status)
    );
    if (dup) {
      throw new Error('You already have an active collection request for this listing.');
    }

    const nowIso = new Date().toISOString();
    const newReq: CollectionRequest = {
      id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...input,
      collector_id: collectorId,
      status: 'pending',
      is_demo: listing.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    };
    state.requests.unshift(newReq);

    const collectorProfile = state.profiles.find((p) => p.id === collectorId);
    state.notifications.unshift({
      id: `notif-req-${newReq.id}`,
      user_id: listing.donor_id,
      type: 'new_request',
      title: 'New Collection Request',
      message: `${collectorProfile?.organisation_name || 'A collector'} requested "${listing.title}".`,
      related_entity_id: listing.id,
      related_entity_type: 'listing',
      is_read: false,
      created_at: nowIso,
    });

    saveMockState(state);
    return newReq;
  },

  async getDonorRequests(donorId: string): Promise<CollectionRequest[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collection_requests')
        .select(
          '*, listing:food_listings!inner(*), collector_profile:profiles!collector_id(*, preferences:collector_preferences(*))'
        )
        .eq('listing.donor_id', donorId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((r: Record<string, unknown>) => ({
        ...(r as unknown as CollectionRequest),
        collector_profile: r.collector_profile
          ? {
              ...(r.collector_profile as Profile),
              preferences: Array.isArray((r.collector_profile as Record<string, unknown>).preferences)
                ? ((r.collector_profile as Record<string, unknown>).preferences as CollectorPreferences[])[0] ?? null
                : ((r.collector_profile as Record<string, unknown>).preferences as CollectorPreferences | null),
            }
          : undefined,
      }));
    }

    const state = loadMockState();
    const donorListingIds = new Set(
      state.listings.filter((l) => l.donor_id === donorId).map((l) => l.id)
    );
    return state.requests
      .filter((r) => donorListingIds.has(r.listing_id))
      .map((r) => {
        const listing = state.listings.find((l) => l.id === r.listing_id);
        const collector = state.profiles.find((p) => p.id === r.collector_id);
        const prefs = state.preferences.find((p) => p.collector_id === r.collector_id) || null;
        return {
          ...r,
          listing: listing ? hydrateMockListing(listing) : undefined,
          collector_profile: collector ? { ...collector, preferences: prefs } : undefined,
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async getCollectorRequests(collectorId: string): Promise<CollectionRequest[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collection_requests')
        .select('*, listing:food_listings(*, donor_profile:profiles!donor_id(id, organisation_name, organisation_type, city, verification_status))')
        .eq('collector_id', collectorId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }

    const state = loadMockState();
    return state.requests
      .filter((r) => r.collector_id === collectorId)
      .map((r) => {
        const listing = state.listings.find((l) => l.id === r.listing_id);
        return {
          ...r,
          listing: listing ? hydrateMockListing(listing) : undefined,
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  // ---------------- Atomic Approval, Pickup & Redistribution ----------------
  async approveCollectionRequest(
    requestId: string,
    actorId: string
  ): Promise<{ collection_id: string; collection_reference: string; pickup_code: string; status: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('approve_collection_request', {
        p_request_id: requestId,
      });
      if (error) throw new Error(error.message);
      return data;
    }

    const state = loadMockState();
    const reqIdx = state.requests.findIndex((r) => r.id === requestId);
    if (reqIdx === -1) throw new Error('Collection request not found.');
    const req = state.requests[reqIdx];

    const listingIdx = state.listings.findIndex((l) => l.id === req.listing_id);
    if (listingIdx === -1) throw new Error('Food listing not found.');
    const listing = state.listings[listingIdx];

    if (listing.donor_id !== actorId) {
      throw new Error('Unauthorised: only the listing donor may approve requests.');
    }
    if (new Date(listing.safe_consume_by).getTime() <= Date.now()) {
      listing.status = 'expired';
      saveMockState(state);
      throw new Error('Cannot approve request: this food listing has expired.');
    }
    if (listing.status !== 'available') {
      throw new Error(`This food listing is already ${listing.status} and cannot be double-booked.`);
    }
    if (req.status !== 'pending') {
      throw new Error(`This request is already ${req.status}.`);
    }

    const ref = `AS-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()}`;
    const pickupCode = String(Math.floor(100000 + Math.random() * 900000));
    const nowIso = new Date().toISOString();

    req.status = 'accepted';
    req.responded_at = nowIso;
    req.updated_at = nowIso;
    listing.status = 'reserved';
    listing.updated_at = nowIso;

    const collectionId = `col-${Date.now()}`;
    state.collections.unshift({
      id: collectionId,
      listing_id: listing.id,
      request_id: req.id,
      donor_id: listing.donor_id,
      collector_id: req.collector_id,
      collection_reference: ref,
      pickup_code_plain: pickupCode,
      pickup_code_expires_at: listing.safe_consume_by,
      status: 'reserved',
      is_demo: listing.is_demo,
      created_at: nowIso,
      updated_at: nowIso,
    });

    state.notifications.unshift({
      id: `notif-app-${req.id}`,
      user_id: req.collector_id,
      type: 'request_approved',
      title: 'Collection Request Approved',
      message: `Approved for "${listing.title}". Reference: ${ref} | One-Time Pickup Code: ${pickupCode}`,
      related_entity_id: listing.id,
      related_entity_type: 'listing',
      is_read: false,
      created_at: nowIso,
    });

    for (const other of state.requests) {
      if (other.listing_id === listing.id && other.id !== req.id && other.status === 'pending') {
        other.status = 'rejected';
        other.rejection_reason = 'Listing reserved by another collector organisation.';
        other.responded_at = nowIso;
        state.notifications.unshift({
          id: `notif-rej-${other.id}`,
          user_id: other.collector_id,
          type: 'request_rejected',
          title: 'Listing Reserved by Another Organisation',
          message: `"${listing.title}" has been reserved by another collector.`,
          related_entity_id: listing.id,
          related_entity_type: 'listing',
          is_read: false,
          created_at: nowIso,
        });
      }
    }

    saveMockState(state);
    return { collection_id: collectionId, collection_reference: ref, pickup_code: pickupCode, status: 'reserved' };
  },

  async rejectCollectionRequest(requestId: string, donorId: string, reason?: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('collection_requests')
        .update({
          status: 'rejected',
          rejection_reason: reason || 'Declined by donor.',
          responded_at: new Date().toISOString(),
        })
        .eq('id', requestId);
      if (error) throw new Error(error.message);
      return;
    }

    const state = loadMockState();
    const req = state.requests.find((r) => r.id === requestId);
    if (!req) throw new Error('Request not found.');
    const listing = state.listings.find((l) => l.id === req.listing_id);
    if (!listing || listing.donor_id !== donorId) throw new Error('Unauthorised.');
    req.status = 'rejected';
    req.rejection_reason = reason || 'Declined by donor.';
    req.responded_at = new Date().toISOString();
    state.notifications.unshift({
      id: `notif-rej-${req.id}`,
      user_id: req.collector_id,
      type: 'request_rejected',
      title: 'Collection Request Declined',
      message: `Your request for "${listing.title}" was declined. ${reason || ''}`.trim(),
      related_entity_id: listing.id,
      related_entity_type: 'listing',
      is_read: false,
      created_at: new Date().toISOString(),
    });
    saveMockState(state);
  },

  async getCollectionsForUser(userId: string): Promise<CollectionRecord[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('collections')
        .select(
          '*, listing:food_listings(*), donor_profile:profiles!donor_id(id, organisation_name, city), collector_profile:profiles!collector_id(id, organisation_name, city)'
        )
        .or(`donor_id.eq.${userId},collector_id.eq.${userId}`)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return data || [];
    }

    const state = loadMockState();
    return state.collections
      .filter((c) => c.donor_id === userId || c.collector_id === userId)
      .map((c) => {
        const listing = state.listings.find((l) => l.id === c.listing_id);
        const donor = state.profiles.find((p) => p.id === c.donor_id);
        const collector = state.profiles.find((p) => p.id === c.collector_id);
        return {
          ...c,
          listing: listing ? hydrateMockListing(listing) : undefined,
          donor_profile: donor
            ? { id: donor.id, organisation_name: donor.organisation_name, city: donor.city }
            : undefined,
          collector_profile: collector
            ? { id: collector.id, organisation_name: collector.organisation_name, city: collector.city }
            : undefined,
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async confirmPickup(params: {
    collectionId: string;
    actorId: string;
    pickupCode?: string;
    actualQuantity?: number;
    actualWeightKg?: number;
    conditionNotes?: string;
    rejectAtPickup?: boolean;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('confirm_collection_pickup', {
        p_collection_id: params.collectionId,
        p_pickup_code: params.pickupCode || null,
        p_actual_collected_quantity: params.actualQuantity ?? null,
        p_actual_collected_weight_kg: params.actualWeightKg ?? null,
        p_condition_notes: params.conditionNotes || null,
        p_reject_at_pickup: Boolean(params.rejectAtPickup),
      });
      if (error) throw new Error(error.message);
      if (data && typeof data === 'object' && (data as { verified?: boolean; error?: string }).verified === false) {
        throw new Error(
          (data as { error?: string }).error || 'Pickup verification failed.'
        );
      }
      return;
    }

    const state = loadMockState();
    const col = state.collections.find((c) => c.id === params.collectionId);
    if (!col) throw new Error('Collection record not found.');
    if (params.actorId !== col.donor_id && params.actorId !== col.collector_id) {
      throw new Error('Unauthorised.');
    }
    if (col.status === 'collected') return; // Idempotent
    if (col.status !== 'reserved') {
      throw new Error(`Cannot confirm pickup when status is ${col.status}.`);
    }
    const listing = state.listings.find((l) => l.id === col.listing_id);
    if (!listing) throw new Error('Listing not found.');

    const nowIso = new Date().toISOString();
    if (params.rejectAtPickup) {
      col.status = 'rejected_at_pickup';
      col.condition_notes = params.conditionNotes || 'Rejected during pickup inspection.';
      listing.status = 'cancelled';
      saveMockState(state);
      return;
    }

    if (new Date(listing.safe_consume_by).getTime() <= Date.now()) {
      throw new Error('Cannot confirm pickup after the declared safe-consume-by deadline.');
    }
    if (params.actorId === col.collector_id) {
      const attempts = col.pickup_code_attempts ?? 0;
      if (attempts >= 5) {
        throw new Error(
          'Too many invalid pickup code attempts (5/5). Ask the donor to reissue a new pickup code or confirm handover directly.'
        );
      }
      if (col.pickup_code_plain && params.pickupCode?.trim() !== col.pickup_code_plain) {
        col.pickup_code_attempts = attempts + 1;
        saveMockState(state);
        const remaining = Math.max(0, 5 - col.pickup_code_attempts);
        throw new Error(
          remaining === 0
            ? 'Maximum pickup verification attempts reached (5/5). Verification locked; ask the donor to reissue a new pickup code.'
            : `Invalid one-time pickup code (${remaining} attempts remaining).`
        );
      }
    }

    col.status = 'collected';
    col.pickup_confirmed_at = nowIso;
    col.pickup_confirmed_by = params.actorId;
    col.actual_collected_quantity = params.actualQuantity ?? listing.quantity;
    col.actual_collected_weight_kg = params.actualWeightKg ?? listing.weight_kg ?? null;
    col.condition_notes = params.conditionNotes;
    listing.status = 'collected';
    listing.updated_at = nowIso;

    state.notifications.unshift({
      id: `notif-pu-${col.id}`,
      user_id: col.donor_id,
      type: 'pickup_confirmed',
      title: 'Pickup Confirmed',
      message: `Pickup confirmed for ${col.collection_reference}.`,
      related_entity_id: listing.id,
      related_entity_type: 'listing',
      is_read: false,
      created_at: nowIso,
    });
    saveMockState(state);
  },

  async reissuePickupCode(collectionId: string, actorId: string): Promise<{ pickup_code: string; collection_reference: string }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('reissue_collection_pickup_code', {
        p_collection_id: collectionId,
      });
      if (error) throw new Error(error.message);
      const res = data as { pickup_code: string; collection_reference: string };
      return res;
    }
    const state = loadMockState();
    const col = state.collections.find((c) => c.id === collectionId);
    if (!col) throw new Error('Collection record not found.');
    if (col.donor_id !== actorId) throw new Error('Only the listing donor may reissue pickup codes.');
    if (col.status !== 'reserved') throw new Error('Pickup code can only be reissued while reserved.');
    const listing = state.listings.find((l) => l.id === col.listing_id);
    if (!listing || new Date(listing.safe_consume_by).getTime() <= Date.now()) {
      throw new Error('Cannot reissue pickup code for an expired food listing.');
    }
    const nextCode = String(Math.floor(100000 + Math.random() * 900000));
    col.pickup_code_plain = nextCode;
    col.pickup_code_attempts = 0;
    saveMockState(state);
    return { pickup_code: nextCode, collection_reference: col.collection_reference };
  },

  async confirmRedistribution(params: {
    collectionId: string;
    actorId: string;
    actualWeightKg?: number;
    actualMealsServed?: number;
    notes?: string;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('confirm_redistribution', {
        p_collection_id: params.collectionId,
        p_actual_redistributed_weight_kg: params.actualWeightKg ?? null,
        p_actual_meals_served: params.actualMealsServed ?? null,
        p_notes: params.notes || null,
      });
      if (error) throw new Error(error.message);
      return;
    }

    const state = loadMockState();
    const col = state.collections.find((c) => c.id === params.collectionId);
    if (!col) throw new Error('Collection not found.');
    if (col.collector_id !== params.actorId) throw new Error('Only assigned collector can confirm.');
    if (col.status === 'completed') return; // Idempotent
    if (col.status !== 'collected') throw new Error('Pickup must be confirmed before redistribution.');

    const listing = state.listings.find((l) => l.id === col.listing_id);
    const nowIso = new Date().toISOString();

    col.status = 'completed';
    col.actual_redistributed_weight_kg = params.actualWeightKg ?? col.actual_collected_weight_kg ?? null;
    col.actual_meals_served = params.actualMealsServed ?? null;
    col.condition_notes = params.notes || col.condition_notes;
    col.redistribution_confirmed_at = nowIso;

    if (listing) {
      listing.status = 'completed';
      listing.updated_at = nowIso;
    }

    evaluateMockAchievements(state, col.donor_id);
    evaluateMockAchievements(state, col.collector_id);

    state.notifications.unshift({
      id: `notif-done-${col.id}`,
      user_id: col.donor_id,
      type: 'donation_completed',
      title: 'Donation Redistribution Completed',
      message: `Your donation (${col.collection_reference}) has been redistributed! Impact dashboard updated.`,
      related_entity_id: col.listing_id,
      related_entity_type: 'listing',
      is_read: false,
      created_at: nowIso,
    });

    saveMockState(state);
  },

  async cancelCollectionReservation(collectionId: string, actorId: string, reason?: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('cancel_collection_reservation', {
        p_collection_id: collectionId,
        p_reason: reason || 'Cancelled before pickup',
      });
      if (error) throw new Error(error.message);
      return;
    }

    const state = loadMockState();
    const col = state.collections.find((c) => c.id === collectionId);
    if (!col) throw new Error('Collection not found.');
    if (col.donor_id !== actorId && col.collector_id !== actorId) throw new Error('Unauthorised.');
    if (col.status !== 'reserved') throw new Error('Only reserved collections can be cancelled.');

    const listing = state.listings.find((l) => l.id === col.listing_id);
    const req = state.requests.find((r) => r.id === col.request_id);
    col.status = 'cancelled';
    col.condition_notes = reason || 'Cancelled before pickup';
    if (req) req.status = 'cancelled';
    if (listing) {
      const stillValid =
        new Date(listing.safe_consume_by).getTime() > Date.now() &&
        new Date(listing.pickup_end).getTime() > Date.now();
      listing.status =
        actorId === col.collector_id && stillValid
          ? 'available'
          : new Date(listing.safe_consume_by).getTime() <= Date.now()
            ? 'expired'
            : 'cancelled';
    }
    saveMockState(state);
  },

  // ---------------- Notifications ----------------
  async getNotifications(userId: string): Promise<NotificationItem[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message);
      return data || [];
    }
    const state = loadMockState();
    return state.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  async markNotificationRead(notificationId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', userId);
      if (error) throw new Error(error.message);
      return;
    }
    const state = loadMockState();
    const n = state.notifications.find((item) => item.id === notificationId && item.user_id === userId);
    if (n) {
      n.is_read = true;
      saveMockState(state);
    }
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (error) throw new Error(error.message);
      return;
    }
    const state = loadMockState();
    for (const n of state.notifications) {
      if (n.user_id === userId) n.is_read = true;
    }
    saveMockState(state);
  },

  // ---------------- Impact, Leaderboard & Achievements ----------------
  async getImpactSummary(days = 0): Promise<ImpactSummary> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_public_impact_summary', { p_days: days });
      if (error) throw new Error(error.message);
      return data;
    }
    const state = loadMockState();
    return aggregateVerifiedImpact(state.collections, state.listings, days);
  },

  async getPublicImpactCharts(days = 0): Promise<{
    time_series: Array<{ date: string; kg: number; meals: number; co2e: number; count: number }>;
    category_distribution: Array<{ category: string; kg: number; count: number }>;
    status_distribution: Array<{ status: string; count: number }>;
    donor_contributions: Array<{ name: string; kg: number; donations: number }>;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_public_impact_charts', { p_days: days });
      if (!error && data) {
        return {
          time_series: data.time_series || [],
          category_distribution: data.category_distribution || [],
          status_distribution: data.status_distribution || [],
          donor_contributions: data.donor_contributions || [],
        };
      }
    }

    // Fallback aggregation (Mock Mode or prior to 009 migration)
    const { completedCollections, allListings } = await this.getImpactChartData();
    const cutoffMs = days > 0 ? Date.now() - days * 86400000 : -Infinity;
    const scopedCols = completedCollections.filter(
      (c) => new Date(c.redistribution_confirmed_at || c.created_at).getTime() >= cutoffMs
    );
    const scopedListings = allListings.filter(
      (l) => new Date(l.created_at).getTime() >= cutoffMs
    );

    const byDateMap = new Map<string, { date: string; kg: number; meals: number; co2e: number; count: number }>();
    const catMap = new Map<string, { category: string; kg: number; count: number }>();
    const donorMap = new Map<string, { name: string; kg: number; donations: number }>();

    for (const col of scopedCols) {
      const dt = new Date(col.redistribution_confirmed_at || col.created_at).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      });
      const kg = col.actual_redistributed_weight_kg ?? col.actual_collected_weight_kg ?? 0;
      const prev = byDateMap.get(dt) || { date: dt, kg: 0, meals: 0, co2e: 0, count: 0 };
      prev.kg = Math.round((prev.kg + kg) * 100) / 100;
      prev.meals += col.actual_meals_served ?? 0;
      prev.co2e = Math.round((prev.co2e + kg * 2.5) * 100) / 100;
      prev.count += 1;
      byDateMap.set(dt, prev);

      const cat = col.listing?.category || 'other';
      const prevCat = catMap.get(cat) || { category: cat, kg: 0, count: 0 };
      prevCat.kg = Math.round((prevCat.kg + (kg > 0 ? kg : 1)) * 100) / 100;
      prevCat.count += 1;
      catMap.set(cat, prevCat);

      const dName = col.donor_profile?.organisation_name || 'Verified Donor';
      const prevD = donorMap.get(dName) || { name: dName, kg: 0, donations: 0 };
      prevD.kg = Math.round((prevD.kg + kg) * 100) / 100;
      prevD.donations += 1;
      donorMap.set(dName, prevD);
    }

    const statusMap = new Map<string, number>();
    for (const l of scopedListings) {
      statusMap.set(l.status, (statusMap.get(l.status) || 0) + 1);
    }

    return {
      time_series: Array.from(byDateMap.values()),
      category_distribution: Array.from(catMap.values()),
      status_distribution: Array.from(statusMap.entries()).map(([status, count]) => ({
        status,
        count,
      })),
      donor_contributions: Array.from(donorMap.values()).sort((a, b) => b.kg - a.kg),
    };
  },

  async getRecommendedCollectorsForListing(listing: FoodListing): Promise<CollectorRecommendation[]> {
    if (isSupabaseConfigured && supabase) {
      const apiRes = await fetchSuitableCollectorsForListing(listing.id);
      if (apiRes) return apiRes;

      // Graceful proximity fallback from Supabase collector profiles when FastAPI is unavailable
      const { data, error } = await supabase
        .from('profiles')
        .select('id, organisation_name, organisation_type, city, latitude, longitude, collector_preferences(*)')
        .eq('role', 'collector');
      if (error || !data) return [];

      return (data as Array<Record<string, unknown>>)
        .map((row) => {
          const prefsRaw = row.collector_preferences;
          const prefs = Array.isArray(prefsRaw)
            ? (prefsRaw[0] as CollectorPreferences | undefined) || null
            : ((prefsRaw as CollectorPreferences | null) ?? null);
          const match = evaluateMatchFallback(
            listing,
            {
              id: String(row.id),
              latitude: row.latitude as number | null,
              longitude: row.longitude as number | null,
            },
            prefs
          );
          return {
            collector_id: String(row.id),
            organisation_name: String(row.organisation_name || 'Collector Organisation'),
            organisation_type: (row.organisation_type as string | null) || null,
            city: (row.city as string | null) || null,
            daily_food_requirement: prefs?.daily_food_requirement ?? null,
            maximum_collection_capacity: prefs?.maximum_collection_capacity ?? null,
            capacity_unit: prefs?.capacity_unit ?? 'kg',
            refrigeration_available: Boolean(prefs?.refrigeration_available),
            match,
          };
        })
        .filter((item) => item.match.eligible)
        .sort((a, b) => b.match.score - a.match.score);
    }

    const state = loadMockState();
    return state.profiles
      .filter((p) => p.role === 'collector')
      .map((p) => {
        const prefs = state.preferences.find((pr) => pr.collector_id === p.id) || null;
        return {
          collector_id: p.id,
          organisation_name: p.organisation_name,
          organisation_type: p.organisation_type,
          city: p.city,
          daily_food_requirement: prefs?.daily_food_requirement ?? null,
          maximum_collection_capacity: prefs?.maximum_collection_capacity ?? null,
          capacity_unit: prefs?.capacity_unit ?? 'kg',
          refrigeration_available: Boolean(prefs?.refrigeration_available),
          match: evaluateMatchFallback(listing, p, prefs),
        };
      })
      .filter((item) => item.match.eligible)
      .sort((a, b) => b.match.score - a.match.score);
  },

  async getImpactChartData(): Promise<{
    completedCollections: CollectionRecord[];
    allListings: FoodListing[];
  }> {
    if (isSupabaseConfigured && supabase) {
      const [colsRes, listRes] = await Promise.all([
        supabase.from('collections').select('*, listing:food_listings(category, title)').eq('status', 'completed'),
        supabase.from('food_listings').select('id, status, category, created_at, weight_kg'),
      ]);
      return {
        completedCollections: (colsRes.data || []) as CollectionRecord[],
        allListings: (listRes.data || []) as FoodListing[],
      };
    }
    const state = loadMockState();
    return {
      completedCollections: state.collections
        .filter((c) => c.status === 'completed')
        .map((c) => ({
          ...c,
          listing: state.listings.find((l) => l.id === c.listing_id),
          donor_profile: state.profiles.find((p) => p.id === c.donor_id),
        })),
      allListings: state.listings.map(hydrateMockListing),
    };
  },

  async getLeaderboard(
    role: 'donor' | 'collector',
    period: 'weekly' | 'monthly' | 'all_time'
  ): Promise<LeaderboardEntry[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_leaderboard', {
        p_role: role,
        p_period: period,
      });
      if (error) throw new Error(error.message);
      return data || [];
    }
    const state = loadMockState();
    return computeMockLeaderboard(state, role, period);
  },

  async getUserAchievements(userId: string): Promise<{
    all: Achievement[];
    unlockedIds: Set<string>;
  }> {
    if (isSupabaseConfigured && supabase) {
      const [allRes, userRes] = await Promise.all([
        supabase.from('achievements').select('*').order('qualification_threshold', { ascending: true }),
        supabase.from('user_achievements').select('achievement_id, awarded_at').eq('user_id', userId),
      ]);
      if (allRes.error) throw new Error(allRes.error.message);
      return {
        all: allRes.data || [],
        unlockedIds: new Set((userRes.data || []).map((u) => u.achievement_id)),
      };
    }
    const state = loadMockState();
    return {
      all: state.achievements,
      unlockedIds: new Set(
        state.userAchievements.filter((u) => u.user_id === userId).map((u) => u.achievement_id)
      ),
    };
  },

  // ---------------- Demo Utilities ----------------
  async resetDemoSandbox(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('reset_demo_sandbox');
      if (error) throw new Error(error.message);
      return;
    }
    resetMockState(true);
  },

  async simulateCompetingRequestMock(listingId: string): Promise<CollectionRequest> {
    if (isSupabaseConfigured && supabase) {
      throw new Error('In live Supabase mode, open a second browser/incognito session as another collector to test competing requests.');
    }
    const state = loadMockState();
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing) throw new Error('Listing not found.');
    const existing = state.requests.find(
      (r) => r.listing_id === listingId && r.collector_id === DEMO_COLLECTOR_2_ID
    );
    if (existing) return existing;

    const req: CollectionRequest = {
      id: `req-compete-${Date.now()}`,
      listing_id: listingId,
      collector_id: DEMO_COLLECTOR_2_ID,
      requested_pickup_at: listing.pickup_start,
      contact_person: 'Imran Shaikh',
      contact_number: '+91-98202-22302',
      transport_available: true,
      handling_requirements_accepted: true,
      message: 'Mahim Hope Food Bank van can collect immediately.',
      status: 'pending',
      is_demo: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    state.requests.unshift(req);
    saveMockState(state);
    return req;
  },

  demoIds: {
    donor: DEMO_DONOR_ID,
    collector: DEMO_COLLECTOR_ID,
    competingCollector: DEMO_COLLECTOR_2_ID,
  },
};

