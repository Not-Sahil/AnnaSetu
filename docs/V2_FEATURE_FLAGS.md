# AnnaSetu v2 Feature Flags

Centralised flags control both UI navigation/route guards (`frontend/src/config/featureFlags.ts`) and FastAPI `/api/v2/*` endpoints (`backend/app/utils/feature_flags.py` via `require_feature()`).

| Flag | Env Override (Frontend) | Env Override (Backend) |
|---|---|---|
| `smartSplitAllocation` | `VITE_FLAG_SMART_SPLIT_ALLOCATION` | `FLAG_SMART_SPLIT_ALLOCATION` |
| `emergencyRescue` | `VITE_FLAG_EMERGENCY_RESCUE` | `FLAG_EMERGENCY_RESCUE` |
| `surplusForecasting` | `VITE_FLAG_SURPLUS_FORECASTING` | `FLAG_SURPLUS_FORECASTING` |
| `demandIntelligence` | `VITE_FLAG_DEMAND_INTELLIGENCE` | `FLAG_DEMAND_INTELLIGENCE` |
| `routeOptimisation` | `VITE_FLAG_ROUTE_OPTIMISATION` | `FLAG_ROUTE_OPTIMISATION` |
| `digitalFoodPassport` | `VITE_FLAG_DIGITAL_FOOD_PASSPORT` | `FLAG_DIGITAL_FOOD_PASSPORT` |
| `volunteerNetwork` | `VITE_FLAG_VOLUNTEER_NETWORK` | `FLAG_VOLUNTEER_NETWORK` |
| `wasteRecovery` | `VITE_FLAG_WASTE_RECOVERY` | `FLAG_WASTE_RECOVERY` |
| `recurringDonations` | `VITE_FLAG_RECURRING_DONATIONS` | `FLAG_RECURRING_DONATIONS` |
| `eventRescue` | `VITE_FLAG_EVENT_RESCUE` | `FLAG_EVENT_RESCUE` |
| `aiCopilot` | `VITE_FLAG_AI_COPILOT` | `FLAG_AI_COPILOT` |
| `advancedAnalytics` | `VITE_FLAG_ADVANCED_ANALYTICS` | `FLAG_ADVANCED_ANALYTICS` |
| `adminVerification` | `VITE_FLAG_ADMIN_VERIFICATION` | `FLAG_ADMIN_VERIFICATION` |
| `pushNotifications` | `VITE_FLAG_PUSH_NOTIFICATIONS` | `FLAG_PUSH_NOTIFICATIONS` |
| `multilingualSupport` | `VITE_FLAG_MULTILINGUAL_SUPPORT` | `FLAG_MULTILINGUAL_SUPPORT` |
| `pwaSupport` | `VITE_FLAG_PWA_SUPPORT` | `FLAG_PWA_SUPPORT` |
| `foodImageRecognition` | `VITE_FLAG_FOOD_IMAGE_RECOGNITION` | `FLAG_FOOD_IMAGE_RECOGNITION` |
| `coldChainMonitoring` | `VITE_FLAG_COLD_CHAIN_MONITORING` | `FLAG_COLD_CHAIN_MONITORING` |
| `csrPortal` | `VITE_FLAG_CSR_PORTAL` | `FLAG_CSR_PORTAL` |

**Master Kill Switch:** Set `VITE_DISABLE_ALL_V2_FLAGS=true` (frontend) and `DISABLE_ALL_V2_FLAGS=true` (backend) to restore pure v1 behaviour instantly. Users can also preview flags locally in `/settings`.

