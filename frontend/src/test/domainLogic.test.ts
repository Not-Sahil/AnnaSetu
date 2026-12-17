import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase/client', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import { dataService } from '@/services/data/dataService';
import { resetMockState } from '@/services/data/mockSandbox';
import { aggregateVerifiedImpact, calculateIllustrativeImpact } from '@/utils/impact';
import { calculateUrgency, evaluateListingSafety, getDefaultChecklist } from '@/utils/urgency';
import { evaluateMatchFallback } from '@/utils/matching';
import type { CollectionRecord, FoodListing } from '@/types/domain';

describe('Urgency and Food Safety Screening', () => {
  it('classifies Normal, Priority, Urgent, and Expired windows dynamically', () => {
    const now = Date.now();
    expect(calculateUrgency(new Date(now + 4 * 3600000).toISOString(), now)).toBe('normal');
    expect(calculateUrgency(new Date(now + 2 * 3600000).toISOString(), now)).toBe('priority');
    expect(calculateUrgency(new Date(now + 30 * 60000).toISOString(), now)).toBe('urgent');
    expect(calculateUrgency(new Date(now - 5 * 60000).toISOString(), now)).toBe('expired');
  });

  it('requires all 9 safety declarations and rejects refrigeration mismatch', () => {
    const now = Date.now();
    const listing = {
      safe_consume_by: new Date(now + 3 * 3600000).toISOString(),
      pickup_end: new Date(now + 2 * 3600000).toISOString(),
      refrigeration_required: true,
      storage_conditions: 'Chilled at 4C',
      status: 'available' as const,
    };

    const complete = getDefaultChecklist(true);
    expect(evaluateListingSafety(listing, complete, true, now).outcome).toBe('declaration_complete');
    expect(evaluateListingSafety(listing, complete, false, now).outcome).toBe(
      'handling_requirements_incompatible'
    );

    const incomplete = { ...complete, allergens_disclosed: false };
    expect(evaluateListingSafety(listing, incomplete, true, now).outcome).toBe(
      'additional_information_required'
    );
  });
});

