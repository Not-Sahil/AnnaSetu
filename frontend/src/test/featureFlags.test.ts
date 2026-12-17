import { beforeEach, describe, expect, it } from 'vitest';
import { getFeatureFlags, isFeatureEnabled, setLocalFlagOverrides } from '@/config/featureFlags';

describe('Feature Flag Architecture', () => {
  beforeEach(() => {
    setLocalFlagOverrides(null);
  });

  it('defaults all v2 flags to false for v1 compatibility', () => {
    const flags = getFeatureFlags();
    expect(Object.values(flags).every((v) => v === false)).toBe(true);
    expect(isFeatureEnabled('smartSplitAllocation')).toBe(false);
    expect(isFeatureEnabled('csrPortal')).toBe(false);
  });

  it('allows individual feature toggling via overrides', () => {
    setLocalFlagOverrides({ smartSplitAllocation: true, digitalFoodPassport: true });
    expect(isFeatureEnabled('smartSplitAllocation')).toBe(true);
    expect(isFeatureEnabled('digitalFoodPassport')).toBe(true);
    expect(isFeatureEnabled('emergencyRescue')).toBe(false);
  });
});

