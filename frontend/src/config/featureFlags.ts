export type FeatureFlagKey =
  | 'smartSplitAllocation'
  | 'emergencyRescue'
  | 'surplusForecasting'
  | 'demandIntelligence'
  | 'routeOptimisation'
  | 'digitalFoodPassport'
  | 'volunteerNetwork'
  | 'wasteRecovery'
  | 'recurringDonations'
  | 'eventRescue'
  | 'aiCopilot'
  | 'advancedAnalytics'
  | 'adminVerification'
  | 'pushNotifications'
  | 'multilingualSupport'
  | 'pwaSupport'
  | 'foodImageRecognition'
  | 'coldChainMonitoring'
  | 'csrPortal';

export type FeatureFlags = Record<FeatureFlagKey, boolean>;

/**
 * Verified active AnnaSetu v2 feature flags for controlled hackathon demonstration.
 * Mock-only, incomplete, or pending-migration modules remain disabled (`false`).
 */
const DEFAULT_FLAGS: FeatureFlags = {
  smartSplitAllocation: true,
  emergencyRescue: true,
  surplusForecasting: true,
  demandIntelligence: true,
  routeOptimisation: true,
  digitalFoodPassport: true,
  volunteerNetwork: false,
  wasteRecovery: false,
  recurringDonations: false,
  eventRescue: false,
  aiCopilot: true,
  advancedAnalytics: false,
  adminVerification: false,
  pushNotifications: false,
  multilingualSupport: false,
  pwaSupport: false,
  foodImageRecognition: false,
  coldChainMonitoring: false,
  csrPortal: false,
};

const ENV_MAP: Record<FeatureFlagKey, string> = {
  smartSplitAllocation: 'VITE_FLAG_SMART_SPLIT_ALLOCATION',
  emergencyRescue: 'VITE_FLAG_EMERGENCY_RESCUE',
  surplusForecasting: 'VITE_FLAG_SURPLUS_FORECASTING',
  demandIntelligence: 'VITE_FLAG_DEMAND_INTELLIGENCE',
  routeOptimisation: 'VITE_FLAG_ROUTE_OPTIMISATION',
  digitalFoodPassport: 'VITE_FLAG_DIGITAL_FOOD_PASSPORT',
  volunteerNetwork: 'VITE_FLAG_VOLUNTEER_NETWORK',
  wasteRecovery: 'VITE_FLAG_WASTE_RECOVERY',
  recurringDonations: 'VITE_FLAG_RECURRING_DONATIONS',
  eventRescue: 'VITE_FLAG_EVENT_RESCUE',
  aiCopilot: 'VITE_FLAG_AI_COPILOT',
  advancedAnalytics: 'VITE_FLAG_ADVANCED_ANALYTICS',
  adminVerification: 'VITE_FLAG_ADMIN_VERIFICATION',
  pushNotifications: 'VITE_FLAG_PUSH_NOTIFICATIONS',
  multilingualSupport: 'VITE_FLAG_MULTILINGUAL_SUPPORT',
  pwaSupport: 'VITE_FLAG_PWA_SUPPORT',
  foodImageRecognition: 'VITE_FLAG_FOOD_IMAGE_RECOGNITION',
  coldChainMonitoring: 'VITE_FLAG_COLD_CHAIN_MONITORING',
  csrPortal: 'VITE_FLAG_CSR_PORTAL',
};

const OVERRIDE_STORAGE_KEY = 'annasetu_v2_flag_overrides';

function parseBoolEnv(val: unknown): boolean | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const s = String(val).trim().toLowerCase();
  if (s === 'true' || s === '1') return true;
  if (s === 'false' || s === '0') return false;
  return undefined;
}

export function getFeatureFlags(): FeatureFlags {
  const masterDisable = parseBoolEnv(import.meta.env.VITE_DISABLE_ALL_V2_FLAGS) === true;
  if (masterDisable) {
    return Object.keys(DEFAULT_FLAGS).reduce((acc, k) => {
      acc[k as FeatureFlagKey] = false;
      return acc;
    }, {} as FeatureFlags);
  }

  let localOverrides: Partial<FeatureFlags> = {};
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(OVERRIDE_STORAGE_KEY) : null;
    if (raw) localOverrides = JSON.parse(raw) as Partial<FeatureFlags>;
  } catch {
    localOverrides = {};
  }

  const resolved = { ...DEFAULT_FLAGS };
  const envObj = import.meta.env as Record<string, unknown>;

  for (const key of Object.keys(DEFAULT_FLAGS) as FeatureFlagKey[]) {
    const envVal = parseBoolEnv(envObj[ENV_MAP[key]]);
    if (envVal !== undefined) {
      resolved[key] = envVal;
    }
    if (typeof localOverrides[key] === 'boolean') {
      resolved[key] = localOverrides[key] as boolean;
    }
  }

  return resolved;
}

export function isFeatureEnabled(flag: FeatureFlagKey): boolean {
  return getFeatureFlags()[flag];
}

export function setLocalFlagOverrides(overrides: Partial<FeatureFlags> | null): void {
  if (typeof window === 'undefined') return;
  if (!overrides) {
    window.localStorage.removeItem(OVERRIDE_STORAGE_KEY);
  } else {
    window.localStorage.setItem(OVERRIDE_STORAGE_KEY, JSON.stringify(overrides));
  }
  window.dispatchEvent(new CustomEvent('annasetu:flags-change'));
}

