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
import { calculateUrgency, CATEGORY_LABELS, DIETARY_LABELS, formatLocalDateTime } from '@/utils/urgency';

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
      title="Explore Available Food"
      subtitle="Filter surplus listings by dietary compatibility, distance, and collection deadline."
      actions={
        <div className="flex items-center gap-0.5 rounded-lg border border-[#DFE5DE] bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            aria-label="Grid view"
            className={`rounded-md p-1.5 ${
              viewMode === 'grid' ? 'bg-[#214E36] text-white' : 'text-[#647067] hover:bg-[#F7F7F2]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            aria-label="List view"
            className={`rounded-md p-1.5 ${
              viewMode === 'list' ? 'bg-[#214E36] text-white' : 'text-[#647067] hover:bg-[#F7F7F2]'
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="mb-5 grid gap-3 rounded-lg border border-[#DFE5DE] bg-white p-3.5 shadow-card sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#647067]" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search food, donor, or city..."
            className="input-field pl-9"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as FoodCategory | 'all')}
          className="input-field"
        >
          <option value="all">All categories</option>
          {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>

        <select
          value={dietary}
          onChange={(e) => setDietary(e.target.value as DietaryType | 'all')}
          className="input-field"
        >
          <option value="all">All dietary types</option>
          {(Object.keys(DIETARY_LABELS) as DietaryType[]).map((d) => (
            <option key={d} value={d}>
              {DIETARY_LABELS[d]}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          className="input-field"
        >
          <option value="recommended">Sort: Recommended</option>
          <option value="nearest">Sort: Nearest first</option>
          <option value="expiring">Sort: Expiring soon</option>
          <option value="recent">Sort: Recently posted</option>
          <option value="quantity">Sort: Largest quantity</option>
        </select>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#DFE5DE] px-3 py-2 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5 font-medium text-[#202822]">
            <input
              type="checkbox"
              checked={urgentOnly}
              onChange={(e) => setUrgentOnly(e.target.checked)}
              className="accent-[#B42318]"
            />
            Urgent only
          </label>
          <select
            value={maxDistanceKm}
            onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
            className="bg-transparent font-medium text-[#214E36] outline-none tabular-nums"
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <div className="overflow-x-auto rounded-lg border border-[#DFE5DE] bg-white shadow-card">
          <table className="min-w-full divide-y divide-[#DFE5DE] text-left text-xs">
            <thead className="bg-[#F7F7F2] font-medium text-[#647067]">
              <tr>
                <th className="px-4 py-2.5">Food item</th>
                <th className="px-4 py-2.5">Quantity</th>
                <th className="px-4 py-2.5">Location</th>
                <th className="px-4 py-2.5">Deadline</th>
                <th className="px-4 py-2.5">Urgency</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE5DE]">
              {filtered.map((item) => {
                const match = matchesByListingId[item.id];
                return (
                  <tr key={item.id} className="hover:bg-[#F7F7F2]/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#202822]">{item.title}</p>
                      <p className="text-[#647067]">
                        {item.donor_profile?.organisation_name || 'Donor'} • {DIETARY_LABELS[item.dietary_type]}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#202822] tabular-nums">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="px-4 py-3 text-[#647067] tabular-nums">
                      {match?.approximate_distance_km != null
                        ? `~${match.approximate_distance_km} km (${item.city})`
                        : item.city}
                    </td>
                    <td className="px-4 py-3 text-[#647067] tabular-nums">
                      <div>{formatLocalDateTime(item.pickup_end)}</div>
                      <ExpiryCountdown safeConsumeBy={item.safe_consume_by} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <UrgencyBadge safeConsumeBy={item.safe_consume_by} />
                        {match?.eligible && (
                          <span className="text-[11px] font-medium text-[#214E36] tabular-nums">
                            {Math.round(match.score)}% match
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/collector/food/${item.id}`} className="btn-primary px-3 py-1.5 text-xs">
                        View details
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashboardLayout>
  );
}
