import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboardPathForRole } from '@/utils/roleRouting';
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
    { to: '/how-it-works', label: 'How It Works' },
    { to: '/impact', label: 'Impact' },
    { to: '/collector/explore', label: 'Explore Food' },
    { to: '/about', label: 'About' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#DFE5DE] bg-white">
      {isMockMode && (
        <div className="border-b border-[#F3D79A] bg-[#FEF3C7]/70 px-4 py-1 text-center text-xs font-medium text-[#92400E]">
          Local sandbox mode active — data persists in your browser.{' '}
          <Link to="/demo" className="font-semibold underline hover:text-[#202822]">
            Guided demo
          </Link>
        </div>
      )}
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="shrink-0">
          <AnnaSetuLogo />
        </Link>

        <nav className="hidden items-center gap-6 md:flex">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive ? 'text-[#214E36]' : 'text-[#647067] hover:text-[#202822]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {profile ? (
            <>
              <NotificationBell />
              <Link to={dashboardPath} className="btn-primary px-3.5 py-1.5 text-sm">
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="btn-secondary p-2 text-[#647067] hover:text-[#B42318]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-[#202822] hover:bg-[#F7F7F2]"
              >
                Login
              </Link>
              <Link to="/signup" className="btn-primary px-3.5 py-1.5 text-sm">
                Donate Food
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          className="rounded-lg border border-[#DFE5DE] bg-white p-1.5 text-[#202822] md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#DFE5DE] bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-[#202822] hover:bg-[#F7F7F2]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/demo"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-[#214E36] hover:bg-[#E8EEE5]/60"
            >
              Guided Demo
            </Link>
            {profile ? (
              <div className="mt-2 flex flex-col gap-2 border-t border-[#DFE5DE] pt-2">
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full text-center text-sm"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-destructive w-full text-sm"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#DFE5DE] pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary text-center text-sm"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary text-center text-sm"
                >
                  Donate Food
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
