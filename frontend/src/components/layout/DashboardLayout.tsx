import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  Compass,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  PlayCircle,
  Settings,
  User,
  Utensils,
  X,
  BrainCircuit,
  CalendarClock,
  CalendarHeart,
  Flame,
  Recycle,
  Route,
  ShieldCheck,
  Sparkles,
  Truck,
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

const DONOR_NAV: NavItem[] = [
  { to: '/donor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/donor/post-surplus', label: 'Post Surplus Food', icon: PackagePlus },
  { to: '/donor/listings', label: 'My Listings', icon: Utensils },
  { to: '/donor/requests', label: 'Collection Requests', icon: Inbox },
  { to: '/donor/history', label: 'Donation History', icon: History },
  { to: '/donor/profile', label: 'Organisation Profile', icon: User },
];

const COLLECTOR_NAV: NavItem[] = [
  { to: '/collector/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/collector/explore', label: 'Explore Food', icon: Compass },
  { to: '/collector/map', label: 'Live Rescue Map', icon: MapPin },
  { to: '/collector/requests', label: 'My Requests & Pickups', icon: Inbox },
  { to: '/collector/history', label: 'Collection History', icon: History },
  { to: '/collector/profile', label: 'Org & Capacity Profile', icon: User },
];

const SHARED_NAV: NavItem[] = [
  { to: '/impact', label: 'Impact Analytics', icon: BarChart3 },
  { to: '/leaderboard', label: 'Leaderboard', icon: Award },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/demo', label: 'Guided Demo', icon: PlayCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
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

  const primaryNav = profile?.role === 'collector' ? COLLECTOR_NAV : DONOR_NAV;

  const v2Nav: NavItem[] = [];
  if (profile?.role === 'donor') {
    if (flags.surplusForecasting) v2Nav.push({ to: '/donor/forecast', label: 'AI Surplus Forecast', icon: BrainCircuit });
    if (flags.emergencyRescue) v2Nav.push({ to: '/donor/rescue-center', label: 'SOS Rescue Center', icon: Flame });
    if (flags.recurringDonations) v2Nav.push({ to: '/donor/recurring-donations', label: 'Recurring Donations', icon: CalendarClock });
    if (flags.eventRescue) v2Nav.push({ to: '/donor/event-rescue', label: 'Event Rescue', icon: CalendarHeart });
    if (flags.wasteRecovery) v2Nav.push({ to: '/donor/waste-recovery', label: 'Waste Recovery', icon: Recycle });
  } else if (profile?.role === 'collector') {
    if (flags.demandIntelligence) v2Nav.push({ to: '/collector/demand', label: 'Demand Registration', icon: Flame });
    if (flags.routeOptimisation) v2Nav.push({ to: '/collector/route-planner', label: 'Route Planner', icon: Route });
  } else if (profile?.role === 'volunteer' && flags.volunteerNetwork) {
    v2Nav.push({ to: '/volunteer/dashboard', label: 'Volunteer Tasks', icon: Truck });
  } else if (profile?.role === 'recovery_partner' && flags.wasteRecovery) {
    v2Nav.push({ to: '/recovery/dashboard', label: 'Recovery Explore', icon: Recycle });
  } else if (profile?.role === 'admin' && flags.adminVerification) {
    v2Nav.push({ to: '/admin/dashboard', label: 'Admin Verification', icon: ShieldCheck });
  }
  if (flags.demandIntelligence) v2Nav.push({ to: '/demand-map', label: 'Demand Heatmap', icon: MapPin });
  if (flags.csrPortal) v2Nav.push({ to: '/csr/dashboard', label: 'CSR Portal', icon: Award });
  if (flags.smartSplitAllocation && isMockMode) {
    v2Nav.push({ to: '/demo/v2', label: 'v2 Wedding Demo', icon: Sparkles });
  }

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <Link to="/" className="block px-2">
          <AnnaSetuLogo />
        </Link>

        {profile && (
          <div className="mt-5 rounded-2xl border border-emerald-900/10 bg-[#FAFAF5] p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {profile.role === 'donor' ? 'Food Donor' : 'Food Collector'}
            </p>
            <p className="mt-1 truncate text-sm font-bold text-[#1F2937]">
              {profile.organisation_name}
            </p>
            <div className="mt-2">
              <VerificationBadge status={profile.verification_status} />
            </div>
          </div>
        )}

        <nav className="mt-6 space-y-1">
          <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            {profile?.role === 'collector' ? 'Collector Portal' : 'Donor Portal'}
          </p>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#166534] text-white'
                      : 'text-[#64748B] hover:bg-[#DCFCE7]/50 hover:text-[#14532D]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          {v2Nav.length > 0 && (
            <>
              <p className="px-3 pb-1 pt-5 text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                AnnaSetu v2 Modules
              </p>
              {v2Nav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#166534] text-white'
                          : 'text-[#64748B] hover:bg-[#DCFCE7]/50 hover:text-[#14532D]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </>
          )}

          <p className="px-3 pb-1 pt-5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Platform
          </p>
          {SHARED_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#166534] text-white'
                      : 'text-[#64748B] hover:bg-[#DCFCE7]/50 hover:text-[#14532D]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={handleLogout}
        className="mt-6 flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-[#64748B] hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
      >
        <LogOut className="h-4 w-4" />
        <span>Sign Out</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAF5]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-emerald-900/10 lg:block lg:w-72">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] overflow-y-auto shadow-elevated">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {isMockMode && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
            Mock Mode — Configure Supabase `.env` for live PostgreSQL concurrency &amp; cross-device realtime.
          </div>
        )}
        <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-[#FAFAF5]/95 px-4 py-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="rounded-xl border border-slate-200 bg-white p-2 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-[#1F2937] sm:text-2xl">
                  {title}
                </h1>
                {subtitle && <p className="text-xs text-[#64748B] sm:text-sm">{subtitle}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {actions}
              <NotificationBell />
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

