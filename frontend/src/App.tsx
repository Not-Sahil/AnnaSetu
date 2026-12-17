import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';

import { AuthProvider } from '@/contexts/AuthContext';
import { NotificationsProvider } from '@/contexts/NotificationsContext';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { LoadingSkeleton } from '@/components/common/StatesAndDialogs';
import { FeatureRoute, ProtectedRoute, RoleGuard } from '@/components/layout/ProtectedRoute';
import { CopilotWidget } from '@/features/copilot/CopilotWidget';

import { LandingPage } from '@/pages/public/LandingPage';
import {
  AboutPage,
  HowItWorksPage,
  NotFoundPage,
  UnauthorizedPage,
} from '@/pages/public/StaticPages';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/auth/PasswordRecoveryPages';

// Lazy-load portal, map, and analytics bundles for crisp initial load
const DonorDashboardPage = lazy(() =>
  import('@/pages/donor/DonorDashboardPage').then((m) => ({ default: m.DonorDashboardPage }))
);
const PostSurplusPage = lazy(() =>
  import('@/pages/donor/PostAndEditListingPages').then((m) => ({ default: m.PostSurplusPage }))
);
const EditListingPage = lazy(() =>
  import('@/pages/donor/PostAndEditListingPages').then((m) => ({ default: m.EditListingPage }))
);
const DonorListingsPage = lazy(() =>
  import('@/pages/donor/DonorListingsPage').then((m) => ({ default: m.DonorListingsPage }))
);
const DonorListingDetailPage = lazy(() =>
  import('@/pages/donor/DonorListingDetailPage').then((m) => ({
    default: m.DonorListingDetailPage,
  }))
);
const DonorRequestsPage = lazy(() =>
  import('@/pages/donor/DonorRequestsPage').then((m) => ({ default: m.DonorRequestsPage }))
);
const DonorHistoryPage = lazy(() =>
  import('@/pages/donor/DonorHistoryAndProfilePages').then((m) => ({
    default: m.DonorHistoryPage,
  }))
);
const DonorProfilePage = lazy(() =>
  import('@/pages/donor/DonorHistoryAndProfilePages').then((m) => ({
    default: m.DonorProfilePage,
  }))
);

const CollectorDashboardPage = lazy(() =>
  import('@/pages/collector/CollectorDashboardPage').then((m) => ({
    default: m.CollectorDashboardPage,
  }))
);
const CollectorExplorePage = lazy(() =>
  import('@/pages/collector/CollectorExplorePage').then((m) => ({
    default: m.CollectorExplorePage,
  }))
);
const CollectorFoodDetailPage = lazy(() =>
  import('@/pages/collector/CollectorFoodDetailPage').then((m) => ({
    default: m.CollectorFoodDetailPage,
  }))
);
const CollectorMapPage = lazy(() =>
  import('@/pages/collector/CollectorMapPage').then((m) => ({ default: m.CollectorMapPage }))
);
const CollectorRequestsPage = lazy(() =>
  import('@/pages/collector/CollectorRequestsPage').then((m) => ({
    default: m.CollectorRequestsPage,
  }))
);
const CollectorHistoryPage = lazy(() =>
  import('@/pages/collector/CollectorHistoryAndProfilePages').then((m) => ({
    default: m.CollectorHistoryPage,
  }))
);
const CollectorProfilePage = lazy(() =>
  import('@/pages/collector/CollectorHistoryAndProfilePages').then((m) => ({
    default: m.CollectorProfilePage,
  }))
);

