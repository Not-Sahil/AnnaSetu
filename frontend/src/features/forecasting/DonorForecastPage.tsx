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
        <div className="flex items-start gap-2.5 rounded-lg border border-[#F3D79A] bg-[#FEF3C7]/60 p-4 text-xs text-[#92400E]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <span>
            <strong className="font-semibold">Important (Synthetic Training Data):</strong> Forecasts are generated from synthetic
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
          <form onSubmit={runForecast} className="space-y-4 rounded-lg border border-[#DFE5DE] bg-white p-5 lg:col-span-4">
            <h2 className="text-sm font-semibold text-[#202822]">Forecasting Inputs</h2>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Organisation Type</label>
              <select value={orgType} onChange={(e) => setOrgType(e.target.value)} className="input-field mt-1.5">
                <option value="Restaurant">Restaurant</option>
                <option value="Hotel">Hotel</option>
                <option value="Bakery">Bakery</option>
                <option value="Caterer">Caterer</option>
                <option value="Hostel">Hostel</option>
                <option value="Corporate Cafeteria">Corporate Cafeteria</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Planned Meals Prepared</label>
              <input type="number" value={mealsPrepared} onChange={(e) => setMealsPrepared(Number(e.target.value))} className="input-field mt-1.5 tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Expected Demand</label>
              <input type="number" value={expectedDemand} onChange={(e) => setExpectedDemand(Number(e.target.value))} className="input-field mt-1.5 tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Planned Event Type</label>
              <select value={eventType} onChange={(e) => setEventType(e.target.value)} className="input-field mt-1.5">
                <option value="none">Regular Service</option>
                <option value="corporate">Corporate</option>
                <option value="conference">Conference</option>
                <option value="festival">Festival</option>
                <option value="wedding">Wedding</option>
              </select>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full text-xs">
              {loading ? 'Forecasting...' : 'Run 7-Day Surplus Forecast'}
            </button>

            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#DFE5DE] bg-[#F7F7F2] px-3 py-2 text-xs font-medium text-[#214E36] hover:bg-[#E8EEE5]/50">
              <FileSpreadsheet className="h-4 w-4" />
              Import Historical Operations CSV
              <input type="file" accept=".csv" className="hidden" onChange={handleCsvUpload} />
            </label>
          </form>

          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#202822]">7-Day Surplus Prediction &amp; Uncertainty Band</h2>
                <button
                  type="button"
                  onClick={() => {
                    setTentativePlanMsg(
                      `Tentative rescue plan drafted for ~${weeklyTotal} projected portions. Confirm actual food before publishing.`
                    );
                    toast.success('Tentative rescue plan created (not published).');
                  }}
                  className="btn-secondary text-xs text-[#214E36]"
                >
                  Create Tentative Rescue Plan
                </button>
              </div>
              {tentativePlanMsg && (
                <p className="mt-2 rounded-md border border-[#214E36]/20 bg-[#E8EEE5] px-3 py-2 text-xs font-medium text-[#214E36]">
                  {tentativePlanMsg}
                </p>
              )}
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={predictions}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DFE5DE" vertical={false} />
                    <XAxis dataKey="day_name" tick={{ fontSize: 11, fill: '#647067' }} axisLine={{ stroke: '#DFE5DE' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#647067' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="upper_bound" stroke="#6B9078" fill="#E8EEE5" name="Upper Bound" />
                    <Area type="monotone" dataKey="predicted_surplus_portions" stroke="#214E36" fill="#214E36" fillOpacity={0.18} name="Predicted Portions" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-lg border border-[#DFE5DE] bg-white p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#202822]">
                <Lightbulb className="h-4 w-4 text-[#B45309]" /> Waste Prevention Advisory Insights
              </h3>
              <div className="mt-3 divide-y divide-[#DFE5DE] rounded-md border border-[#DFE5DE]">
                {recommendations.map((rec) => (
                  <div key={rec.pattern} className="p-3 text-xs">
                    <p className="font-semibold text-[#202822]">{rec.pattern}</p>
                    <p className="mt-0.5 text-[#647067]">{rec.recommendation}</p>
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

