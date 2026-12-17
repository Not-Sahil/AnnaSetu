import { useEffect, useState } from 'react';
import { LayoutGrid, List, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMatchingListings } from '@/hooks/useMatchingListings';
import type { DietaryType, FoodCategory, FoodListing } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { FoodCard } from '@/components/food/FoodComponents';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { ExpiryCountdown } from '@/components/common/ExpiryCountdown';
import { calculateUrgency, CATEGORY_LABELS, DIETARY_LABELS } from '@/utils/urgency';

type SortOption = 'recommended' | 'nearest' | 'expiring' | 'recent' | 'quantity';

export function CollectorExplorePage() {
  const { listings, matchesByListingId, loading, error, refetch } = useMatchingListings();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [dietary, setDietary] = useState<DietaryType | 'all'>('all');
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(50);
  const [sortBy, setSortBy] = useState<SortOption>('recommended');

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim().toLowerCase()), 250);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const filtered = listings
    .filter((item) => {
      if (debouncedSearch) {
        const hay = `${item.title} ${item.description} ${item.city} ${
          item.donor_profile?.organisation_name || ''
        }`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      if (category !== 'all' && item.category !== category) return false;
      if (dietary !== 'all' && item.dietary_type !== dietary) return false;
      if (urgentOnly) {
        const u = calculateUrgency(item.safe_consume_by);
        if (u !== 'urgent' && u !== 'priority') return false;
      }
      const dist = matchesByListingId[item.id]?.approximate_distance_km;
      if (dist != null && dist > maxDistanceKm) return false;
      return true;
    })
    .sort((a: FoodListing, b: FoodListing) => {
      if (sortBy === 'recommended') {
        return (matchesByListingId[b.id]?.score ?? 0) - (matchesByListingId[a.id]?.score ?? 0);
      }
      if (sortBy === 'nearest') {
        return (
          (matchesByListingId[a.id]?.approximate_distance_km ?? 999) -
          (matchesByListingId[b.id]?.approximate_distance_km ?? 999)
        );
      }
      if (sortBy === 'expiring') {
        return new Date(a.safe_consume_by).getTime() - new Date(b.safe_consume_by).getTime();
      }
      if (sortBy === 'quantity') {
        return (b.weight_kg ?? b.quantity) - (a.weight_kg ?? a.quantity);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <DashboardLayout
      title="Explore Available Surplus Food"
      subtitle="Search, filter by dietary and storage compatibility, and claim eligible donations."
      actions={
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`rounded-lg p-1.5 ${viewMode === 'grid' ? 'bg-[#166534] text-white' : 'text-[#64748B]'}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`rounded-lg p-1.5 ${viewMode === 'list' ? 'bg-[#166534] text-white' : 'text-[#64748B]'}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="mb-6 grid gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search food, donor, or city..."
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as FoodCategory | 'all')}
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
          value={dietary}
          onChange={(e) => setDietary(e.target.value as DietaryType | 'all')}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="all">All Dietary Types</option>
          {(Object.keys(DIETARY_LABELS) as DietaryType[]).map((d) => (
            <option key={d} value={d}>
              {DIETARY_LABELS[d]}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
        >
          <option value="recommended">Sort: Recommended</option>
          <option value="nearest">Sort: Nearest first</option>
          <option value="expiring">Sort: Expiring soon</option>
          <option value="recent">Sort: Recently posted</option>
          <option value="quantity">Sort: Largest quantity</option>
        </select>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs">
          <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={urgentOnly}
              onChange={(e) => setUrgentOnly(e.target.checked)}
              className="accent-[#DC2626]"
            />
            Urgent/Priority
          </label>
          <select
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
            className="bg-transparent font-bold text-[#166534] outline-none"
            aria-label="Maximum distance"
          >
            <option value={5}>≤5 km</option>
            <option value={15}>≤15 km</option>
            <option value={35}>≤35 km</option>
            <option value={50}>≤50 km</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No available surplus food matches your filters"
          description="Try widening your distance filter or clearing category restrictions."
        />
      ) : viewMode === 'grid' ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <FoodCard
              key={item.id}
              listing={item}
              match={matchesByListingId[item.id]}
              portalRole="collector"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const match = matchesByListingId[item.id];
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#1F2937]">{item.title}</h3>
                    <UrgencyBadge safeConsumeBy={item.safe_consume_by} />
                    {match?.eligible && (
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-bold text-[#14532D]">
                        {Math.round(match.score)}% Match
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">
                    {item.donor_profile?.organisation_name} • {item.quantity} {item.unit} •{' '}
                    {match?.approximate_distance_km != null
                      ? `~${match.approximate_distance_km} km straight-line`
                      : item.city}
                  </p>
                  <ExpiryCountdown safeConsumeBy={item.safe_consume_by} />
                </div>

                <Link
                  to={`/collector/food/${item.id}`}
                  className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  View &amp; Request
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}

