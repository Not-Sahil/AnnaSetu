import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, PlayCircle, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboardPathForRole } from '@/components/layout/ProtectedRoute';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';
import { NotificationBell } from '@/components/notifications/NotificationBell';

export function Navbar() {
  const { profile, logout, isMockMode } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath = getDashboardPathForRole(profile?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/how-it-works', label: 'How It Works' },
    { to: '/impact', label: 'Impact' },
    { to: '/about', label: 'About Us' },
    { to: '/leaderboard', label: 'Leaderboard' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-[#FAFAF5]/95 backdrop-blur-sm">
      {isMockMode && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
          Local Mock Mode active (no Supabase keys configured). Data persists locally in your browser.{' '}
          <Link to="/demo" className="font-bold underline">
            Open Guided Demo
          </Link>
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0">
          <AnnaSetuLogo />
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-semibold transition-colors ${
                  isActive ? 'text-[#166534]' : 'text-[#64748B] hover:text-[#1F2937]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/demo"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/20 bg-[#DCFCE7]/60 px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-[#DCFCE7]"
          >
            <PlayCircle className="h-4 w-4" />
            Demo Mode
          </Link>
          {profile ? (
            <>
              <NotificationBell />
              <Link
                to={dashboardPath}
                className="rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532D]"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="rounded-xl border border-slate-200 bg-white p-2 text-[#64748B] hover:text-[#DC2626]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#1F2937] hover:bg-emerald-900/5"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#14532D]"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-xl border border-slate-200 bg-white p-2 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-[#1F2937] hover:bg-slate-50"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/demo"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl bg-[#DCFCE7] px-3 py-2 text-sm font-bold text-[#14532D]"
            >
              Guided Demo Mode
            </Link>
            {profile ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#166534] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Open {profile.role === 'donor' ? 'Donor' : profile.role === 'collector' ? 'Collector' : 'Role'} Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-[#DC2626]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-center text-sm font-semibold"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#166534] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

