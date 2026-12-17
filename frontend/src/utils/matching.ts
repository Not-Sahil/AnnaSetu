import type { CollectorPreferences, FoodListing, MatchEvaluation, Profile } from '@/types/domain';
import { calculateUrgency } from './urgency';

const EARTH_RADIUS_KM = 6371.0;

/**
 * Haversine straight-line (great-circle) distance in km.
 * Explicitly NOT road distance.
 */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);

  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function conservativeTransitMinutes(straightLineKm: number): number {
  if (straightLineKm <= 0) return 20;
  return Math.ceil((straightLineKm / 15) * 60) + 20;
}

/**
 * Deterministic client-side proximity & compatibility fallback when FastAPI
 * matching service is unreachable. Clearly labelled as `proximity_fallback`.
 */
export function evaluateMatchFallback(
  listing: FoodListing,
  collectorProfile: Partial<Profile> | null,
  collectorPrefs: Partial<CollectorPreferences> | null,
  maxDistanceKm = 35,
  nowMs: number = Date.now()
): MatchEvaluation {
  const remainingMs = new Date(listing.safe_consume_by).getTime() - nowMs;
  const pickupRemainingMs = new Date(listing.pickup_end).getTime() - nowMs;
  const remainingMinutes = Math.max(0, Math.floor(remainingMs / 60000));
  const urgency = calculateUrgency(listing.safe_consume_by, nowMs);

  const exclusions: string[] = [];

  if (listing.status !== 'available') {
    exclusions.push(`Listing status is ${listing.status}.`);
  }
  if (remainingMs <= 0 || pickupRemainingMs <= 0) {
    exclusions.push('Listing has expired or pickup window has closed.');
  }

  const acceptedCats = collectorPrefs?.accepted_food_categories;
  if (acceptedCats?.length && !acceptedCats.includes(listing.category)) {
    exclusions.push(`Category ${listing.category} is outside collector preferences.`);
  }

  const acceptedDiets = collectorPrefs?.accepted_dietary_types;
  if (acceptedDiets?.length && !acceptedDiets.includes(listing.dietary_type)) {
    exclusions.push(`Dietary type ${listing.dietary_type} is outside collector preferences.`);
  }

  if (listing.refrigeration_required && collectorPrefs && !collectorPrefs.refrigeration_available) {
    exclusions.push('Requires refrigeration not available on collector profile.');
  }

  const capUnit = collectorPrefs?.capacity_unit || 'kg';
  const maxCap = collectorPrefs?.maximum_collection_capacity;
  const comparableNeed =
    capUnit === 'kg' && listing.weight_kg != null
      ? listing.weight_kg
      : capUnit === listing.unit
        ? listing.quantity
        : null;

  if (maxCap != null && comparableNeed != null && comparableNeed > maxCap) {
    exclusions.push(`Donation exceeds collector capacity (${maxCap} ${capUnit}).`);
  }

  let distanceKm: number | null = null;
  if (
    collectorProfile?.latitude != null &&
    collectorProfile?.longitude != null &&
    listing.latitude != null &&
    listing.longitude != null
  ) {
    distanceKm = haversineKm(
      listing.latitude,
      listing.longitude,
      collectorProfile.latitude,
      collectorProfile.longitude
    );
    if (distanceKm > maxDistanceKm) {
      exclusions.push(`Straight-line distance (${distanceKm} km) exceeds ${maxDistanceKm} km.`);
    }
    const minNeeded = conservativeTransitMinutes(distanceKm);
    const effectiveWindow = Math.min(remainingMinutes, Math.max(0, Math.floor(pickupRemainingMs / 60000)));
    if (effectiveWindow < minNeeded) {
      exclusions.push(
        `Remaining window (${effectiveWindow}m) is below conservative travel buffer (${minNeeded}m).`
      );
    }
  }

  if (exclusions.length > 0) {
    return {
      listing_id: listing.id,
      collector_id: collectorProfile?.id ?? null,
      eligible: false,
      exclusion_reasons: exclusions,
      score: 0,
      approximate_distance_km: distanceKm,
      remaining_minutes: remainingMinutes,
      urgency_level: urgency,
      demand_compatibility_score: 0,
      capacity_compatibility_score: 0,
      reasons: [],
      score_type: 'proximity_fallback',
    };
  }

  const reasons: string[] = [];
  const proxRatio = distanceKm != null ? Math.max(0, 1 - distanceKm / maxDistanceKm) : 0.5;
  if (distanceKm != null) {
    reasons.push(`Located approximately ${distanceKm} km away (straight-line)`);
  }

  const effectiveMins = Math.min(remainingMinutes, Math.max(0, Math.floor(pickupRemainingMs / 60000)));
  const timeRatio = effectiveMins <= 60 ? 1.0 : effectiveMins <= 180 ? 0.88 : 0.72;
  reasons.push(
    effectiveMins <= 60
      ? `Urgent window (${effectiveMins} min remaining)`
      : `Compatible pickup window (${effectiveMins} min remaining)`
  );

  const demand = collectorPrefs?.daily_food_requirement ?? 0;
  const demandRatio =
    demand > 0 && comparableNeed != null ? (comparableNeed <= demand ? Math.min(1, comparableNeed / demand) : 0.85) : 0.75;
  const capRatio =
    maxCap && comparableNeed != null ? (comparableNeed / maxCap <= 0.85 ? 1.0 : 0.85) : 0.8;
  if (capRatio >= 0.85) {
    reasons.push('Can accommodate the full donation');
  }
  reasons.push(`Accepts ${listing.dietary_type.replace('_', '-')} ${listing.category.replace('_', ' ')}`);

  const score = Math.round(
    (proxRatio * 0.35 + timeRatio * 0.25 + demandRatio * 0.2 + capRatio * 0.1 + 1.0 * 0.1) * 1000
  ) / 10;

  return {
    listing_id: listing.id,
    collector_id: collectorProfile?.id ?? null,
    eligible: true,
    exclusion_reasons: [],
    score: Math.min(100, Math.max(0, score)),
    approximate_distance_km: distanceKm,
    remaining_minutes: remainingMinutes,
    urgency_level: urgency,
    demand_compatibility_score: Math.round(demandRatio * 1000) / 10,
    capacity_compatibility_score: Math.round(capRatio * 1000) / 10,
    reasons,
    score_type: 'proximity_fallback',
  };
}

