import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Flame,
  Inbox,
  Leaf,
  PackagePlus,
  Utensils,
} from 'lucide-react';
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
import { StatCard } from '@/components/common/StatCard';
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

  // Chart data by category for donor's completed + active listings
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
      title={`Welcome, ${profile?.organisation_name || 'Donor'}`}
      subtitle="Manage surplus listings, approve collection requests, and track verified sustainability impact."
      actions={
        <Link
          to="/donor/post-surplus"
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
        >
          <PackagePlus className="h-4 w-4" />
          Post Surplus Food
        </Link>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <div className="space-y-6">
          {/* Stat Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Listings" value={listings.length} subtext={`${activeListings.length} active now`} icon={Utensils} />
            <StatCard
              label="Pending Requests"
              value={pendingRequests.length}
              subtext={`${approvedCollections.length} awaiting pickup`}
              icon={Inbox}
              accent="amber"
            />
            <StatCard
              label="Completed Donations"
              value={completedCollections.length}
              subtext={`${actualMeals} actual meals served`}
              icon={CheckCircle2}
            />
            <StatCard
              label="Verified Food Rescued"
              value={`${rescuedKg.toFixed(1)} kg`}
              subtext={`~${impactEst.illustrativeCo2eAvoidedKg} kg CO₂e avoided (illustrative)`}
              icon={Leaf}
            />
          </div>

          {/* Urgent Listings & Incoming Requests */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                  <Inbox className="h-4 w-4 text-[#166534]" />
                  Incoming Collection Requests
                </h2>
                <Link to="/donor/requests" className="text-xs font-bold text-[#166534] hover:underline">
                  Manage all
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {pendingRequests.length === 0 ? (
                  <EmptyState
                    title="No pending requests"
                    description="Incoming NGO and food bank collection requests will appear here."
                  />
                ) : (
                  pendingRequests.slice(0, 4).map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-[#FAFAF5] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#1F2937]">
                            {req.collector_profile?.organisation_name || 'Collector Organisation'}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            For: <strong>{req.listing?.title}</strong>
                          </p>
                          <p className="mt-1 text-xs text-[#64748B]">
                            Requested pickup: {formatLocalDateTime(req.requested_pickup_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickApprove(req.id)}
                          className="rounded-xl bg-[#166534] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                        >
                          Approve &amp; Lock
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
                  <Flame className="h-4 w-4 text-[#DC2626]" />
                  Urgent &amp; Priority Food Listings
                </h2>
                <Link to="/donor/listings" className="text-xs font-bold text-[#166534] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {urgentListings.length === 0 ? (
                  <EmptyState
                    title="No urgent expirations"
                    description="Active listings nearing their safe-consume-by window appear here."
                    icon={Clock}
                  />
                ) : (
                  urgentListings.slice(0, 4).map((l) => (
                    <Link
                      key={l.id}
                      to={`/donor/listings/${l.id}`}
                      className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 hover:bg-amber-50"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#1F2937]">{l.title}</p>
                        <p className="text-xs text-[#64748B]">
                          {l.quantity} {l.unit} • {l.request_count ?? 0} request(s)
                        </p>
                      </div>
                      <UrgencyBadge safeConsumeBy={l.safe_consume_by} />
                    </Link>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Chart & Achievements */}
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="lg:col-span-7 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h2 className="text-base font-bold text-[#1F2937]">Listed Weight by Food Category (kg)</h2>
              <p className="text-xs text-[#64748B]">
                Only listings with specified kilogram weight are plotted.
              </p>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="kg" fill="#166534" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h2 className="text-base font-bold text-[#1F2937]">Achievement Badges</h2>
              <p className="text-xs text-[#64748B]">
                Earned strictly from verified completed redistributions.
              </p>
              <div className="mt-4 space-y-3">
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

          {/* Recent Listings */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#1F2937]">Recent Surplus Listings</h2>
              <Link to="/donor/listings" className="text-xs font-bold text-[#166534] hover:underline">
                See all listings →
              </Link>
            </div>
            {listings.length === 0 ? (
              <EmptyState
                title="No surplus food posted yet"
                description="Publish your first validated surplus listing so nearby NGOs can collect it."
                action={
                  <Link
                    to="/donor/post-surplus"
                    className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
                  >
                    Post Surplus Food
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

