import { useState } from 'react';
import { Calculator } from 'lucide-react';
import {
  calculateIllustrativeImpact,
  DEFAULT_CO2E_FACTOR_PER_KG,
  DEFAULT_KG_PER_POTENTIAL_MEAL,
} from '@/utils/impact';

export function ImpactCalculator() {
  const [kg, setKg] = useState<number>(40);
  const estimate = calculateIllustrativeImpact(kg);

  return (
    <div className="rounded-lg border border-[#DFE5DE] bg-white p-6 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#DFE5DE] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="rounded-md bg-[#E8EEE5] p-2 text-[#214E36]">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#202822]">
              Interactive Environmental Impact Calculator
            </h2>
            <p className="text-xs text-[#647067]">
              Simulate potential social and climate impact separately from verified platform totals.
            </p>
          </div>
        </div>
        <span className="rounded-md border border-[#DFE5DE] bg-[#F7F7F2] px-2.5 py-1 text-[11px] font-medium text-[#647067]">
          Illustrative simulator
        </span>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-sm font-medium text-[#202822]">
          <label htmlFor="impact-slider">Surplus food rescued</label>
          <span className="text-lg font-semibold text-[#214E36] tabular-nums">{kg} kg</span>
        </div>
        <input
          id="impact-slider"
          type="range"
          min={0}
          max={200}
          step={1}
          value={kg}
          onChange={(e) => setKg(Number(e.target.value))}
          className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-md bg-[#E8EEE5] accent-[#214E36]"
        />
        <div className="mt-1.5 flex justify-between text-[11px] text-[#647067] tabular-nums">
          <span>0 kg</span>
          <span>50 kg</span>
          <span>100 kg</span>
          <span>150 kg</span>
          <span>200 kg</span>
        </div>
      </div>

      <div className="mt-5 grid divide-y divide-[#DFE5DE] rounded-lg border border-[#DFE5DE] bg-[#F7F7F2]/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs font-medium text-[#647067]">Food rescued</p>
          <p className="mt-1 text-2xl font-semibold text-[#202822] tabular-nums">
            {estimate.foodRescuedKg} kg
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-[#647067]">Est. potential meals</p>
          <p className="mt-1 text-2xl font-semibold text-[#214E36] tabular-nums">
            {estimate.estimatedPotentialMeals}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-[#647067]">Illustrative CO₂e avoided</p>
          <p className="mt-1 text-2xl font-semibold text-[#214E36] tabular-nums">
            {estimate.illustrativeCo2eAvoidedKg} kg
          </p>
        </div>
      </div>

      <p className="mt-4 text-[11px] text-[#647067]">
        <strong>Methodology Disclaimer:</strong> Uses illustrative baseline factors of{' '}
        {DEFAULT_KG_PER_POTENTIAL_MEAL} kg per potential meal and {DEFAULT_CO2E_FACTOR_PER_KG} kg
        CO₂e avoided per kg rescued. These are planning estimates, not verified lifecycle audits.
      </p>
    </div>
  );
}
