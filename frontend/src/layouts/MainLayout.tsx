import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  ChevronDown,
  Compass,
  Film,
  History,
  Home,
  LogOut,
  Menu,
  Search,
  Settings,
  Shield,
  Tv,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';
import { ReelBayLogo } from '../components/common/ReelBayLogo';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';
import { useGuestStore } from '../stores/useGuestStore';

interface TaxonomyResponse {
  genres: Array<{ id: string; name: string; slug: string }>;
  languages: Array<{ id: string; code: string; name: string; nativeName?: string | null }>;
  countries: Array<{ id: string; code: string; name: string }>;
}

export function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, activeProfile, logout } = useAuthStore();
  const addSearchQuery = useGuestStore((s) => s.addSearchQuery);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'none' | 'genres' | 'countries' | 'languages' | 'user'>('none');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const { data: taxonomies } = useQuery({
    queryKey: ['taxonomies'],
    queryFn: () => apiFetch<TaxonomyResponse>('/catalog/taxonomies'),
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(searchTerm.trim()), 280);
    return () => window.clearTimeout(t);
  }, [searchTerm]);

  const { data: suggestions } = useQuery({
    queryKey: ['autocomplete', debouncedQuery],
    queryFn: ({ signal }) =>
      apiFetch<{ items: MediaCardDTO[] }>(
        `/catalog/autocomplete?q=${encodeURIComponent(debouncedQuery)}`,
        { signal },
      ),
    enabled: debouncedQuery.length >= 2,
  });

  useEffect(() => {
    setOpenDropdown('none');
    setMobileMenuOpen(false);
    setSearchFocused(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) {
      navigate('/search');
      return;
    }
    addSearchQuery(q);
    setSearchFocused(false);
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080A0F] text-white pb-16 md:pb-0">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#29313D]/80 bg-[#080A0F]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#29313D] bg-[#12151C] text-white lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" aria-label="ReelBay Home" className="sm:hidden">
              <ReelBayLogo compact />
            </Link>
            <Link to="/" aria-label="ReelBay Home" className="hidden sm:inline-flex">
              <ReelBayLogo />
            </Link>

            {/* Desktop Primary Navigation */}
            <nav className="hidden lg:flex items-center gap-1 text-sm font-medium text-[#9CA3AF]">
              <NavLink
                to="/movies"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition-colors ${
                    isActive ? 'bg-[#191D25] text-[#A3FF12]' : 'hover:text-white'
                  }`
                }
              >
                Movies
              </NavLink>
              <NavLink
                to="/series"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition-colors ${
                    isActive ? 'bg-[#191D25] text-[#A3FF12]' : 'hover:text-white'
                  }`
                }
              >
                TV Series
              </NavLink>
              <NavLink
                to="/trending"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition-colors ${
                    isActive ? 'bg-[#191D25] text-[#A3FF12]' : 'hover:text-white'
                  }`
                }
              >
                Trending
              </NavLink>
              <NavLink
                to="/calendar"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 transition-colors ${
                    isActive ? 'bg-[#191D25] text-[#A3FF12]' : 'hover:text-white'
                  }`
                }
              >
                Calendar
              </NavLink>

              {/* Genres Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDropdown((d) => (d === 'genres' ? 'none' : 'genres'))
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 hover:text-white"
                >
                  Genres <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === 'genres' && (
                  <div className="absolute left-0 top-11 z-50 grid w-80 grid-cols-2 gap-1 rounded-2xl border border-[#29313D] bg-[#12151C] p-3 shadow-2xl">
                    {(taxonomies?.genres ?? []).map((g) => (
                      <Link
                        key={g.id}
                        to={`/genre/${g.slug}`}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:bg-[#191D25] hover:text-[#A3FF12]"
                      >
                        {g.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Countries Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDropdown((d) => (d === 'countries' ? 'none' : 'countries'))
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 hover:text-white"
                >
                  Countries <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === 'countries' && (
                  <div className="absolute left-0 top-11 z-50 grid w-64 grid-cols-2 gap-1 rounded-2xl border border-[#29313D] bg-[#12151C] p-3 shadow-2xl">
                    {(taxonomies?.countries ?? []).map((c) => (
                      <Link
                        key={c.id}
                        to={`/country/${c.code}`}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:bg-[#191D25] hover:text-[#A3FF12]"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Languages Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenDropdown((d) => (d === 'languages' ? 'none' : 'languages'))
                  }
                  className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 hover:text-white"
                >
                  Languages <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {openDropdown === 'languages' && (
                  <div className="absolute left-0 top-11 z-50 grid w-64 grid-cols-2 gap-1 rounded-2xl border border-[#29313D] bg-[#12151C] p-3 shadow-2xl">
                    {(taxonomies?.languages ?? []).map((l) => (
                      <Link
                        key={l.id}
                        to={`/language/${l.code}`}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-[#9CA3AF] hover:bg-[#191D25] hover:text-[#A3FF12]"
                      >
                        {l.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>
          </div>

          {/* Search + Actions */}
          <div className="flex flex-1 items-center justify-end gap-2.5 sm:gap-3">
            <div ref={searchBoxRef} className="relative w-full min-w-[130px] max-w-[210px] sm:max-w-xs">
              <form onSubmit={handleSearchSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="search"
                  value={searchTerm}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search movies and TV series"
                  className="h-9 w-full rounded-full border border-[#29313D] bg-[#12151C] pl-9 pr-3 text-xs sm:text-sm text-white placeholder-[#9CA3AF] focus:border-[#A3FF12] focus:outline-none"
                />
              </form>

              {searchFocused && debouncedQuery.length >= 2 && suggestions?.items && (
                <div className="absolute right-0 top-11 z-50 w-72 sm:w-80 rounded-2xl border border-[#29313D] bg-[#12151C] p-2 shadow-2xl">
                  {suggestions.items.length === 0 ? (
                    <p className="px-3 py-3 text-xs text-[#9CA3AF]">
                      No matches for &ldquo;{debouncedQuery}&rdquo;
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {suggestions.items.map((item) => (
                        <Link
                          key={`${item.mediaType}-${item.id}`}
                          to={item.mediaType === 'TV' ? `/tv/${item.id}` : `/movie/${item.id}`}
                          className="flex items-center gap-3 rounded-xl p-2 hover:bg-[#191D25]"
                        >
                          <div className="h-12 w-8 shrink-0 overflow-hidden rounded bg-[#191D25]">
                            {item.posterPath && (
                              <img
                                src={item.posterPath}
                                alt={item.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#9CA3AF]">
                              {item.mediaType === 'TV' ? 'TV Series' : 'Movie'}
                              {item.year ? ` • ${item.year}` : ''}
                            </p>
                          </div>
                        </Link>
                      ))}
                      <Link
                        to={`/search?q=${encodeURIComponent(debouncedQuery)}`}
                        className="block rounded-xl border-t border-[#29313D] px-3 py-2 text-center text-xs font-semibold text-[#A3FF12] hover:bg-[#191D25]"
                      >
                        See all results →
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link
              to="/watchlist"
              aria-label="Watchlist"
              className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full border border-[#29313D] bg-[#12151C] px-3 text-xs font-semibold text-white hover:border-[#A3FF12] hover:text-[#A3FF12]"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Watchlist</span>
            </Link>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenDropdown((d) => (d === 'user' ? 'none' : 'user'))}
                  className="flex h-9 items-center gap-2 rounded-full border border-[#29313D] bg-[#191D25] pl-1.5 pr-3 text-xs font-semibold text-white hover:border-[#A3FF12]"
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold text-[#080A0F]"
                    style={{ backgroundColor: activeProfile?.avatarColor ?? '#A3FF12' }}
                  >
                    {(activeProfile?.name ?? user.displayName).slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline max-w-[90px] truncate">
                    {activeProfile?.name ?? user.displayName}
                  </span>
                  {activeProfile?.isKids && (
                    <span className="rounded bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      KIDS
                    </span>
                  )}
                </button>

                {openDropdown === 'user' && (
                  <div className="absolute right-0 top-11 z-50 w-52 rounded-2xl border border-[#29313D] bg-[#12151C] p-2 shadow-2xl space-y-1 text-xs">
                    <div className="px-3 py-2 border-b border-[#29313D]">
                      <p className="font-bold text-white truncate">{user.displayName}</p>
                      <p className="text-[#9CA3AF] truncate">{user.email}</p>
                    </div>
                    <Link to="/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[#191D25]">
                      <User className="h-3.5 w-3.5 text-[#A3FF12]" /> Profile
                    </Link>
                    <Link to="/watchlist" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[#191D25]">
                      <Bookmark className="h-3.5 w-3.5 text-[#A3FF12]" /> Watchlist
                    </Link>
                    <Link to="/history" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[#191D25]">
                      <History className="h-3.5 w-3.5 text-[#A3FF12]" /> Watch History
                    </Link>
                    <Link to="/settings" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-[#191D25]">
                      <Settings className="h-3.5 w-3.5 text-[#A3FF12]" /> Preferences
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-[#A3FF12] font-semibold hover:bg-[#191D25]"
                      >
                        <Shield className="h-3.5 w-3.5" /> Admin Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-red-400 hover:bg-[#191D25]"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-full px-3 py-1.5 text-xs font-semibold text-white hover:text-[#A3FF12]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-[#A3FF12] px-4 py-1.5 text-xs font-bold text-[#080A0F] hover:bg-[#b5ff42]"
                >
                  Join Free
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#29313D] bg-[#12151C] px-4 py-4 space-y-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <Link to="/movies" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Movies
              </Link>
              <Link to="/series" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                TV Series
              </Link>
              <Link to="/trending" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Trending
              </Link>
              <Link to="/popular" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Popular
              </Link>
              <Link to="/top-rated" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Top Rated
              </Link>
              <Link to="/upcoming" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Upcoming
              </Link>
              <Link to="/calendar" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium">
                Calendar
              </Link>
              <Link to="/language/ta" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium text-[#A3FF12]">
                Tamil Cinema
              </Link>
              <Link to="/language/hi" className="rounded-xl bg-[#191D25] px-3 py-2 font-medium text-[#A3FF12]">
                Hindi Cinema
              </Link>
            </div>
            {!user && (
              <div className="flex gap-2 pt-2 border-t border-[#29313D]">
                <Link
                  to="/login"
                  className="flex-1 rounded-full border border-[#29313D] py-2 text-center text-xs font-semibold"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="flex-1 rounded-full bg-[#A3FF12] py-2 text-center text-xs font-bold text-[#080A0F]"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-[#29313D] bg-[#0B0E14] mt-16">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-xs sm:text-sm">
            <div className="col-span-2 md:col-span-1 space-y-3">
              <ReelBayLogo />
              <p className="text-xs text-[#9CA3AF] leading-relaxed">
                Independent OTT movie and TV streaming platform engineered with authorized adaptive playback and real TMDB catalog discovery.
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-display font-bold text-white">Discover</h4>
              <ul className="space-y-1.5 text-[#9CA3AF]">
                <li><Link to="/movies" className="hover:text-[#A3FF12]">Movies</Link></li>
                <li><Link to="/series" className="hover:text-[#A3FF12]">TV Series</Link></li>
                <li><Link to="/trending" className="hover:text-[#A3FF12]">Trending</Link></li>
                <li><Link to="/top-rated" className="hover:text-[#A3FF12]">Top Rated</Link></li>
                <li><Link to="/upcoming" className="hover:text-[#A3FF12]">Upcoming</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-display font-bold text-white">Regional Cinema</h4>
              <ul className="space-y-1.5 text-[#9CA3AF]">
                <li><Link to="/language/ta" className="hover:text-[#A3FF12]">Tamil Movies</Link></li>
                <li><Link to="/language/hi" className="hover:text-[#A3FF12]">Hindi Movies</Link></li>
                <li><Link to="/language/te" className="hover:text-[#A3FF12]">Telugu Movies</Link></li>
                <li><Link to="/language/ko" className="hover:text-[#A3FF12]">Korean Dramas</Link></li>
                <li><Link to="/language/ja" className="hover:text-[#A3FF12]">Anime</Link></li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-display font-bold text-white">Account</h4>
              <ul className="space-y-1.5 text-[#9CA3AF]">
                <li><Link to="/watchlist" className="hover:text-[#A3FF12]">Watchlist</Link></li>
                <li><Link to="/history" className="hover:text-[#A3FF12]">Watch History</Link></li>
                <li><Link to="/profile" className="hover:text-[#A3FF12]">Profile</Link></li>
                <li><Link to="/settings" className="hover:text-[#A3FF12]">Preferences</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#29313D] pt-6 text-xs text-[#9CA3AF]">
            <p>© {new Date().getFullYear()} ReelBay Streaming Platform. All rights reserved.</p>
            <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#29313D] bg-[#080A0F]/95 backdrop-blur-lg md:hidden"
      >
        <NavLink
          to="/"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2 text-[10px] font-medium ${
              isActive ? 'text-[#A3FF12]' : 'text-[#9CA3AF]'
            }`
          }
        >
          <Home className="h-5 w-5 mb-0.5" />
          Home
        </NavLink>
        <NavLink
          to="/movies"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2 text-[10px] font-medium ${
              isActive ? 'text-[#A3FF12]' : 'text-[#9CA3AF]'
            }`
          }
        >
          <Film className="h-5 w-5 mb-0.5" />
          Movies
        </NavLink>
        <NavLink
          to="/search"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2 text-[10px] font-medium ${
              isActive ? 'text-[#A3FF12]' : 'text-[#9CA3AF]'
            }`
          }
        >
          <Compass className="h-5 w-5 mb-0.5" />
          Explore
        </NavLink>
        <NavLink
          to="/series"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2 text-[10px] font-medium ${
              isActive ? 'text-[#A3FF12]' : 'text-[#9CA3AF]'
            }`
          }
        >
          <Tv className="h-5 w-5 mb-0.5" />
          Series
        </NavLink>
        <NavLink
          to={user ? '/profile' : '/login'}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center py-2 text-[10px] font-medium ${
              isActive ? 'text-[#A3FF12]' : 'text-[#9CA3AF]'
            }`
          }
        >
          <User className="h-5 w-5 mb-0.5" />
          {user ? 'Profile' : 'Sign In'}
        </NavLink>
      </nav>
    </div>
  );
}
