import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CheckCircle2, Compass, Flame, Inbox, Leaf, MapPin, Truck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { useMatchingListings } from '@/hooks/useMatchingListings';
import type { CollectionRecord, CollectionRequest } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';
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
      title={`Welcome, ${profile?.organisation_name || 'Collector'}`}
      subtitle="Discover urgent surplus food, match capacity, and coordinate verified community pickups."
      actions={
        <Link
          to="/collector/explore"
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
        >
          <Compass className="h-4 w-4" />
          Explore Available Food
        </Link>
      }
    >
      {loadingListings ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Available Donations"
              value={listings.length}
              subtext={`${urgentListings.length} urgent (<1h)`}
              icon={Flame}
              accent={urgentListings.length > 0 ? 'red' : 'green'}
            />
            <StatCard
              label="Active Pickups & Requests"
              value={upcomingPickups.length}
              subtext={`${pendingReqs.length} pending donor approval`}
              icon={Truck}
              accent="amber"
            />
            <StatCard
              label="Completed Collections"
              value={completedCols.length}
              subtext={`${mealsServed} actual meals served`}
              icon={CheckCircle2}
            />
            <StatCard
              label="Total Food Collected"
              value={`${collectedKg.toFixed(1)} kg`}
              subtext={`~${impactEst.illustrativeCo2eAvoidedKg} kg CO₂e avoided`}
              icon={Leaf}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Map preview */}
            <div className="lg:col-span-8 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                  <MapPin className="h-4 w-4 text-[#166534]" />
                  Nearby Donations Map
                </h2>
                <Link to="/collector/map" className="text-xs font-bold text-[#166534] hover:underline">
                  Full-screen map →
                </Link>
              </div>
              <FoodRescueMap listings={listings} userCenter={center} heightClass="h-80" />
            </div>

            {/* Quick Demand & Capacity Control */}
            <div className="lg:col-span-4 space-y-5">
              <form
                onSubmit={handleSaveCapacity}
                className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4"
              >
                <h2 className="text-base font-bold text-[#1F2937]">Daily Demand &amp; Capacity</h2>
                <p className="text-xs text-[#64748B]">
                  Used by the intelligent matching engine to recommend compatible donations.
                </p>
                <div>
                  <label className="block text-xs font-bold">Daily Food Requirement (kg)</label>
                  <input
                    type="number"
                    min={0}
                    value={dailyNeed}
                    onChange={(e) => setDailyNeed(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Maximum Collection Capacity (kg)</label>
                  <input
                    type="number"
                    min={1}
                    value={maxCap}
                    onChange={(e) => setMaxCap(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCap}
                  className="w-full rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  {savingCap ? 'Updating...' : 'Update Capacity'}
                </button>
              </form>

              <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1F2937]">Upcoming Pickups</h3>
                  <Link to="/collector/requests" className="text-xs font-bold text-[#166534] hover:underline">
                    Manage
                  </Link>
                </div>
                <div className="mt-3 space-y-2.5">
                  {upcomingPickups.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No active pickups scheduled.</p>
                  ) : (
                    upcomingPickups.slice(0, 3).map((col) => (
                      <Link
                        key={col.id}
                        to="/collector/requests"
                        className="block rounded-xl border border-slate-200 bg-[#FAFAF5] p-3 hover:border-[#166534]/40"
                      >
                        <p className="text-xs font-bold text-[#1F2937]">
                          {col.listing?.title || col.collection_reference}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          Ref: {col.collection_reference} • Status: {col.status}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recommended Listings */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#1F2937]">Recommended Matches For Your Kitchen</h2>
                <p className="text-xs text-[#64748B]">
                  Ranked by proximity, remaining safe window, capacity, and dietary compatibility.
                </p>
              </div>
              <Link to="/collector/explore" className="text-xs font-bold text-[#166534] hover:underline">
                Browse all →
              </Link>
            </div>

            {recommended.length === 0 ? (
              <EmptyState
                title="No eligible matched listings right now"
                description="Try exploring all available food or adjusting your accepted categories and capacity."
                icon={Inbox}
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

