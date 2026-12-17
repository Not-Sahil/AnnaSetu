import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import type { FoodCategory, FoodListing, ListingStatus } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FoodCard } from '@/components/food/FoodComponents';
import { ConfirmationDialog, EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { CATEGORY_LABELS, STATUS_LABELS } from '@/utils/urgency';

export function DonorListingsPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FoodCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<ListingStatus | 'all'>('all');
  const [cancelTarget, setCancelTarget] = useState<FoodListing | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      setListings(await dataService.getDonorListings(user.id));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = listings.filter((l) => {
    const matchText =
      l.title.toLowerCase().includes(search.toLowerCase()) ||
      l.pickup_address.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === 'all' || l.category === categoryFilter;
    const matchStatus = statusFilter === 'all' || l.status === statusFilter;
    return matchText && matchCat && matchStatus;
  });

  const handleCancel = async () => {
    if (!user || !cancelTarget) return;
    try {
      await dataService.cancelListing(cancelTarget.id, user.id);
      toast.success('Listing cancelled.');
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to cancel listing');
    }
  };

  return (
    <DashboardLayout
      title="My Food Listings"
      subtitle="Search, filter, edit eligible drafts, and monitor expiry countdowns."
      actions={
        <Link
          to="/donor/post-surplus"
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
        >
          <PackagePlus className="h-4 w-4" />
          New Listing
        </Link>
      }
    >
      <div className="mb-6 grid gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card sm:grid-cols-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search listings or address..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as FoodCategory | 'all')}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="all">All Categories</option>
          {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ListingStatus | 'all')}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="all">All Statuses</option>
          {(Object.keys(STATUS_LABELS) as ListingStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching listings"
          description="Try adjusting your filters or post a new surplus food listing."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.id} className="space-y-2">
              <FoodCard listing={item} portalRole="donor" />
              {['draft', 'available'].includes(item.status) && (
                <div className="flex gap-2">
                  <Link
                    to={`/donor/listings/${item.id}/edit`}
                    className="flex-1 rounded-xl border border-slate-200 bg-white py-1.5 text-center text-xs font-semibold text-[#1F2937] hover:bg-slate-50"
                  >
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCancelTarget(item)}
                    className="flex-1 rounded-xl border border-red-200 bg-white py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    Cancel Listing
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(cancelTarget)}
        title="Cancel this listing?"
        description={`"${cancelTarget?.title}" will be marked Cancelled and hidden from collectors.`}
        confirmLabel="Cancel Listing"
        destructive
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </DashboardLayout>
  );
}

