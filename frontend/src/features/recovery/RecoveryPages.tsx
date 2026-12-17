import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Recycle, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';

export function RecoveryPortalPage({ mode = 'partner' }: { mode?: 'donor' | 'partner' }) {
  const { user, profile } = useAuth();
  const [items, setItems] = useState(loadMockV2State().recoveryListings);
  const [title, setTitle] = useState('');
  const [wasteType, setWasteType] = useState('Uncooked kitchen trimmings');
  const [qtyKg, setQtyKg] = useState(25);
  const [method, setMethod] = useState<'composting' | 'biogas'>('composting');

  useEffect(() => {
    const sync = () => setItems(loadMockV2State().recoveryListings);
    window.addEventListener('annasetu:v2-change', sync);
    return () => window.removeEventListener('annasetu:v2-change', sync);
  }, []);

  const handleCreateRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    const v2 = loadMockV2State();
    v2.recoveryListings.unshift({
      id: `recov-${Date.now()}`,
      donor_id: user.id,
      title,
      waste_type: wasteType,
      quantity_kg: qtyKg,
      assessment_notes: 'Assessed unsuitable for human consumption; sorted for organic recovery.',
      recovery_method: method,
      status: 'available',
      created_at: new Date().toISOString(),
    });
    saveMockV2State(v2);
    setTitle('');
    toast.success('Organic waste recovery listing created (isolated from human marketplace).');
  };

  const handleAction = (id: string, nextStatus: 'requested' | 'approved' | 'recovered') => {
    const v2 = loadMockV2State();
    const row = v2.recoveryListings.find((r) => r.id === id);
    if (!row) return;
    row.status = nextStatus;
    if (nextStatus === 'requested' && profile) row.partner_name = profile.organisation_name;
    saveMockV2State(v2);
    toast.success(`Recovery status updated to ${nextStatus}.`);
  };

  const recoveredKg = items.filter((i) => i.status === 'recovered').reduce((s, i) => s + i.quantity_kg, 0);

  return (
    <DashboardLayout
      title={mode === 'donor' ? 'Zero-Waste Organic Recovery' : 'Circular Recovery Partner Portal'}
      subtitle="Divert non-edible organic surplus to composting & biogas facilities. Strictly separated from human food."
    >
      <div className="space-y-6">
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <span>
            <strong>Strict Separation Policy:</strong> Food routed to organic recovery cannot return to
            the human redistribution marketplace, and recovery tonnage is tracked separately from human
            meal rescue metrics.
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Organic Recovery Batches" value={items.length} icon={Recycle} />
          <StatCard label="Recovered Mass (kg)" value={`${recoveredKg} kg`} icon={Recycle} />
          <StatCard label="Composting / Biogas Ready" value={items.filter((i) => i.status === 'available').length} icon={Recycle} accent="amber" />
        </div>

        {mode === 'donor' && (
          <form onSubmit={handleCreateRecovery} className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card grid gap-4 sm:grid-cols-4">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Organic batch title (e.g. Fruit pulp & peels)"
              className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={qtyKg}
              onChange={(e) => setQtyKg(Number(e.target.value))}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <select value={method} onChange={(e) => setMethod(e.target.value as 'composting' | 'biogas')} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="composting">Composting</option>
              <option value="biogas">Biogas Plant</option>
            </select>
            <input
              value={wasteType}
              onChange={(e) => setWasteType(e.target.value)}
              className="sm:col-span-3 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-xl bg-[#166534] py-2 text-xs font-bold text-white">
              Post Recovery Batch
            </button>
          </form>
        )}

        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card text-xs">
              <div>
                <p className="text-sm font-bold text-[#1F2937]">{item.title} ({item.quantity_kg} kg)</p>
                <p className="text-[#64748B]">
                  {item.waste_type} • Pathway: <strong className="uppercase">{item.recovery_method}</strong> • Status:{' '}
                  <strong className="uppercase text-[#166534]">{item.status}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                {item.status === 'available' && (
                  <button type="button" onClick={() => handleAction(item.id, 'requested')} className="rounded-xl bg-[#166534] px-3.5 py-2 font-bold text-white">
                    Request Recovery Pickup
                  </button>
                )}
                {item.status === 'requested' && (
                  <button type="button" onClick={() => handleAction(item.id, 'approved')} className="rounded-xl bg-[#166534] px-3.5 py-2 font-bold text-white">
                    Approve Recovery
                  </button>
                )}
                {item.status === 'approved' && (
                  <button type="button" onClick={() => handleAction(item.id, 'recovered')} className="rounded-xl bg-[#22C55E] px-3.5 py-2 font-bold text-[#14532D]">
                    Confirm Composting / Biogas Recovery
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

