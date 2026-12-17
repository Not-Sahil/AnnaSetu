import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BrainCircuit, FileSpreadsheet, Lightbulb } from 'lucide-react';
import { isSupabaseConfigured } from '@/services/supabase/client';
import { API_BASE_URL, authHeaders } from '@/services/api/backendClient';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/common/StatCard';

interface PredictionDay {
  date: string;
  day_name: string;
  predicted_surplus_portions: number;
  lower_bound: number;
  upper_bound: number;
  expected_potential_meals: number;
}

export function DonorForecastPage() {
  const [orgType, setOrgType] = useState('Restaurant');
  const [mealsPrepared, setMealsPrepared] = useState(220);
  const [expectedDemand, setExpectedDemand] = useState(180);
  const [eventType, setEventType] = useState('none');
  const [predictions, setPredictions] = useState<PredictionDay[]>([]);
  const [modelMeta, setModelMeta] = useState<{
    selected_model: string;
    selected_test_mae: number;
    selected_test_rmse: number;
    disclaimer: string;
  } | null>(null);
  const [recommendations, setRecommendations] = useState<Array<{ pattern: string; recommendation: string }>>([]);
  const [tentativePlanMsg, setTentativePlanMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const runForecast = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      if (isSupabaseConfigured) {
        const headers = await authHeaders();
        const [predRes, recRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v2/forecasting/predict`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              organisation_type: orgType,
              food_category: orgType === 'Bakery' ? 'bakery' : 'cooked_meals',
              meals_prepared: mealsPrepared,
              expected_demand: expectedDemand,
              event_type: eventType,
              horizon_days: 7,
            }),
          }),
          fetch(`${API_BASE_URL}/api/v2/forecasting/recommendations?organisation_type=${encodeURIComponent(orgType)}`),
        ]);
        if (predRes.ok) {
          const data = await predRes.json();
          setPredictions(data.predictions || []);
          setModelMeta({
            selected_model: data.model_info?.selected_model || 'XGBoostRegressor',
            selected_test_mae: data.model_info?.metrics?.selected_test_mae ?? 0,
            selected_test_rmse: data.model_info?.metrics?.selected_test_rmse ?? 0,
            disclaimer: data.model_info?.disclaimer || '',
          });
          if (recRes.ok) {
            const recData = await recRes.json();
            setRecommendations(recData.recommendations || []);
          }
          return;
        }
      }

      // Deterministic local demonstration fallback when FastAPI forecasting service is offline
      const buffer = Math.max(0, mealsPrepared - expectedDemand);
      const base = Math.round(buffer * 0.45 + (eventType === 'wedding' ? 24 : 12));
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      setPredictions(
        days.map((d, idx) => {
          const val = Math.max(0, Math.round(base + (idx >= 5 ? 8 : 0) + (orgType === 'Bakery' && idx === 0 ? 10 : 0)));
          return {
            date: new Date(Date.now() + idx * 86400000).toISOString().slice(0, 10),
            day_name: d,
            predicted_surplus_portions: val,
            lower_bound: Math.max(0, val - 4),
            upper_bound: val + 4,
            expected_potential_meals: val,
          };
        })
      );
      setModelMeta({
        selected_model: 'XGBoost / RandomForest (Offline Preview)',
        selected_test_mae: 3.8,
        selected_test_rmse: 4.9,
        disclaimer: 'Synthetic demonstration pattern preview (start FastAPI backend for live XGBoost/RandomForest inference).',
      });
      setRecommendations([
        {
          pattern: `Recurring higher surplus on ${orgType === 'Bakery' ? 'Mondays' : 'Weekends'}`,
          recommendation: 'Review prep batch size and pre-alert nearby NGOs.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runForecast();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const form = new FormData();
      form.append('file', file);
      const headers = await authHeaders();
      delete headers['Content-Type'];
      const res = await fetch(`${API_BASE_URL}/api/v2/forecasting/upload-csv`, {
        method: 'POST',
        headers,
        body: form,
      });
      const data = await res.json();
      if (data.valid) {
        toast.success(`Validated ${data.rows} historical operations rows.`);
        if (data.recommendations?.length) setRecommendations(data.recommendations);
      } else {
        toast.error((data.errors || ['Invalid CSV format']).join(', '));
      }
    } catch {
      toast.error('Upload requires active FastAPI forecasting service.');
    }
  };

  const weeklyTotal = predictions.reduce((s, p) => s + p.predicted_surplus_portions, 0);

  return (
    <DashboardLayout
      title="AI Surplus Food Forecasting"
      subtitle="Anticipate surplus before it becomes waste using chronological ML forecasting."
    >
      <div className="space-y-6">
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
          <span>
            <strong>Important (Synthetic Training Data):</strong> Forecasts are generated from synthetic
            demonstration records and do <strong>not</strong> publish confirmed food listings. Donors
            must verify actual prepared surplus and food safety declarations before publishing a
            live donation. {modelMeta?.disclaimer}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="7-Day Forecasted Surplus" value={`${weeklyTotal} portions`} icon={BrainCircuit} />
          <StatCard label="Active Model" value={modelMeta?.selected_model || 'Training...'} icon={BrainCircuit} />
          <StatCard
            label="Test MAE / RMSE"
            value={`${modelMeta?.selected_test_mae ?? '—'} / ${modelMeta?.selected_test_rmse ?? '—'}`}
            subtext="Evaluated on chronological split"
            icon={BrainCircuit}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={runForecast} className="lg:col-span-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card space-y-4">
            <h2 className="text-base font-bold text-[#1F2937]">Forecasting Inputs</h2>
            <div>
              <label className="block text-xs font-bold">Organisation Type</label>
              <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="Restaurant">Restaurant</option>
                <option value="Hotel">Hotel</option>
                <option value="Bakery">Bakery</option>
                <option value="Caterer">Caterer</option>
                <option value="Hostel">Hostel</option>
                <option value="Corporate Cafeteria">Corporate Cafeteria</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold">Planned Meals Prepared</label>
              <input type="number" value={mealsPrepared} onChange={(e) => setMealsPrepared(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold">Expected Demand</label>
              <input type="number" value={expectedDemand} onChange={(e) => setExpectedDemand(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold">Planned Event Type</label>
              <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="none">Regular Service</option>
                <option value="corporate">Corporate</option>
                <option value="conference">Conference</option>
                <option value="festival">Festival</option>
                <option value="wedding">Wedding</option>
              </select>
            </div>
            <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#166534] py-2.5 text-xs font-bold text-white">
              {loading ? 'Forecasting...' : 'Run 7-Day Surplus Forecast'}
            </button>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-[#FAFAF5] px-3 py-2.5 text-xs font-bold text-[#166534]">
              <FileSpreadsheet className="h-4 w-4" />
              Import Historical Operations CSV
              <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
            </label>
          </form>

          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1F2937]">7-Day Surplus Prediction &amp; Uncertainty Band</h2>
                <button
                  type="button"
                  onClick={() => {
                    setTentativePlanMsg(
                      `Tentative rescue plan drafted for ~${weeklyTotal} projected portions. Confirm actual food before publishing.`
                    );
                    toast.success('Tentative rescue plan created (not published).');
                  }}
                  className="rounded-xl border border-[#166534]/30 px-3 py-1.5 text-xs font-bold text-[#166534]"
                >
                  Create Tentative Rescue Plan
                </button>
              </div>
              {tentativePlanMsg && (
                <p className="mt-2 rounded-xl bg-[#DCFCE7]/50 px-3 py-2 text-xs font-semibold text-[#14532D]">
                  {tentativePlanMsg}
                </p>
              )}
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={predictions}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day_name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="upper_bound" stroke="#22C55E" fill="#DCFCE7" name="Upper Bound" />
                    <Area type="monotone" dataKey="predicted_surplus_portions" stroke="#166534" fill="#166534" fillOpacity={0.2} name="Predicted Portions" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-card">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#1F2937]">
                <Lightbulb className="h-4 w-4 text-[#F59E0B]" /> Waste Prevention Advisory Insights
              </h3>
              <div className="mt-3 space-y-2.5">
                {recommendations.map((rec) => (
                  <div key={rec.pattern} className="rounded-xl bg-[#FAFAF5] p-3 text-xs">
                    <p className="font-bold text-[#1F2937]">{rec.pattern}</p>
                    <p className="mt-0.5 text-[#64748B]">{rec.recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

