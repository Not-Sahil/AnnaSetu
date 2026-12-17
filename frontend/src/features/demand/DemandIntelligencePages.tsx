import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import { Flame, PlusCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { v2DataService } from '@/services/data/v2DataService';
import type { DietaryType, FoodCategory, QuantityUnit } from '@/types/domain';
import type { DemandRecord } from '@/types/v2';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { StatCard } from '@/components/common/StatCard';
import { CATEGORY_LABELS } from '@/utils/urgency';

export function CollectorDemandPage() {
  const { user, profile } = useAuth();
  const [records, setRecords] = useState<DemandRecord[]>([]);
  const [category, setCategory] = useState<FoodCategory>('cooked_meals');
  const [dietary, setDietary] = useState<DietaryType>('vegetarian');
  const [qty, setQty] = useState<number>(80);
  const [unit, setUnit] = useState<QuantityUnit>('portions');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    const all = await v2DataService.getDemandRecords();
    setRecords(all.filter((r) => !user || r.collector_id === user.id));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await v2DataService.createDemandRecord({
        collector_id: user.id,
        collector_name: profile?.organisation_name,
        demand_date: new Date().toISOString().slice(0, 10),
        food_category: category,
        dietary_type: dietary,
        required_quantity: qty,
        unit,
        city: profile?.city || 'Mumbai',
        latitude: profile?.latitude ?? 19.0195,
        longitude: profile?.longitude ?? 72.8432,
        notes,
      });
      toast.success('Daily demand registered.');
      setNotes('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to register demand');
    }
  };

  return (
    <DashboardLayout
      title="Organisation Demand Registration"
      subtitle="Register daily food demand so donors and split allocations prioritise unmet needs."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-card space-y-4"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-[#1F2937]">
            <PlusCircle className="h-4 w-4 text-[#166534]" /> Register Daily Demand
          </h2>
          <div>
            <label className="block text-xs font-bold">Food Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as FoodCategory)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold">Required Quantity</label>
              <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold">Unit</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="portions">Portions</option>
                <option value="kg">Kilograms</option>
                <option value="boxes">Boxes</option>
                <option value="packets">Packets</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold">Dietary Type</label>
            <select value={dietary} onChange={(e) => setDietary(e.target.value as DietaryType)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
              <option value="vegetarian">Vegetarian</option>
              <option value="vegan">Vegan</option>
              <option value="non_vegetarian">Non-vegetarian</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold">Notes</label>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Evening shelter meal distribution" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white">
            Save Demand Record
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-base font-bold text-[#1F2937]">Registered Demand Records ({records.length})</h2>
          {records.map((r) => {
            const unmet = Math.max(0, r.required_quantity - (r.fulfilled_quantity || 0));
            return (
              <div key={r.id} className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-card flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#1F2937]">
                    {CATEGORY_LABELS[r.food_category]} ({r.dietary_type})
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Required: {r.required_quantity} {r.unit} • Fulfilled: {r.fulfilled_quantity || 0} • Unmet: <strong>{unmet}</strong>
                  </p>
                </div>
                <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold capitalize text-[#14532D]">
                  {r.status.replace('_', ' ')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function DemandHeatmapPage() {
  const { profile } = useAuth();
  const [records, setRecords] = useState<DemandRecord[]>([]);

  useEffect(() => {
    v2DataService.getDemandRecords().then(setRecords);
  }, []);

  const totalReq = records.reduce((s, r) => s + r.required_quantity, 0);
  const totalFulfilled = records.reduce((s, r) => s + (r.fulfilled_quantity || 0), 0);
  const totalUnmet = Math.max(0, totalReq - totalFulfilled);

  const catChart = (Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((cat) => {
    const items = records.filter((r) => r.food_category === cat);
    const req = items.reduce((s, r) => s + r.required_quantity, 0);
    const ful = items.reduce((s, r) => s + (r.fulfilled_quantity || 0), 0);
    return { name: CATEGORY_LABELS[cat], required: req, unmet: Math.max(0, req - ful) };
  }).filter((d) => d.required > 0);

  const inner = (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Registered Org Demand" value={totalReq} subtext="Across reporting organisations" icon={Flame} />
        <StatCard label="Fulfilled Demand" value={totalFulfilled} icon={Flame} />
        <StatCard label="Unmet Registered Demand" value={totalUnmet} subtext="Needs active donations" icon={Flame} accent="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
          <h2 className="text-base font-bold text-[#1F2937]">Aggregated Organisation Demand Map</h2>
          <p className="mb-3 text-xs text-[#64748B]">
            Displays aggregated registered organisation demand intensity (not a scientific hunger index).
          </p>
          <div className="h-80 overflow-hidden rounded-2xl border">
            <MapContainer center={[19.04, 72.90]} zoom={11} style={{ height: '100%', width: '100%' }}>
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {records.filter((r) => r.latitude && r.longitude).map((r) => {
                const unmet = Math.max(0, r.required_quantity - (r.fulfilled_quantity || 0));
                return (
                  <CircleMarker
                    key={r.id}
                    center={[r.latitude as number, r.longitude as number]}
                    radius={Math.min(32, Math.max(12, unmet / 4))}
                    pathOptions={{ color: '#DC2626', fillColor: '#F59E0B', fillOpacity: 0.45, weight: 2 }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <p className="font-bold">{r.city} Zone</p>
                        <p>Category: {CATEGORY_LABELS[r.food_category]}</p>
                        <p>Unmet Demand: {unmet} {r.unit}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
          <h2 className="text-base font-bold text-[#1F2937]">Category Demand vs Unmet</h2>
          <div className="mt-4 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="required" name="Required" fill="#166534" radius={[4, 4, 0, 0]} />
                <Bar dataKey="unmet" name="Unmet" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );

  if (profile) {
    return (
      <DashboardLayout title="Demand Intelligence & Heatmap" subtitle="Equitable food rescue demand tracking across regions.">
        {inner}
      </DashboardLayout>
    );
  }
  return (
    <div className="min-h-screen bg-[#FAFAF5]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10">{inner}</main>
      <Footer />
    </div>
  );
}

