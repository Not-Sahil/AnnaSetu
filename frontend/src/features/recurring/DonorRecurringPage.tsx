import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CalendarClock, Pause, Play, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { loadMockV2State, saveMockV2State } from '@/services/data/mockV2Store';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export function DonorRecurringPage() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState(loadMockV2State().recurringSchedules);
  const [title, setTitle] = useState('');
  const [qty, setQty] = useState(25);
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('weekly');
  const [windowStr, setWindowStr] = useState('20:30 - 22:00');

  useEffect(() => {
    const sync = () => setSchedules(loadMockV2State().recurringSchedules);
    window.addEventListener('annasetu:v2-change', sync);
    return () => window.removeEventListener('annasetu:v2-change', sync);
  }, []);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    const v2 = loadMockV2State();
    v2.recurringSchedules.unshift({
      id: `rec-${Date.now()}`,
      donor_id: user.id,
      title,
      frequency,
      weekdays: frequency === 'daily' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Mon', 'Wed', 'Fri'],
      expected_quantity: qty,
      unit: 'portions',
      category: 'cooked_meals',
      pickup_window: windowStr,
      status: 'active',
      created_at: new Date().toISOString(),
    });
    saveMockV2State(v2);
    setTitle('');
    toast.success('Recurring schedule saved. Occurrences generate drafts requiring donor confirmation.');
  };

  const toggleStatus = (id: string, next: 'active' | 'paused' | 'cancelled') => {
    const v2 = loadMockV2State();
    const s = v2.recurringSchedules.find((x) => x.id === id);
    if (!s) return;
    s.status = next;
    saveMockV2State(v2);
    toast.info(`Schedule ${next}.`);
  };

  return (
    <DashboardLayout
      title="Recurring Surplus Schedules"
      subtitle="Automate recurring draft templates. Drafts always require donor safety confirmation before publishing."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAdd} className="lg:col-span-5 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
            <CalendarClock className="h-4 w-4 text-[#166534]" /> New Recurring Template
          </h2>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Closing-Hour Bakery Boxes" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as 'daily' | 'weekly')} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="weekly">Weekly</option>
              <option value="daily">Daily</option>
            </select>
          </div>
          <input value={windowStr} onChange={(e) => setWindowStr(e.target.value)} placeholder="Pickup Window (e.g. 20:30 - 22:00)" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white">
            Save Recurring Template
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {schedules.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card text-xs">
              <div>
                <p className="text-sm font-bold text-[#1F2937]">{s.title}</p>
                <p className="text-[#64748B]">
                  {s.frequency.toUpperCase()} ({s.weekdays.join(', ')}) • ~{s.expected_quantity} {s.unit} • {s.pickup_window}
                </p>
                <p className="mt-1 font-bold uppercase text-[#166534]">{s.status}</p>
              </div>
              <div className="flex gap-2">
                {s.status === 'active' ? (
                  <button type="button" onClick={() => toggleStatus(s.id, 'paused')} className="rounded-xl border p-2" title="Pause">
                    <Pause className="h-4 w-4" />
                  </button>
                ) : s.status === 'paused' ? (
                  <button type="button" onClick={() => toggleStatus(s.id, 'active')} className="rounded-xl border p-2 text-[#166534]" title="Resume">
                    <Play className="h-4 w-4" />
                  </button>
                ) : null}
                {s.status !== 'cancelled' && (
                  <button type="button" onClick={() => toggleStatus(s.id, 'cancelled')} className="rounded-xl border border-red-200 p-2 text-[#DC2626]" title="Cancel">
                    <Trash2 className="h-4 w-4" />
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

