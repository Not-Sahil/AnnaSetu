import { useState } from 'react';
import { Calculator, Leaf, Utensils } from 'lucide-react';
import {
  calculateIllustrativeImpact,
  DEFAULT_CO2E_FACTOR_PER_KG,
  DEFAULT_KG_PER_POTENTIAL_MEAL,
} from '@/utils/impact';

export function ImpactCalculator() {
  const [kg, setKg] = useState<number>(40);
  const estimate = calculateIllustrativeImpact(kg);

  return (
    <div className="rounded-3xl border border-[#22C55E]/30 bg-white p-6 shadow-elevated">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-[#DCFCE7] p-2.5 text-[#166534]">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#1F2937]">
              Interactive Environmental Impact Calculator
            </h2>
            <p className="text-xs text-[#64748B]">
              Simulate potential social and climate impact (separate from verified platform totals).
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[#FAFAF5] border border-slate-200 px-3 py-1 text-xs font-bold text-[#14532D]">
          Illustrative Simulator
        </span>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between text-sm font-bold text-[#1F2937]">
          <label htmlFor="impact-slider">Surplus Food Rescued</label>
          <span className="text-xl font-extrabold text-[#166534]">{kg} kg</span>
        </div>
        <input
          id="impact-slider"
          type="range"
          min={0}
          max={200}
          step={1}
          value={kg}
          onChange={(e) => setKg(Number(e.target.value))}
          className="mt-3 h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-[#DCFCE7] accent-[#166534]"
        />
        <div className="mt-1 flex justify-between text-[11px] text-[#64748B]">
          <span>0 kg</span>
          <span>50 kg</span>
          <span>100 kg</span>
          <span>150 kg</span>
          <span>200 kg</span>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#FAFAF5] p-4 border border-emerald-900/10">
          <p className="text-xs font-semibold text-[#64748B]">Food Rescued</p>
          <p className="mt-1 text-2xl font-extrabold text-[#1F2937]">{estimate.foodRescuedKg} kg</p>
        </div>
        <div className="rounded-2xl bg-[#DCFCE7]/50 p-4 border border-[#22C55E]/30">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
            <Utensils className="h-3.5 w-3.5" /> Est. Potential Meals
          </p>
          <p className="mt-1 text-2xl font-extrabold text-[#14532D]">
            {estimate.estimatedPotentialMeals}
          </p>
        </div>
        <div className="rounded-2xl bg-[#14532D] p-4 text-white">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
            <Leaf className="h-3.5 w-3.5 text-[#22C55E]" /> Illustrative CO₂e Avoided
          </p>
          <p className="mt-1 text-2xl font-extrabold">{estimate.illustrativeCo2eAvoidedKg} kg</p>
        </div>
      </div>

      <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-[#64748B]">
        <strong>Methodology Disclaimer:</strong> Uses illustrative baseline factors of{' '}
        {DEFAULT_KG_PER_POTENTIAL_MEAL} kg per potential meal and {DEFAULT_CO2E_FACTOR_PER_KG} kg
        CO₂e avoided per kg of food rescued. These are educational estimates, not verified lifecycle
        greenhouse gas measurements, and are kept separate from actual platform impact metrics.
      </p>
    </div>
  );
}