const ImpactPage = lazy(() =>
  import('@/pages/shared/ImpactPage').then((m) => ({ default: m.ImpactPage }))
);
const LeaderboardPage = lazy(() =>
  import('@/pages/shared/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage }))
);
const NotificationsPage = lazy(() =>
  import('@/pages/shared/NotificationsAndSettingsPages').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const SettingsPage = lazy(() =>
  import('@/pages/shared/NotificationsAndSettingsPages').then((m) => ({ default: m.SettingsPage }))
);
const GuidedDemoPage = lazy(() =>
  import('@/pages/shared/GuidedDemoPage').then((m) => ({ default: m.GuidedDemoPage }))
);

// AnnaSetu v2 Lazy Feature Modules
const DonorAllocationPage = lazy(() =>
  import('@/features/allocation/DonorAllocationPage').then((m) => ({ default: m.DonorAllocationPage }))
);
const DonorRescueCenterPage = lazy(() =>
  import('@/features/rescue/DonorRescueCenterPage').then((m) => ({ default: m.DonorRescueCenterPage }))
);
const DonorForecastPage = lazy(() =>
  import('@/features/forecasting/DonorForecastPage').then((m) => ({ default: m.DonorForecastPage }))
);
const CollectorDemandPage = lazy(() =>
  import('@/features/demand/DemandIntelligencePages').then((m) => ({ default: m.CollectorDemandPage }))
);
const DemandHeatmapPage = lazy(() =>
  import('@/features/demand/DemandIntelligencePages').then((m) => ({ default: m.DemandHeatmapPage }))
);
const CollectorRoutePlannerPage = lazy(() =>
  import('@/features/routing/CollectorRoutePlannerPage').then((m) => ({
    default: m.CollectorRoutePlannerPage,
  }))
);
const FoodPassportPage = lazy(() =>
  import('@/features/passport/FoodPassportPage').then((m) => ({ default: m.FoodPassportPage }))
);
const AdminPortalPage = lazy(() =>
  import('@/features/verification/AdminPages').then((m) => ({ default: m.AdminPortalPage }))
);
const VolunteerPortalPage = lazy(() =>
  import('@/features/volunteers/VolunteerPages').then((m) => ({ default: m.VolunteerPortalPage }))
);
const RecoveryPortalPage = lazy(() =>
  import('@/features/recovery/RecoveryPages').then((m) => ({ default: m.RecoveryPortalPage }))
);
const DonorRecurringPage = lazy(() =>
  import('@/features/recurring/DonorRecurringPage').then((m) => ({ default: m.DonorRecurringPage }))
);
const DonorEventRescuePage = lazy(() =>
  import('@/features/events/DonorEventRescuePage').then((m) => ({
    default: m.DonorEventRescuePage,
  }))
);
const CsrDashboardPage = lazy(() =>
  import('@/features/csr/CsrDashboardPage').then((m) => ({ default: m.CsrDashboardPage }))
);
const GuidedDemoV2Page = lazy(() =>
  import('@/features/demo/GuidedDemoV2Page').then((m) => ({ default: m.GuidedDemoV2Page }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30000,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <NotificationsProvider>
            <BrowserRouter>
            <Toaster richColors position="top-right" />
            <Suspense
              fallback={
                <div className="mx-auto max-w-5xl p-8">
                  <LoadingSkeleton rows={4} />
                </div>
              }
            >
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/unauthorized" element={<UnauthorizedPage />} />

                {/* Shared Routes */}
                <Route path="/impact" element={<ImpactPage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/demo" element={<GuidedDemoPage />} />
                <Route
                  path="/notifications"
                  element={
                    <ProtectedRoute>
                      <NotificationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <ProtectedRoute>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Donor Portal */}
                <Route
                  path="/donor/dashboard"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorDashboardPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/post-surplus"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <PostSurplusPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/listings"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorListingsPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/listings/:id"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorListingDetailPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/listings/:id/edit"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <EditListingPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/requests"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorRequestsPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/history"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorHistoryPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/donor/profile"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="donor">
                        <DonorProfilePage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />

                {/* Collector Portal */}
                <Route
                  path="/collector/dashboard"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorDashboardPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/explore"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorExplorePage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/food/:id"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorFoodDetailPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/map"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorMapPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/requests"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorRequestsPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/history"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorHistoryPage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/collector/profile"
                  element={
                    <ProtectedRoute>
                      <RoleGuard allowedRole="collector">
                        <CollectorProfilePage />
                      </RoleGuard>
                    </ProtectedRoute>
                  }
                />

                {/* AnnaSetu v2 Feature-Gated Routes */}
                <Route path="/donor/allocation/:listingId" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="smartSplitAllocation"><DonorAllocationPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/donor/rescue-center" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="emergencyRescue"><DonorRescueCenterPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/donor/forecast" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="surplusForecasting"><DonorForecastPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/donor/recurring-donations" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="recurringDonations"><DonorRecurringPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/donor/event-rescue" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="eventRescue"><DonorEventRescuePage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/donor/waste-recovery" element={<ProtectedRoute><RoleGuard allowedRole="donor"><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="donor" /></FeatureRoute></RoleGuard></ProtectedRoute>} />

                <Route path="/collector/demand" element={<ProtectedRoute><RoleGuard allowedRole="collector"><FeatureRoute flag="demandIntelligence"><CollectorDemandPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/collector/route-planner" element={<ProtectedRoute><RoleGuard allowedRole="collector"><FeatureRoute flag="routeOptimisation"><CollectorRoutePlannerPage /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/demand-map" element={<FeatureRoute flag="demandIntelligence"><DemandHeatmapPage /></FeatureRoute>} />
                <Route path="/passport/:reference" element={<FeatureRoute flag="digitalFoodPassport"><FoodPassportPage /></FeatureRoute>} />
                <Route path="/csr/dashboard" element={<ProtectedRoute><FeatureRoute flag="csrPortal"><CsrDashboardPage /></FeatureRoute></ProtectedRoute>} />
                <Route path="/demo/v2" element={<GuidedDemoV2Page />} />

                {/* Volunteer Portal */}
                <Route path="/volunteer/dashboard" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="dashboard" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/volunteer/tasks" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="tasks" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/volunteer/active-delivery" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="active-delivery" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/volunteer/history" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="history" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/volunteer/profile" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="profile" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/volunteer/impact" element={<ProtectedRoute><FeatureRoute flag="volunteerNetwork"><VolunteerPortalPage section="impact" /></FeatureRoute></ProtectedRoute>} />

                {/* Recovery Partner Portal */}
                <Route path="/recovery/dashboard" element={<ProtectedRoute><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="partner" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/recovery/explore" element={<ProtectedRoute><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="partner" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/recovery/requests" element={<ProtectedRoute><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="partner" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/recovery/history" element={<ProtectedRoute><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="partner" /></FeatureRoute></ProtectedRoute>} />
                <Route path="/recovery/profile" element={<ProtectedRoute><FeatureRoute flag="wasteRecovery"><RecoveryPortalPage mode="partner" /></FeatureRoute></ProtectedRoute>} />

                {/* Admin Verification Portal */}
                <Route path="/admin/dashboard" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="dashboard" /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/verification" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="verification" /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="users" /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/reports" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="reports" /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/audit-logs" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="audit-logs" /></FeatureRoute></RoleGuard></ProtectedRoute>} />
                <Route path="/admin/analytics" element={<ProtectedRoute><RoleGuard allowedRole="admin"><FeatureRoute flag="adminVerification"><AdminPortalPage section="analytics" /></FeatureRoute></RoleGuard></ProtectedRoute>} />

                <Route path="*" element={<NotFoundPage />} />
              </Routes>
              <CopilotWidget />
            </Suspense>
            </BrowserRouter>
          </NotificationsProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;

