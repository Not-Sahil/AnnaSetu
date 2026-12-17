import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BrainCircuit,
  CalendarClock,
  CalendarHeart,
  Compass,
  Flame,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  PlayCircle,
  Recycle,
  Route,
  Settings,
  ShieldCheck,
  Sparkles,
  Truck,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';
import { VerificationBadge } from '@/components/common/StatusBadge';
import { NotificationBell } from '@/components/notifications/NotificationBell';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const DONOR_OPS_NAV: NavItem[] = [
  { to: '/donor/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/donor/post-surplus', label: 'Post Surplus Food', icon: PackagePlus },
  { to: '/donor/listings', label: 'Food Listings', icon: Utensils },
  { to: '/donor/requests', label: 'Collection Requests', icon: Inbox },
  { to: '/donor/history', label: 'History', icon: History },
];

const COLLECTOR_OPS_NAV: NavItem[] = [
  { to: '/collector/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/collector/explore', label: 'Explore Food', icon: Compass },
  { to: '/collector/map', label: 'Rescue Map', icon: MapPin },
  { to: '/collector/requests', label: 'Collection Requests', icon: Inbox },
  { to: '/collector/history', label: 'History', icon: History },
];

const ANALYTICS_NAV: NavItem[] = [
  { to: '/impact', label: 'Impact', icon: BarChart3 },
  { to: '/leaderboard', label: 'Leaderboard', icon: Award },
  { to: '/demo', label: 'Guided Demo', icon: PlayCircle },
];

export function DashboardLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { profile, logout, isMockMode } = useAuth();
  const flags = useFeatureFlags();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const opsNav = profile?.role === 'collector' ? COLLECTOR_OPS_NAV : DONOR_OPS_NAV;

  const planningNav: NavItem[] = [];
  if (profile?.role === 'donor') {
    if (flags.emergencyRescue) planningNav.push({ to: '/donor/rescue-center', label: 'SOS Rescue Center', icon: Flame });
    if (flags.surplusForecasting) planningNav.push({ to: '/donor/forecast', label: 'AI Surplus Forecast', icon: BrainCircuit });
    if (flags.recurringDonations) planningNav.push({ to: '/donor/recurring-donations', label: 'Recurring Donations', icon: CalendarClock });
    if (flags.eventRescue) planningNav.push({ to: '/donor/event-rescue', label: 'Event Rescue', icon: CalendarHeart });
    if (flags.wasteRecovery) planningNav.push({ to: '/donor/waste-recovery', label: 'Waste Recovery', icon: Recycle });
  } else if (profile?.role === 'collector') {
    if (flags.demandIntelligence) {
      planningNav.push({ to: '/collector/demand', label: 'Demand Registration', icon: Flame });
      planningNav.push({ to: '/demand-map', label: 'Demand Heatmap', icon: MapPin });
    }
    if (flags.routeOptimisation) planningNav.push({ to: '/collector/route-planner', label: 'Route Planner', icon: Route });
  } else if (profile?.role === 'volunteer' && flags.volunteerNetwork) {
    planningNav.push({ to: '/volunteer/dashboard', label: 'Volunteer Tasks', icon: Truck });
  } else if (profile?.role === 'recovery_partner' && flags.wasteRecovery) {
    planningNav.push({ to: '/recovery/dashboard', label: 'Recovery Explore', icon: Recycle });
  } else if (profile?.role === 'admin' && flags.adminVerification) {
    planningNav.push({ to: '/admin/dashboard', label: 'Admin Verification', icon: ShieldCheck });
  }
  if (profile?.role !== 'collector' && flags.demandIntelligence) {
    planningNav.push({ to: '/demand-map', label: 'Demand Heatmap', icon: MapPin });
  }
  if (flags.csrPortal) planningNav.push({ to: '/csr/dashboard', label: 'CSR Portal', icon: Award });
  if (flags.smartSplitAllocation && isMockMode) {
    planningNav.push({ to: '/demo/v2', label: 'v2 Wedding Demo', icon: Sparkles });
  }

  const profileRoute = profile?.role === 'collector' ? '/collector/profile' : '/donor/profile';

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors ${
            isActive
              ? 'bg-[#E8EEE5] text-[#214E36] font-semibold'
              : 'text-[#647067] hover:bg-[#F7F7F2] hover:text-[#202822]'
          }`
        }
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </NavLink>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-3 py-4">
      <div className="space-y-5">
        <div className="px-2">
          <Link to="/" onClick={() => setSidebarOpen(false)}>
            <AnnaSetuLogo />
          </Link>
        </div>

        <nav className="space-y-4">
          <div>
            <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#647067]">
              {profile?.role === 'collector' ? 'Operations' : 'Operations'}
            </p>
            <div className="space-y-0.5">{opsNav.map(renderNavLink)}</div>
          </div>

          {planningNav.length > 0 && (
            <div>
              <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#647067]">
                Planning &amp; Routing
              </p>
              <div className="space-y-0.5">{planningNav.map(renderNavLink)}</div>
            </div>
          )}

          <div>
            <p className="px-2.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#647067]">
              Reporting
            </p>
            <div className="space-y-0.5">
              {ANALYTICS_NAV.map(renderNavLink)}
              {renderNavLink({ to: '/notifications', label: 'Notifications', icon: Bell })}
            </div>
          </div>
        </nav>
      </div>

      {/* User profile & account settings anchored at sidebar bottom */}
      <div className="mt-6 space-y-2 border-t border-[#DFE5DE] pt-3">
        {profile && (
          <Link
            to={profileRoute}
            onClick={() => setSidebarOpen(false)}
            className="block rounded-md border border-[#DFE5DE] bg-[#F7F7F2]/60 p-2.5 transition-colors hover:bg-[#F7F7F2]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-[#202822]">
                {profile.organisation_name}
              </span>
              <User className="h-3.5 w-3.5 shrink-0 text-[#647067]" />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] capitalize text-[#647067]">{profile.role}</span>
              <VerificationBadge status={profile.verification_status} />
            </div>
          </Link>
        )}
        <div className="flex items-center gap-1">
          <NavLink
            to="/settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium ${
                isActive ? 'bg-[#E8EEE5] text-[#214E36]' : 'text-[#647067] hover:bg-[#F7F7F2] hover:text-[#202822]'
              }`
            }
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Settings</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#647067] hover:bg-[#FDF2F2] hover:text-[#B42318]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F7F2] text-[#202822]">
      {/* Restrained 236px Desktop Sidebar */}
      <aside className="hidden w-[236px] shrink-0 border-r border-[#DFE5DE] bg-white lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#202822]/40"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] overflow-y-auto border-r border-[#DFE5DE] bg-white shadow-elevated">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-2.5 top-3 rounded-md p-1.5 text-[#647067] hover:bg-[#F7F7F2]"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {isMockMode && (
          <div className="border-b border-[#F3D79A] bg-[#FEF3C7]/70 px-4 py-1 text-center text-xs font-medium text-[#92400E]">
            Local sandbox mode — configure Supabase keys for live multi-device operations.
          </div>
        )}
        <header className="sticky top-0 z-30 border-b border-[#DFE5DE] bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-md border border-[#DFE5DE] bg-white p-1.5 text-[#202822] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-[#202822] sm:text-[22px]">
                  {title}
                </h1>
                {subtitle && <p className="truncate text-xs text-[#647067]">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              {actions}
              <NotificationBell />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
