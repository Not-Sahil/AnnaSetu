import { beforeEach, describe, expect, it } from 'vitest';
import { getFeatureFlags, isFeatureEnabled, setLocalFlagOverrides } from '@/config/featureFlags';

describe('Feature Flag Architecture', () => {
  beforeEach(() => {
    setLocalFlagOverrides(null);
  });

  it('enables only verified working v2 flags while keeping unverified/mock modules disabled', () => {
    const flags = getFeatureFlags();
    expect(flags.smartSplitAllocation).toBe(true);
    expect(flags.surplusForecasting).toBe(true);
    expect(flags.routeOptimisation).toBe(true);
    expect(flags.demandIntelligence).toBe(true);
    expect(flags.digitalFoodPassport).toBe(true);
    expect(flags.emergencyRescue).toBe(true);
    expect(flags.aiCopilot).toBe(true);
    expect(isFeatureEnabled('csrPortal')).toBe(false);
    expect(isFeatureEnabled('volunteerNetwork')).toBe(false);
    expect(isFeatureEnabled('wasteRecovery')).toBe(false);
  });

  it('allows individual feature toggling via overrides', () => {
    setLocalFlagOverrides({ smartSplitAllocation: false, csrPortal: true });
    expect(isFeatureEnabled('smartSplitAllocation')).toBe(false);
    expect(isFeatureEnabled('csrPortal')).toBe(true);
  });
});

