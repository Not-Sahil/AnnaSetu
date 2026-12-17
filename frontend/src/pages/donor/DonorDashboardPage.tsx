import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Inbox, PackagePlus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { Achievement, CollectionRecord, CollectionRequest, FoodListing } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { FoodCard } from '@/components/food/FoodComponents';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { AchievementBadge } from '@/components/achievements/AchievementBadge';
import { calculateUrgency, formatLocalDateTime } from '@/utils/urgency';
import { calculateIllustrativeImpact } from '@/utils/impact';

export function DonorDashboardPage() {
  const { user, profile } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [collections, setCollections] = useState<CollectionRecord[]>([]);
  const [achievements, setAchievements] = useState<{ all: Achievement[]; unlockedIds: Set<string> }>({
    all: [],
    unlockedIds: new Set(),
  });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [l, r, c, a] = await Promise.all([
        dataService.getDonorListings(user.id),
        dataService.getDonorRequests(user.id),
        dataService.getCollectionsForUser(user.id),
        dataService.getUserAchievements(user.id),
      ]);
      setListings(l);
      setRequests(r);
      setCollections(c);
      setAchievements(a);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
    const onMock = () => loadData();
    window.addEventListener('annasetu:mock-change', onMock);
    return () => window.removeEventListener('annasetu:mock-change', onMock);
  }, [loadData]);

  const handleQuickApprove = async (requestId: string) => {
    if (!user) return;
    try {
      const res = await dataService.approveCollectionRequest(requestId, user.id);
      toast.success(
        `Request approved! Ref: ${res.collection_reference} | Pickup Code: ${res.pickup_code}`
      );
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to approve request');
    }
  };

  const activeListings = listings.filter((l) => l.status === 'available');
  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const approvedCollections = collections.filter((c) => c.status === 'reserved');
  const completedCollections = collections.filter((c) => c.status === 'completed');

  const rescuedKg = completedCollections.reduce(
    (sum, c) => sum + (c.actual_redistributed_weight_kg ?? c.actual_collected_weight_kg ?? 0),
    0
  );
  const actualMeals = completedCollections.reduce((sum, c) => sum + (c.actual_meals_served ?? 0), 0);
  const impactEst = calculateIllustrativeImpact(rescuedKg);

  const urgentListings = activeListings.filter((l) => {
    const u = calculateUrgency(l.safe_consume_by);
    return u === 'urgent' || u === 'priority';
  });

  const chartData = ['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy'].map(
    (cat) => ({
      name: cat.replace('_', ' '),
      kg: listings
        .filter((l) => l.category === cat)
        .reduce((acc, l) => acc + (l.weight_kg ?? 0), 0),
    })
  );

  return (
    <DashboardLayout
      title={profile?.organisation_name || 'Donor Operations'}
      subtitle="Manage active surplus listings, review collection requests, and confirm handovers."
      actions={
        <Link to="/donor/post-surplus" className="btn-primary px-3.5 py-2 text-xs">
          <PackagePlus className="h-4 w-4" />
          Post surplus food
        </Link>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          {/* Compact Divided Metrics Strip */}
          <div className="grid divide-y divide-[#DFE5DE] rounded-lg border border-[#DFE5DE] bg-white shadow-card sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Active listings</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#202822] tabular-nums">
                {activeListings.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">{listings.length} total posted</p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Pending requests</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#B45309] tabular-nums">
                {pendingRequests.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                {approvedCollections.length} awaiting pickup
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Completed donations</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#202822] tabular-nums">
                {completedCollections.length}
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">{actualMeals} actual meals served</p>
            </div>
            <div className="p-4">
              <p className="text-xs font-medium text-[#647067]">Verified food rescued</p>
              <p className="mt-1 text-[28px] font-semibold leading-tight text-[#214E36] tabular-nums">
                {rescuedKg.toFixed(1)} kg
              </p>
              <p className="mt-0.5 text-xs text-[#647067] tabular-nums">
                ~{impactEst.illustrativeCo2eAvoidedKg} kg CO₂e avoided
              </p>
            </div>
          </div>

          {/* Pending Collection Requests Table + Urgent Expirations */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="min-w-0 rounded-lg border border-[#DFE5DE] bg-white shadow-card lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE5DE] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[#202822]">
                  Pending collection requests
                </h2>
                <Link to="/donor/requests" className="text-xs font-medium text-[#214E36] hover:underline">
                  Review collection requests →
                </Link>
              </div>

              <div className="p-4">
                {pendingRequests.length === 0 ? (
                  <EmptyState
                    title="No pending requests"
                    description="Incoming NGO and shelter collection requests appear here."
                    icon={Inbox}
                  />
                ) : (
                  <div className="divide-y divide-[#DFE5DE]">
                    {pendingRequests.slice(0, 5).map((req) => (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#202822]">
                            {req.collector_profile?.organisation_name || 'Collector Organisation'}
                          </p>
                          <p className="text-xs text-[#647067]">
                            {req.listing?.title} •{' '}
                            <span className="tabular-nums">
                              Pickup {formatLocalDateTime(req.requested_pickup_at)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickApprove(req.id)}
                          className="btn-primary px-3 py-1.5 text-xs"
                        >
                          Approve &amp; lock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="min-w-0 rounded-lg border border-[#DFE5DE] bg-white shadow-card lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE5DE] px-5 py-3.5">
                <h2 className="text-sm font-semibold text-[#202822]">
                  Time-sensitive listings
                </h2>
                <Link to="/donor/listings" className="text-xs font-medium text-[#214E36] hover:underline">
                  All listings →
                </Link>
              </div>
              <div className="p-4">
                {urgentListings.length === 0 ? (
                  <EmptyState
                    title="No urgent deadlines"
                    description="Listings within 3 hours of safe-consume-by appear here."
                    icon={Clock}
                  />
                ) : (
                  <div className="divide-y divide-[#DFE5DE]">
                    {urgentListings.slice(0, 5).map((l) => (
                      <Link
                        key={l.id}
                        to={`/donor/listings/${l.id}`}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 hover:bg-[#F7F7F2]/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#202822]">{l.title}</p>
                          <p className="text-xs text-[#647067] tabular-nums">
                            {l.quantity} {l.unit} • {l.request_count ?? 0} request(s)
                          </p>
                        </div>
                        <UrgencyBadge safeConsumeBy={l.safe_consume_by} />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Upcoming Handovers (when reserved) */}
          {approvedCollections.length > 0 && (
            <section className="rounded-lg border border-[#DFE5DE] bg-white shadow-card">
              <div className="flex items-center justify-between border-b border-[#DFE5DE] px-5 py-3">
                <h2 className="text-sm font-semibold text-[#202822]">Upcoming scheduled pickups</h2>
                <Link to="/donor/requests" className="text-xs font-medium text-[#214E36] hover:underline">
                  View active pickups →
                </Link>
              </div>
              <div className="divide-y divide-[#DFE5DE] px-5">
                {approvedCollections.slice(0, 4).map((col) => (
                  <Link
                    key={col.id}
                    to={`/donor/listings/${col.listing_id}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs hover:bg-[#F7F7F2]/60"
                  >
                    <div>
                      <span className="font-semibold text-[#202822]">
                        {col.listing?.title || col.collection_reference}
                      </span>{' '}
                      <span className="text-[#647067]">
                        • Collector: {col.collector_profile?.organisation_name || 'Assigned NGO'}
                      </span>
                    </div>
                    <span className="font-medium text-[#214E36] tabular-nums">
                      Ref: {col.collection_reference}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Category Weight Breakdown & Verified Achievements */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-lg border border-[#DFE5DE] bg-white p-5 shadow-card lg:col-span-7">
              <h2 className="text-sm font-semibold text-[#202822]">
                Listed weight by category (kg)
              </h2>
              <p className="text-xs text-[#647067]">
                Calculated only from listings with supplied kilogram weight.
              </p>
              <div className="mt-4 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5DE" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="kg" fill="#214E36" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-lg border border-[#DFE5DE] bg-white p-5 shadow-card lg:col-span-5">
              <h2 className="text-sm font-semibold text-[#202822]">Recognition milestones</h2>
              <p className="text-xs text-[#647067]">
                Awarded from verified completed redistributions.
              </p>
              <div className="mt-4 space-y-2.5">
                {achievements.all.slice(0, 4).map((ach) => (
                  <AchievementBadge
                    key={ach.id}
                    achievement={ach}
                    unlocked={achievements.unlockedIds.has(ach.id)}
                  />
                ))}
              </div>
            </section>
          </div>

          {/* Recent Surplus Listings */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#202822]">Recent food listings</h2>
              <Link to="/donor/listings" className="text-xs font-medium text-[#214E36] hover:underline">
                View all listings →
              </Link>
            </div>
            {listings.length === 0 ? (
              <EmptyState
                title="No surplus food posted yet"
                description="Post your first validated listing so nearby organisations can collect it."
                action={
                  <Link to="/donor/post-surplus" className="btn-primary text-xs">
                    Post surplus food
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {listings.slice(0, 3).map((l) => (
                  <FoodCard key={l.id} listing={l} portalRole="donor" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
