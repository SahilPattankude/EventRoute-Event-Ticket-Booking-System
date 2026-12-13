import { NavLink, useNavigate } from 'react-router-dom';
import { CalendarDays, LogOut, ShieldCheck, TicketCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

export function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 sm:px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C] ${
      isActive
        ? 'bg-[#F5EFE0] text-[#103B47] ring-1 ring-[#D9CFB8]'
        : 'text-[#3A3A3A] hover:bg-[#F2ECD9]/70 hover:text-[#103B47]'
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-[#E8DFC8] bg-[#FDFCF7]/95 backdrop-blur">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-30 rounded-md bg-[#1D5A6C] px-3 py-1.5 text-sm font-medium text-[#FDFCF7]"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-6">
          <NavLink
            to="/"
            className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
            aria-label="EventRoute home"
          >
            <BrandMark size="sm" />
          </NavLink>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
            <NavLink to="/" end className={linkClass}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Events
            </NavLink>
            <NavLink to="/bookings" className={linkClass}>
              <TicketCheck className="h-4 w-4" aria-hidden="true" />
              My Bookings
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass}>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin
              </NavLink>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden sm:flex items-center gap-2 text-sm text-[#3A3A3A]">
              <span className="font-medium text-[#1A1A1A]">{user.name}</span>
              <span className="rounded-full border border-[#D9CFB8] bg-[#F5EFE0] px-2.5 py-0.5 text-xs font-medium capitalize text-[#103B47]">
                {user.role}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9CFB8] bg-white px-3 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
