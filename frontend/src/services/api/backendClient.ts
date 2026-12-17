import { supabase } from '@/services/supabase/client';
import type { MatchEvaluation } from '@/types/domain';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(
  /\/$/,
  ''
);

export async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.access_token) {
      headers.Authorization = `Bearer ${data.session.access_token}`;
    }
  }
  return headers;
}

export async function checkBackendHealth(): Promise<{
  status: string;
  supabase_connected?: boolean;
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchMatchingRecommendations(): Promise<
  Array<{ listing_id: string; match: MatchEvaluation }> | null
> {
  if (!supabase) return null;
  try {
    const headers = await authHeaders();
    if (!headers.Authorization) return null;
    const res = await fetch(`${API_BASE_URL}/api/matching/recommendations`, {
      headers,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export interface CollectorRecommendation {
  collector_id: string;
  organisation_name: string;
  organisation_type?: string | null;
  city?: string | null;
  daily_food_requirement?: number | null;
  maximum_collection_capacity?: number | null;
  capacity_unit?: string | null;
  refrigeration_available: boolean;
  match: MatchEvaluation;
}

export async function fetchSuitableCollectorsForListing(
  listingId: string
): Promise<CollectorRecommendation[] | null> {
  if (!supabase) return null;
  try {
    const headers = await authHeaders();
    if (!headers.Authorization) return null;
    const res = await fetch(`${API_BASE_URL}/api/matching/listings/${listingId}/collectors`, {
      headers,
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchImpactEstimateFromApi(foodRescuedKg: number): Promise<{
  food_rescued_kg: number;
  estimated_potential_meals: number;
  illustrative_co2e_avoided_kg: number;
  methodology_note: string;
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/analytics/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ food_rescued_kg: foodRescuedKg }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
