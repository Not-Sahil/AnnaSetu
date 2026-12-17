import type { CollectionRecord, FoodListing, ImpactSummary } from '@/types/domain';

export const DEFAULT_KG_PER_POTENTIAL_MEAL = 0.4;
export const DEFAULT_CO2E_FACTOR_PER_KG = 2.5;

export interface ImpactEstimateResult {
  foodRescuedKg: number;
  estimatedPotentialMeals: number;
  illustrativeCo2eAvoidedKg: number;
}

export function calculateIllustrativeImpact(
  foodRescuedKg: number,
  kgPerPotentialMeal = DEFAULT_KG_PER_POTENTIAL_MEAL,
  co2eFactorPerKg = DEFAULT_CO2E_FACTOR_PER_KG
): ImpactEstimateResult {
  const safeKg = Math.max(0, Number.isFinite(foodRescuedKg) ? foodRescuedKg : 0);
  return {
    foodRescuedKg: Math.round(safeKg * 100) / 100,
    estimatedPotentialMeals: Math.round((safeKg / kgPerPotentialMeal) * 10) / 10,
    illustrativeCo2eAvoidedKg: Math.round(safeKg * co2eFactorPerKg * 100) / 100,
  };
}

/**
 * Computes verified impact strictly from completed collection records.
 * - Pending, available, reserved, or cancelled records are excluded.
 * - Deduplicated by collection ID to prevent double-counting.
 * - Unknown weight (null) is never silently converted from portions/boxes/packets into kg.
 * - Actual meals served and estimated potential meals remain distinct fields.
 */
export function aggregateVerifiedImpact(
  collections: CollectionRecord[],
  listings: FoodListing[],
  days = 0
): ImpactSummary {
  const cutoffMs = days > 0 ? Date.now() - days * 24 * 60 * 60 * 1000 : -Infinity;
  const seenIds = new Set<string>();
  const donors = new Set<string>();
  const collectors = new Set<string>();

  let totalKg = 0;
  let actualMeals = 0;
  let completedCount = 0;

  for (const col of collections) {
    if (col.status !== 'completed') continue;
    if (seenIds.has(col.id)) continue;

    const ts = new Date(col.redistribution_confirmed_at || col.created_at).getTime();
    if (ts < cutoffMs) continue;

    seenIds.add(col.id);
    completedCount += 1;
    donors.add(col.donor_id);
    collectors.add(col.collector_id);

    const verifiedKg = col.actual_redistributed_weight_kg ?? col.actual_collected_weight_kg;
    if (verifiedKg != null && Number.isFinite(verifiedKg)) {
      totalKg += Math.max(0, verifiedKg);
    }

    if (col.actual_meals_served != null && Number.isFinite(col.actual_meals_served)) {
      actualMeals += Math.max(0, Math.round(col.actual_meals_served));
    }
  }

  let expiredCount = 0;
  let terminalCount = 0;
  for (const listing of listings) {
    const ts = new Date(listing.created_at).getTime();
    if (ts < cutoffMs) continue;
    if (listing.status === 'expired') expiredCount += 1;
    if (listing.status === 'completed' || listing.status === 'expired' || listing.status === 'cancelled') {
      terminalCount += 1;
    }
  }

  const estimate = calculateIllustrativeImpact(totalKg);
  const completionRate =
    terminalCount > 0 ? Math.round((completedCount / terminalCount) * 1000) / 10 : 0;

  return {
    total_food_rescued_kg: estimate.foodRescuedKg,
    actual_meals_redistributed: actualMeals,
    estimated_potential_meals: estimate.estimatedPotentialMeals,
    illustrative_co2e_avoided_kg: estimate.illustrativeCo2eAvoidedKg,
    completed_donations_count: completedCount,
    active_donors: donors.size,
    active_collectors: collectors.size,
    expired_listings_count: expiredCount,
    completion_rate_percent: completionRate,
  };
}

