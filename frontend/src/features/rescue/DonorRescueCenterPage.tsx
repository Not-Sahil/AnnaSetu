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
          <section className="rounded-lg border border-[#F5C6C2] bg-[#FDF2F2]/60 p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#B42318]">
              <Flame className="h-4 w-4" /> Active &amp; Historical SOS Rescue Events ({events.length})
            </h2>
            <div className="mt-4 space-y-2.5">
              {events.length === 0 ? (
                <p className="text-xs text-[#647067]">No SOS rescue events activated yet.</p>
              ) : (
                events.map((ev) => (
                  <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#F5C6C2] bg-white p-4 text-xs">
                    <div>
                      <p className="font-semibold text-[#202822]">{ev.listing_title || ev.listing_id}</p>
                      <p className="text-[#647067] tabular-nums">
                        {ev.reason} · Latest feasible pickup: {formatLocalDateTime(ev.latest_feasible_pickup_at)}
                      </p>
                    </div>
                    <span className="rounded-md border border-[#F5C6C2] bg-[#FDF2F2] px-2.5 py-1 text-xs font-medium uppercase tabular-nums text-[#B42318]">
                      {ev.status} · Tier {ev.escalation_level}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-[#DFE5DE] bg-white">
            <div className="border-b border-[#DFE5DE] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#202822]">Eligible Available Listings</h2>
            </div>
            <div className="p-5">
              {listings.length === 0 ? (
                <EmptyState title="No active listings available" description="Available listings appear here for optional SOS escalation." />
              ) : (
                <div className="divide-y divide-[#DFE5DE] rounded-md border border-[#DFE5DE]">
                  {listings.map((item) => {
                    const alreadySos = events.some((e) => e.listing_id === item.id && e.status === 'active');
                    return (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                        <div>
                          <p className="text-sm font-semibold text-[#202822]">{item.title}</p>
                          <div className="mt-1 flex items-center gap-3">
                            <span className="text-xs tabular-nums text-[#647067]">
                              {item.quantity} {item.unit}
                            </span>
                            <ExpiryCountdown safeConsumeBy={item.safe_consume_by} />
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={alreadySos}
                          onClick={() => handleActivateSos(item)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                            alreadySos
                              ? 'border border-[#DFE5DE] bg-[#F7F7F2] text-[#647067] cursor-not-allowed'
                              : 'bg-[#B42318] text-white hover:bg-[#991B1B]'
                          }`}
                        >
                          {alreadySos ? <AlertTriangle className="h-3.5 w-3.5" /> : <Radio className="h-3.5 w-3.5" />}
                          {alreadySos ? 'SOS Active' : 'Activate SOS Rescue'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}

