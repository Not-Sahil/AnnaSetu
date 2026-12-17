import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { dataService } from '@/services/data/dataService';
import { fetchMatchingRecommendations } from '@/services/api/backendClient';
import { evaluateMatchFallback } from '@/utils/matching';
import type { FoodListing, MatchEvaluation } from '@/types/domain';

export function useMatchingListings() {
  const { profile, collectorPrefs } = useAuth();
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [matchesByListingId, setMatchesByListingId] = useState<Record<string, MatchEvaluation>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [available, apiMatches] = await Promise.all([
        dataService.getAvailableListings(),
        fetchMatchingRecommendations(),
      ]);

      const map: Record<string, MatchEvaluation> = {};
      if (apiMatches && apiMatches.length > 0) {
        for (const item of apiMatches) {
          map[item.listing_id] = item.match;
        }
      }

      // Fill any missing scores with deterministic proximity fallback
      for (const l of available) {
        if (!map[l.id]) {
          map[l.id] = evaluateMatchFallback(l, profile, collectorPrefs);
        }
      }

      setListings(available);
      setMatchesByListingId(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load available food listings');
    } finally {
      setLoading(false);
    }
  }, [profile, collectorPrefs]);

  useEffect(() => {
    load();
    const onMock = () => load();
    window.addEventListener('annasetu:mock-change', onMock);
    return () => window.removeEventListener('annasetu:mock-change', onMock);
  }, [load]);

  return { listings, matchesByListingId, loading, error, refetch: load };
}

