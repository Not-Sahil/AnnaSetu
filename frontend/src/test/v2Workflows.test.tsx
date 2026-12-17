import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/supabase/client', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import { dataService } from '@/services/data/dataService';
import { resetMockState, loadMockState, saveMockState } from '@/services/data/mockSandbox';
import { resetMockV2State } from '@/services/data/mockV2Store';
import { v2DataService } from '@/services/data/v2DataService';
import { getDefaultChecklist } from '@/utils/urgency';
import type { FoodListing } from '@/types/domain';

describe('AnnaSetu v2 Split Allocation, Overbooking Prevention & Food Passport', () => {
  beforeEach(() => {
    resetMockState(false);
    resetMockV2State();
  });

  it('allocates 300 meals across 3 NGOs, prevents overbooking, and mints public QR food passports', async () => {
    const donorId = dataService.demoIds.donor;
    const now = Date.now();
    const listing = await dataService.createListing(donorId, {
      title: '300 Wedding Meals',
      description: 'Confirmed wedding surplus',
      category: 'cooked_meals',
      dietary_type: 'vegetarian',
      quantity: 300,
      unit: 'portions',
      weight_kg: 120,
      prepared_at: new Date(now - 30 * 60000).toISOString(),
      safe_consume_by: new Date(now + 4 * 3600000).toISOString(),
      storage_conditions: 'Hot insulated trays',
      refrigeration_required: false,
      packaging_condition: 'Sealed trays',
      pickup_address: 'Vashi Sector 17',
      city: 'Navi Mumbai',
      latitude: 19.0745,
      longitude: 72.9978,
      pickup_start: new Date(now).toISOString(),
      pickup_end: new Date(now + 3 * 3600000).toISOString(),
      contact_person: 'Arjun',
      contact_number: '+91-98201-11203',
      status: 'available',
      checklist_data: getDefaultChecklist(true),
    });

    // Mark listing split mode in mock state
    const mock = loadMockState();
    const found = mock.listings.find((l) => l.id === listing.id) as FoodListing & {
      allocation_mode?: 'whole' | 'split';
    };
    found.allocation_mode = 'split';
    saveMockState(mock);

    const claims = [
      { collectorId: dataService.demoIds.collector, qty: 120 },
      { collectorId: dataService.demoIds.competingCollector, qty: 100 },
      { collectorId: '22222222-2222-4222-8222-222222222203', qty: 80 },
    ];

    const refs: string[] = [];
    for (const c of claims) {
      const req = await v2DataService.requestPartialCollection({
        listingId: listing.id,
        collectorId: c.collectorId,
        requestedQuantity: c.qty,
        requestedPickupAt: new Date(now + 30 * 60000).toISOString(),
        contactPerson: 'Coord',
        contactNumber: '9820200000',
        transportAvailable: true,
        handlingAccepted: true,
      });
      const app = await v2DataService.approvePartialCollection(req.request_id, donorId);
      refs.push(app.collection_reference);
    }

    const summary = await v2DataService.getSplitAllocationSummary(listing.id);
    expect(summary.remaining_quantity).toBe(0);
    expect(summary.reserved_quantity).toBe(300);

    // 4th partial request exceeding remaining 0 must reject
    await expect(
      v2DataService.requestPartialCollection({
        listingId: listing.id,
        collectorId: dataService.demoIds.collector,
        requestedQuantity: 10,
        requestedPickupAt: new Date(now + 30 * 60000).toISOString(),
        contactPerson: 'Extra',
        contactNumber: '9820200001',
        transportAvailable: true,
        handlingAccepted: true,
      })
    ).rejects.toThrow();

    // Public passport contains reference & events without secret pickup codes
    const passport = await v2DataService.getFoodPassport(refs[0]);
    expect(passport).not.toBeNull();
    expect(passport?.allocated_quantity).toBe(120);
    expect((passport as unknown as Record<string, unknown>).pickup_code_plain).toBeUndefined();

    // Verify 5-attempt lockout on partial pickup and donor reissue recovery
    const allocs = await v2DataService.getSplitAllocationsForListing(listing.id);
    const firstAlloc = allocs[0];
    for (let i = 0; i < 5; i += 1) {
      await expect(
        v2DataService.confirmPartialPickup({
          allocationId: firstAlloc.id,
          actorId: firstAlloc.collector_id,
          pickupCode: '999999',
        })
      ).rejects.toThrow();
    }
    await expect(
      v2DataService.confirmPartialPickup({
        allocationId: firstAlloc.id,
        actorId: firstAlloc.collector_id,
        pickupCode: firstAlloc.pickup_code_plain,
      })
    ).rejects.toThrow(/locked/i);

    const freshCreds = await v2DataService.reissuePartialPickupCredentials(firstAlloc.id, donorId);
    await v2DataService.confirmPartialPickup({
      allocationId: firstAlloc.id,
      actorId: firstAlloc.collector_id,
      pickupCode: freshCreds.pickup_code,
    });
    const afterAllocs = await v2DataService.getSplitAllocationsForListing(listing.id);
    expect(afterAllocs.find((a) => a.id === firstAlloc.id)?.status).toBe('collected');
  });
});

