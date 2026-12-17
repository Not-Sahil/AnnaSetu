import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Compass, Inbox } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { useMatchingListings } from '@/hooks/useMatchingListings';
import type { CollectionRecord, CollectionRequest } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { FoodCard } from '@/components/food/FoodComponents';
import { FoodRescueMap } from '@/components/maps/LeafletComponents';
import { calculateUrgency } from '@/utils/urgency';
import { calculateIllustrativeImpact } from '@/utils/impact';

export function CollectorDashboardPage() {
  const { user, profile, collectorPrefs, refreshProfile } = useAuth();
  const { listings, matchesByListingId, loading: loadingListings } = useMatchingListings();
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [dailyNeed, setDailyNeed] = useState<number>(collectorPrefs?.daily_food_requirement ?? 80);
  const [maxCap, setMaxCap] = useState<number>(collectorPrefs?.maximum_collection_capacity ?? 120);
  const [savingCap, setSavingCap] = useState(false);

  const loadCollectorActivity = useCallback(async () => {
    if (!user) return;
    const [reqs, cols] = await Promise.all([
      dataService.getCollectorRequests(user.id),
      dataService.getCollectionsForUser(user.id),
    ]);
    setRequests(reqs);
    setCollections(cols);
  }, [user]);

  useEffect(() => {
    loadCollectorActivity();
  }, [loadCollectorActivity]);

  useEffect(() => {
    if (collectorPrefs) {
      setDailyNeed(collectorPrefs.daily_food_requirement);
      setMaxCap(collectorPrefs.maximum_collection_capacity);
    }
  }, [collectorPrefs]);

  const handleSaveCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingCap(true);
    try {
      await dataService.upsertCollectorPreferences(user.id, {
        daily_food_requirement: dailyNeed,
        maximum_collection_capacity: maxCap,
      });
      await refreshProfile();
      toast.success('Daily demand and capacity updated.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to update capacity');
    } finally {
      setSavingCap(false);
    }
  };

  const urgentListings = listings.filter((l) => calculateUrgency(l.safe_consume_by) === 'urgent');
  const recommended = [...listings]
    .filter((l) => matchesByListingId[l.id]?.eligible)
    .sort((a, b) => (matchesByListingId[b.id]?.score ?? 0) - (matchesByListingId[a.id]?.score ?? 0));

  const pendingReqs = requests.filter((r) => r.status === 'pending');
  const upcomingPickups = collections.filter((c) => c.status === 'reserved' || c.status === 'collected');
  const completedCols = collections.filter((c) => c.status === 'completed');

  const collectedKg = completedCols.reduce(
    (sum, c) => sum + (c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? 0),
    0
  );
  const mealsServed = completedCols.reduce((sum, c) => sum + (c.actual_meals_served ?? 0), 0);
  const impactEst = calculateIllustrativeImpact(collectedKg);

  const center: [number, number] = [profile?.latitude ?? 19.0195, profile?.longitude ?? 72.8432];

  return (
    <DashboardLayout
      title={profile?.organisation_name || 'Collector Operations'}
      subtitle="View nearby surplus food, match capacity, and plan verified pickups."
      actions={
        <Link to="/collector/explore" className="btn-primary px-3.5 py-2 text-xs">
          <Compass className="h-4 w-4" />
          View available food
        </Link>
      }
    >
      {loadingListings ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          {/* Compact Operational Metrics Strip */}
          <div className="grid divide-y divide-[#DFE5DE] rounded-lg border border-[#DFE5DE] bg-white shadow-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Available donations</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#202822] tabular-nums">
                {listings.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                <span className={urgentListings.length > 0 ? 'font-medium text-[#B42318]' : ''}>
                  {urgentListings.length} urgent (&lt;1h)
                </span>
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Upcoming pickups</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#B45309] tabular-nums">
                {upcomingPickups.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                {pendingReqs.length} pending donor approval
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Completed collections</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#202822] tabular-nums">
                {completedCols.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">{mealsServed} actual meals served</p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Total food collected</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#214E36] tabular-nums">
                {collectedKg.toFixed(1)} kg
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                ~{impactEst.illustrativeCo2eAvoidedKg} kg CO₂e avoided
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Map preview */}
            <div className="rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-card lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#202822]">Nearby donations map</h2>
                <Link to="/collector/map" className="text-xs font-medium text-[#214E36] hover:underline">
                  Full-screen map →
                </Link>
              </div>
              <FoodRescueMap listings={listings} userCenter={center} heightClass="h-80" />
            </div>

            {/* Demand, Capacity & Scheduled Pickups */}
            <div className="space-y-5 lg:col-span-4">
              <form
                onSubmit={handleSaveCapacity}
                className="rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-card space-y-3"
              >
                <div>
                  <h2 className="text-sm font-semibold text-[#202822]">Daily demand &amp; capacity</h2>
                  <p className="text-xs text-[#647067]">
                    Informs deterministic matching compatibility scores.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202822]">
                    Daily food requirement (kg)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dailyNeed}
                    onChange={(e) => setDailyNeed(Number(e.target.value))}
                    className="input-field mt-1 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202822]">
                    Maximum collection capacity (kg)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxCap}
                    onChange={(e) => setMaxCap(Number(e.target.value))}
                    className="input-field mt-1 tabular-nums"
                  />
                </div>
                <button type="submit" disabled={savingCap} className="btn-primary w-full py-2 text-xs">
                  {savingCap ? 'Updating...' : 'Update capacity'}
                </button>
              </form>

              <div className="rounded-lg border border-[#DFE5DE] bg-white p-4 shadow-card">
                <div className="flex items-center justify-between border-b border-[#DFE5DE] pb-2.5">
                  <h3 className="text-sm font-semibold text-[#202822]">Upcoming pickups</h3>
                  <Link to="/collector/requests" className="text-xs font-medium text-[#214E36] hover:underline">
                    Manage →
                  </Link>
                </div>
                <div className="mt-2.5 divide-y divide-[#DFE5DE]">
                  {upcomingPickups.length === 0 ? (
                    <p className="py-2 text-xs text-[#647067]">No active pickups scheduled.</p>
                  ) : (
                    upcomingPickups.slice(0, 4).map((col) => (
                      <Link
                        key={col.id}
                        to="/collector/requests"
                        className="block py-2 first:pt-0 last:pb-0 hover:bg-[#F7F7F2]/60"
                      >
                        <p className="truncate text-xs font-medium text-[#202822]">
                          {col.listing?.title || col.collection_reference}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#647067] tabular-nums">
                          Ref: {col.collection_reference} • {col.status}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recommended Matches */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#202822]">Recommended matches</h2>
                <p className="text-xs text-[#647067]">
                  Ranked by proximity, remaining collection window, capacity, and dietary fit.
                </p>
              </div>
              <Link to="/collector/explore" className="text-xs font-medium text-[#214E36] hover:underline">
                View available food →
              </Link>
            </div>

            {recommended.length === 0 ? (
              <EmptyState
                title="No eligible matched listings right now"
                description="Explore all available food or update your accepted categories and capacity."
                icon={Inbox}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recommended.slice(0, 3).map((item) => (
                  <FoodCard
                    key={item.id}
                    listing={item}
                    match={matchesByListingId[item.id]}
                    portalRole="collector"
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
