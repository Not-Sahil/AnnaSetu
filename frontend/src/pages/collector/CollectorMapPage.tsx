import { useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useMatchingListings } from '@/hooks/useMatchingListings';
import type { FoodCategory } from '@/types/domain';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FoodRescueMap } from '@/components/maps/LeafletComponents';
import { UrgencyBadge } from '@/components/common/UrgencyBadge';
import { CATEGORY_LABELS } from '@/utils/urgency';

export function CollectorMapPage() {
  const { profile } = useAuth();
  const { listings, matchesByListingId } = useMatchingListings();

  const [center, setCenter] = useState<[number, number]>([
    profile?.latitude ?? 19.0195,
    profile?.longitude ?? 72.8432,
  ]);
  const [category, setCategory] = useState<FoodCategory | 'all'>('all');
  const [maxKm, setMaxKm] = useState<number>(50);
  const [query, setQuery] = useState('');

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCenter([pos.coords.latitude, pos.coords.longitude]),
      () => {}
    );
  };

  const filtered = listings.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      if (!`${item.title} ${item.city} ${item.pickup_address}`.toLowerCase().includes(q)) return false;
    }
    const d = matchesByListingId[item.id]?.approximate_distance_km;
    if (d != null && d > maxKm) return false;
    return true;
  });

  return (
    <DashboardLayout
      title="Interactive Food Rescue Map"
      subtitle="Colour-coded urgency pins across nearby areas. Approximate straight-line distances shown."
      actions={
        <button
          type="button"
          onClick={handleLocateMe}
          className="btn-secondary text-xs"
        >
          <LocateFixed className="h-3.5 w-3.5 text-[#214E36]" />
          Recenter on Me
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFE5DE] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#647067]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter location or food..."
              className="input-field w-56 pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as FoodCategory | 'all')}
            className="input-field w-auto"
          >
            <option value="all">All Categories</option>
            {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <select
            value={maxKm}
            onChange={(e) => setMaxKm(Number(e.target.value))}
            className="input-field w-auto"
          >
            <option value={5}>Within 5 km</option>
            <option value={15}>Within 15 km</option>
            <option value={35}>Within 35 km</option>
            <option value={50}>Within 50 km</option>
          </select>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-[#647067]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#214E36]" /> Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" /> Priority
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B42318]" /> Urgent
          </span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 overflow-hidden rounded-lg border border-[#DFE5DE]">
          <FoodRescueMap listings={filtered} userCenter={center} heightClass="h-[520px]" />
        </div>
        <div className="lg:col-span-4 overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
          <div className="border-b border-[#DFE5DE] bg-[#F7F7F2] px-4 py-2.5 text-xs font-medium text-[#647067] tabular-nums">
            Showing {filtered.length} active {filtered.length === 1 ? 'listing' : 'listings'}
          </div>
          <div className="max-h-[476px] divide-y divide-[#DFE5DE] overflow-y-auto">
            {filtered.map((item) => {
              const match = matchesByListingId[item.id];
              return (
                <div key={item.id} className="p-4 hover:bg-[#F7F7F2]/50">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#202822]">{item.title}</p>
                    <UrgencyBadge safeConsumeBy={item.safe_consume_by} />
                  </div>
                  <p className="mt-1 text-xs text-[#647067] tabular-nums">
                    {item.city} · {item.quantity} {item.unit}
                    {match?.approximate_distance_km != null
                      ? ` · ~${match.approximate_distance_km} km`
                      : ''}
                  </p>
                  <div className="mt-3 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setCenter([item.latitude, item.longitude])}
                      className="text-xs font-medium text-[#214E36] hover:underline"
                    >
                      Center on map
                    </button>
                    <Link
                      to={`/collector/food/${item.id}`}
                      className="rounded-md bg-[#214E36] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#183B28]"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-[#647067]">
                No surplus listings match your current filters.
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
