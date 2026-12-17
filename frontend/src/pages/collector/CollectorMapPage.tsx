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
      subtitle="Colour-coded urgency pins across Mumbai & Navi Mumbai. Approximate straight-line distances shown."
      actions={
        <button
          type="button"
          onClick={handleLocateMe}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/25 bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#14532D]"
        >
          <LocateFixed className="h-4 w-4" />
          Recenter on Me
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter location or food..."
              className="rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm"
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
            value={maxKm}
            onChange={(e) => setMaxKm(Number(e.target.value))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value={5}>Within 5 km</option>
            <option value={15}>Within 15 km</option>
            <option value={35}>Within 35 km</option>
            <option value={50}>Within 50 km</option>
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#22C55E]" /> Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#F59E0B]" /> Priority
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#DC2626]" /> Urgent
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <FoodRescueMap listings={filtered} userCenter={center} heightClass="h-[520px]" />
        </div>
        <div className="lg:col-span-4 space-y-3 max-h-[520px] overflow-y-auto pr-1">
          {filtered.map((item) => {
            const match = matchesByListingId[item.id];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-[#1F2937]">{item.title}</p>
                  <UrgencyBadge safeConsumeBy={item.safe_consume_by} />
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {item.city} • {item.quantity} {item.unit}
                  {match?.approximate_distance_km != null ? ` • ~${match.approximate_distance_km} km` : ''}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setCenter([item.latitude, item.longitude])}
                    className="text-xs font-semibold text-[#166534] hover:underline"
                  >
                    Center on map
                  </button>
                  <Link
                    to={`/collector/food/${item.id}`}
                    className="rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}

