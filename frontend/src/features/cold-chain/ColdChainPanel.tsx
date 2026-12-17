import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Thermometer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import { formatLocalDateTime } from '@/utils/urgency';

export function ColdChainPanel({ listingId }: { listingId: string }) {
  const { profile } = useAuth();
  const [logs, setLogs] = useState(() =>
    loadMockV2State().temperatureLogs.filter((t) => t.listing_id === listingId)
  );
  const [stage, setStage] = useState<'donation' | 'pickup' | 'delivery'>('pickup');
  const [tempC, setTempC] = useState<string>('4.5');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    const sync = () =>
      setLogs(loadMockV2State().temperatureLogs.filter((t) => t.listing_id === listingId));
    window.addEventListener('annasetu:v2-change', sync);
    return () => window.removeEventListener('annasetu:v2-change', sync);
  }, [listingId]);

  const handleLogTemp = (e: React.FormEvent) => {
    e.preventDefault();
    const v2 = loadMockV2State();
    v2.temperatureLogs.unshift({
      id: `temp-${Date.now()}`,
      listing_id: listingId,
      stage,
      temperature_c: Number(tempC),
      observer_name: profile?.full_name || 'Observer',
      notes: notes || 'Manual thermometer observation',
      recorded_at: new Date().toISOString(),
    });
    saveMockV2State(v2);
    setNotes('');
    toast.success('Cold-chain temperature observation recorded.');
  };

  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4">
      <div className="flex items-center gap-2">
        <Thermometer className="h-4 w-4 text-[#166534]" />
        <h3 className="text-sm font-bold text-[#1F2937]">Cold-Chain Temperature Log</h3>
      </div>
      <p className="text-[11px] text-[#64748B]">
        Manual temperature observations at handover stages. Temperature readings alone do not certify food safety.
      </p>

      <form onSubmit={handleLogTemp} className="grid gap-2 sm:grid-cols-4">
        <select value={stage} onChange={(e) => setStage(e.target.value as typeof stage)} className="rounded-xl border px-2.5 py-1.5 text-xs">
          <option value="donation">Donation</option>
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>
        <input type="number" step="0.1" value={tempC} onChange={(e) => setTempC(e.target.value)} placeholder="°C" className="rounded-xl border px-2.5 py-1.5 text-xs" />
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Probe note" className="rounded-xl border px-2.5 py-1.5 text-xs" />
        <button type="submit" className="rounded-xl bg-[#166534] px-3 py-1.5 text-xs font-bold text-white">
          Log Reading
        </button>
      </form>

      <div className="space-y-2">
        {logs.map((l) => (
          <div key={l.id} className="flex items-center justify-between rounded-xl bg-[#FAFAF5] px-3 py-2 text-xs">
            <span>
              <strong className="uppercase text-[#14532D]">{l.stage}</strong>: {l.temperature_c}°C ({l.observer_name})
            </span>
            <span className="text-[11px] text-[#64748B]">{formatLocalDateTime(l.recorded_at)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