describe('Impact Calculations and Deduplication', () => {
  it('calculates illustrative estimates from kg accurately', () => {
    const est = calculateIllustrativeImpact(40);
    expect(est.estimatedPotentialMeals).toBe(100);
    expect(est.illustrativeCo2eAvoidedKg).toBe(100);
  });

  it('counts only completed collections, deduplicates IDs, and never fabricates unknown kg', () => {
    const cols: CollectionRecord[] = [
      {
        id: 'col-1',
        listing_id: 'l-1',
        request_id: 'r-1',
        donor_id: 'd-1',
        collector_id: 'c-1',
        collection_reference: 'AS-1',
        pickup_code_expires_at: new Date().toISOString(),
        actual_redistributed_weight_kg: 15,
        actual_meals_served: 38,
        status: 'completed',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'col-1', // Duplicate should not double-count
        listing_id: 'l-1',
        request_id: 'r-1',
        donor_id: 'd-1',
        collector_id: 'c-1',
        collection_reference: 'AS-1',
        pickup_code_expires_at: new Date().toISOString(),
        actual_redistributed_weight_kg: 15,
        actual_meals_served: 38,
        status: 'completed',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'col-2', // Pending/reserved must be ignored
        listing_id: 'l-2',
        request_id: 'r-2',
        donor_id: 'd-1',
        collector_id: 'c-1',
        collection_reference: 'AS-2',
        pickup_code_expires_at: new Date().toISOString(),
        actual_redistributed_weight_kg: 100,
        actual_meals_served: 250,
        status: 'reserved',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    const summary = aggregateVerifiedImpact(cols, []);
    expect(summary.completed_donations_count).toBe(1);
    expect(summary.total_food_rescued_kg).toBe(15);
    expect(summary.actual_meals_redistributed).toBe(38);
    expect(summary.estimated_potential_meals).toBe(37.5);
  });
});

describe('End-to-End Mock Workflow, Security & Double-Booking Prevention', () => {
  beforeEach(() => {
    resetMockState(false);
  });

  it('prevents expired publishing, duplicate requests, cross-user approval, and double-booking', async () => {
    const donorId = dataService.demoIds.donor;
    const collector1 = dataService.demoIds.collector;
    const collector2 = dataService.demoIds.competingCollector;
    const now = Date.now();

    // 1. Rejects expired food listing
    await expect(
      dataService.createListing(donorId, {
        title: 'Expired Item',
        description: 'Should fail validation',
        category: 'cooked_meals',
        dietary_type: 'vegetarian',
        quantity: 10,
        unit: 'kg',
        weight_kg: 10,
        prepared_at: new Date(now - 3600000).toISOString(),
        safe_consume_by: new Date(now - 60000).toISOString(),
        storage_conditions: 'Hot',
        refrigeration_required: false,
        packaging_condition: 'Sealed',
        pickup_address: 'Dadar West',
        city: 'Mumbai',
        latitude: 19.0178,
        longitude: 72.8302,
        pickup_start: new Date(now - 120000).toISOString(),
        pickup_end: new Date(now - 60000).toISOString(),
        contact_person: 'Rohan',
        contact_number: '9820111201',
        status: 'available',
        checklist_data: getDefaultChecklist(true),
      })
    ).rejects.toThrow();

    // 2. Create valid listing
    const listing = await dataService.createListing(donorId, {
      title: '50 Veg Thalis',
      description: 'Hot freshly packed vegetarian thalis',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 50,
      unit: 'portions',
      weight_kg: 20,
      prepared_at: new Date(now - 30 * 60000).toISOString(),
      safe_consume_by: new Date(now + 3 * 3600000).toISOString(),
      storage_conditions: 'Hot insulated containers',
      refrigeration_required: false,
      packaging_condition: 'Sealed trays',
      pickup_address: 'Dadar West',
      city: 'Mumbai',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: new Date(now).toISOString(),
      pickup_end: new Date(now + 2 * 3600000).toISOString(),
      contact_person: 'Rohan',
      contact_number: '9820111201',
      status: 'available',
      checklist_data: getDefaultChecklist(true),
    });

    // 3. Submit request from collector 1 and verify duplicate prevention
    const req1 = await dataService.submitCollectionRequest(collector1, {
      listing_id: listing.id,
      requested_pickup_at: new Date(now + 30 * 60000).toISOString(),
      contact_person: 'Ananya',
      contact_number: '9820222301',
      transport_available: true,
      handling_requirements_accepted: true,
    });
    await expect(
      dataService.submitCollectionRequest(collector1, {
        listing_id: listing.id,
        requested_pickup_at: new Date(now + 30 * 60000).toISOString(),
        contact_person: 'Ananya',
        contact_number: '9820222301',
        transport_available: true,
        handling_requirements_accepted: true,
      })
    ).rejects.toThrow(/already have an active/i);

    // 4. Competing collector submits request
    const req2 = await dataService.submitCollectionRequest(collector2, {
      listing_id: listing.id,
      requested_pickup_at: new Date(now + 40 * 60000).toISOString(),
      contact_person: 'Imran',
      contact_number: '9820222302',
      transport_available: true,
      handling_requirements_accepted: true,
    });

    // 5. Cross-user approval blocked
    await expect(dataService.approveCollectionRequest(req1.id, collector1)).rejects.toThrow(/Unauthorised/);

    // 6. Donor approves req1 -> req2 rejected & double-booking blocked
    const approved = await dataService.approveCollectionRequest(req1.id, donorId);
    expect(approved.status).toBe('reserved');
    await expect(dataService.approveCollectionRequest(req2.id, donorId)).rejects.toThrow(
      /already reserved/i
    );

    // 7. Pickup & redistribution confirmation (idempotent)
    await dataService.confirmPickup({
      collectionId: approved.collection_id,
      actorId: collector1,
      pickupCode: approved.pickup_code,
      actualQuantity: 50,
      actualWeightKg: 20,
    });
    await dataService.confirmRedistribution({
      collectionId: approved.collection_id,
      actorId: collector1,
      actualWeightKg: 20,
      actualMealsServed: 50,
    });
    // Repeat redistribution call is idempotent & does not double-count
    await dataService.confirmRedistribution({
      collectionId: approved.collection_id,
      actorId: collector1,
      actualWeightKg: 20,
      actualMealsServed: 50,
    });

    const impact = await dataService.getImpactSummary(0);
    expect(impact.completed_donations_count).toBe(3); // 2 seeded + 1 new
  });

  it('computes proximity fallback matching score accurately', () => {
    const now = Date.now();
    const listing: FoodListing = {
      id: 'l-test',
      donor_id: 'd-1',
      title: 'Test Food',
      description: 'Fresh',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 20,
      unit: 'kg',
      weight_kg: 20,
      prepared_at: new Date(now - 3600000).toISOString(),
      safe_consume_by: new Date(now + 2 * 3600000).toISOString(),
      storage_conditions: 'Hot',
      refrigeration_required: false,
      packaging_condition: 'Sealed',
      pickup_address: 'Dadar',
      city: 'Mumbai',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: new Date(now).toISOString(),
      pickup_end: new Date(now + 1.5 * 3600000).toISOString(),
      contact_person: 'Rohan',
      contact_number: '999',
      status: 'available',
      created_at: new Date(now).toISOString(),
      updated_at: new Date(now).toISOString(),
    };
    const res = evaluateMatchFallback(
      listing,
      { id: 'c-1', latitude: 19.0195, longitude: 72.8432 },
      {
        daily_food_requirement: 50,
        maximum_collection_capacity: 100,
        capacity_unit: 'kg',
        accepted_food_categories: ['cooked_meals'],
        accepted_dietary_types: ['vegetarian'],
        refrigeration_available: true,
      },
      35,
      now
    );
    expect(res.eligible).toBe(true);
    expect(res.score).toBeGreaterThan(75);
  });

  it('enforces 5-attempt pickup lockout, blocks valid code bypass when locked, and supports donor reissue', async () => {
    const donorId = dataService.demoIds.donor;
    const collector1 = dataService.demoIds.collector;
    const now = Date.now();
    const listing = await dataService.createListing(donorId, {
      title: 'Lockout Test Veg Biryani',
      description: 'Freshly packed trays',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 30,
      unit: 'portions',
      weight_kg: 12,
      prepared_at: new Date(now - 20 * 60000).toISOString(),
      safe_consume_by: new Date(now + 4 * 3600000).toISOString(),
      storage_conditions: 'Hot',
      refrigeration_required: false,
      packaging_condition: 'Sealed trays',
      pickup_address: 'Dadar West',
      city: 'Mumbai',
      latitude: 19.0178,
      longitude: 72.8302,
      pickup_start: new Date(now).toISOString(),
      pickup_end: new Date(now + 2 * 3600000).toISOString(),
      contact_person: 'Rohan',
      contact_number: '+91-98201-11201',
      status: 'available',
      checklist_data: getDefaultChecklist(true),
    });
    const req = await dataService.submitCollectionRequest(collector1, {
      listing_id: listing.id,
      requested_pickup_at: new Date(now + 30 * 60000).toISOString(),
      contact_person: 'Ananya',
      contact_number: '9820222301',
      transport_available: true,
      handling_requirements_accepted: true,
    });
    const approved = await dataService.approveCollectionRequest(req.id, donorId);

    for (let i = 0; i < 5; i += 1) {
      await expect(
        dataService.confirmPickup({
          collectionId: approved.collection_id,
          actorId: collector1,
          pickupCode: '000000',
        })
      ).rejects.toThrow();
    }

    // Even the original valid code MUST fail once locked
    await expect(
      dataService.confirmPickup({
        collectionId: approved.collection_id,
        actorId: collector1,
        pickupCode: approved.pickup_code,
      })
    ).rejects.toThrow(/locked|5\/5/i);

    // Collector cannot reissue pickup code
    await expect(dataService.reissuePickupCode(approved.collection_id, collector1)).rejects.toThrow(
      /only the listing donor/i
    );

    // Donor reissues new code, invalidates old code, and unlocks pickup
    const reissued = await dataService.reissuePickupCode(approved.collection_id, donorId);
    await dataService.confirmPickup({
      collectionId: approved.collection_id,
      actorId: collector1,
      pickupCode: reissued.pickup_code,
    });
    const cols = await dataService.getCollectionsForUser(collector1);
    const updated = cols.find((c) => c.id === approved.collection_id);
    expect(updated?.status).toBe('collected');
  });
});

