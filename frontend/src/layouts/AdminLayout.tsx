import {
  ArrowLeft,
  BarChart3,
  Film,
  LayoutDashboard,
  Server,
  Settings,
  Tv,
  Users,
} from 'lucide-react';
import { Link, Navigate, NavLink, Outlet } from 'react-router-dom';
import { ReelBayLogo } from '../components/common/ReelBayLogo';
import { useAuthStore } from '../stores/useAuthStore';

const ADMIN_LINKS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/movies', label: 'Movies', icon: Film, end: false },
  { to: '/admin/series', label: 'TV Series', icon: Tv, end: false },
  { to: '/admin/providers', label: 'Providers & Sources', icon: Server, end: false },
  { to: '/admin/users', label: 'Users', icon: Users, end: false },
  { to: '/admin/analytics', label: 'Analytics & Logs', icon: BarChart3, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
];

export function AdminLayout() {
  const { user, isBootstrapped } = useAuthStore();

  if (!isBootstrapped) {
    return (
      <div className="min-h-screen bg-[#080A0F] flex items-center justify-center text-[#9CA3AF]">
        Loading admin workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen bg-[#080A0F] flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Administrator Access Required</h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          Your account ({user.email}) does not have administrator permissions.
        </p>
        <Link
          to="/"
          className="mt-5 rounded-full bg-[#A3FF12] px-5 py-2.5 text-xs font-bold text-[#080A0F]"
        >
          Return to ReelBay
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080A0F] text-white flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#29313D] bg-[#12151C] p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-5 border-b border-[#29313D]">
            <Link to="/admin">
              <ReelBayLogo />
            </Link>
            <span className="rounded-md bg-[#A3FF12]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#A3FF12] border border-[#A3FF12]/30">
              ADMIN
            </span>
          </div>

          <nav className="mt-5 flex flex-wrap lg:flex-col gap-1.5">
            {ADMIN_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[#A3FF12] text-[#080A0F]'
                        : 'text-[#9CA3AF] hover:bg-[#191D25] hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block pt-4 border-t border-[#29313D]">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-xl border border-[#29313D] bg-[#191D25] px-3 py-2.5 text-xs font-semibold text-white hover:border-[#A3FF12]"
          >
            <ArrowLeft className="h-4 w-4 text-[#A3FF12]" />
            Back to Consumer Site
          </Link>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
