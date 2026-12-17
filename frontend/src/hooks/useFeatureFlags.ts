import { useEffect, useState } from 'react';
import { getFeatureFlags, type FeatureFlagKey, type FeatureFlags } from '@/config/featureFlags';

export function useFeatureFlags(): FeatureFlags {
  const [flags, setFlags] = useState<FeatureFlags>(() => getFeatureFlags());

  useEffect(() => {
    const sync = () => setFlags(getFeatureFlags());
    window.addEventListener('annasetu:flags-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('annasetu:flags-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return flags;
}

export function useFeatureFlag(flag: FeatureFlagKey): boolean {
  return useFeatureFlags()[flag];
}

