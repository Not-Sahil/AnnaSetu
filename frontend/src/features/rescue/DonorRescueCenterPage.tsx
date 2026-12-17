import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Flame, Radio } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { v2DataService } from '@/services/data/v2DataService';
import type { FoodListing } from '@/types/domain';
import type { RescueEvent } from '@/types/v2';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { EmptyState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { ExpiryCountdown } from '@/components/common/ExpiryCountdown';
import { formatLocalDateTime } from '@/utils/urgency';

export function DonorRescueCenterPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [events, setEvents] = useState<RescueEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [l, ev] = await Promise.all([
        dataService.getDonorListings(user.id),
        v2DataService.getRescueEvents(),
      ]);
      setListings(l.filter((item) => item.status === 'available'));
      setEvents(ev.filter((e) => e.donor_id === user.id));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleActivateSos = async (listing: FoodListing) => {
    if (!user) return;
    try {
      await v2DataService.activateSosRescue(listing, user.id, 'Donor triggered urgent SOS broadcast');
      toast.success(`SOS Rescue activated for "${listing.title}"!`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to activate SOS rescue');
    }
  };

  return (
    <DashboardLayout
      title="Emergency SOS Rescue Center"
      subtitle="Escalate time-critical listings to nearby compatible collectors without extending safety deadlines."
    >
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="space-y-6">
          <section className="rounded-2xl border border-red-200 bg-red-50/40 p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#DC2626]">
              <Flame className="h-5 w-5" /> Active &amp; Historical SOS Rescue Events ({events.length})
            </h2>
            <div className="mt-4 space-y-3">
              {events.length === 0 ? (
                <p className="text-xs text-[#64748B]">No SOS rescue events activated yet.</p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-red-200 bg-white p-4 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#1F2937]">{ev.listing_title || ev.listing_id}</p>
                      <p className="text-[#64748B]">
                        {ev.reason} • Latest feasible pickup: {formatLocalDateTime(ev.latest_feasible_pickup_at)}
                      </p>
                    </div>
                    <span className="rounded-full bg-red-100 px-3 py-1 font-bold uppercase text-[#DC2626]">
                      {ev.status} • Tier {ev.escalation_level}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
            <h2 className="text-base font-bold text-[#1F2937]">Eligible Available Listings</h2>
            <div className="mt-4 space-y-3">
              {listings.length === 0 ? (
                <EmptyState title="No active listings available" description="Available listings appear here for optional SOS escalation." />
              ) : (
                listings.map((item) => {
                  const alreadySos = events.some((e) => e.listing_id === item.id && e.status === 'active');
                  return (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
                      <div>
                        <p className="text-sm font-bold text-[#1F2937]">{item.title}</p>
                        <div className="mt-1 flex items-center gap-3">
                          <span className="text-xs text-[#64748B]">{item.quantity} {item.unit}</span>
                          <ExpiryCountdown safeConsumeBy={item.safe_consume_by} />
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={alreadySos}
                        onClick={() => handleActivateSos(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:bg-slate-300"
                      >
                        {alreadySos ? <AlertTriangle className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
                        {alreadySos ? 'SOS Active' : 'Activate SOS Rescue'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

