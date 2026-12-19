import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Film,
  Server,
  Tv,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../services/api';

interface AdminStatsResponse {
  totals: {
    users: number;
    movies: number;
    tvSeries: number;
    episodes: number;
    providers: number;
    configuredSources: number;
    playbackFailures: number;
    dailyActiveUsers: number;
    monthlyActiveUsers: number;
  };
  popularSearches: Array<{ query: string; count: number }>;
  mostWatched: Array<{ title: string; mediaType: string; views: number }>;
}

export function AdminOverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => apiFetch<AdminStatsResponse>('/admin/stats'),
  });

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#12151C]" />
        ))}
      </div>
    );
  }

  const cards = [
    { label: 'Total Users', value: data.totals.users, icon: Users },
    { label: 'Daily Active Users', value: data.totals.dailyActiveUsers, icon: Activity },
    { label: 'Monthly Active Users', value: data.totals.monthlyActiveUsers, icon: Activity },
    { label: 'Total Movies', value: data.totals.movies, icon: Film },
    { label: 'TV Series', value: data.totals.tvSeries, icon: Tv },
    { label: 'Total Episodes', value: data.totals.episodes, icon: Tv },
    { label: 'Providers / Active Sources', value: `${data.totals.providers} / ${data.totals.configuredSources}`, icon: Server },
    { label: 'Playback Failures', value: data.totals.playbackFailures, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
          Admin Overview
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
          Real-time catalog, streaming provider, and audience metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-xs text-[#9CA3AF]">{c.label}</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-white">{c.value}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#A3FF12]/15 text-[#A3FF12]">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-white">Most Watched Titles</h2>
          {data.mostWatched.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">No watch history events recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.mostWatched.map((item) => (
                <div
                  key={`${item.mediaType}-${item.title}`}
                  className="flex items-center justify-between rounded-xl bg-[#191D25] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-semibold text-white">{item.title}</span>
                  <span className="rounded-full bg-[#A3FF12]/15 px-2.5 py-0.5 font-bold text-[#A3FF12]">
                    {item.views} plays
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-white">Popular Searches</h2>
          {data.popularSearches.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">No search queries recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.popularSearches.map((s) => (
                <div
                  key={s.query}
                  className="flex items-center justify-between rounded-xl bg-[#191D25] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-semibold text-white">&ldquo;{s.query}&rdquo;</span>
                  <span className="text-[#9CA3AF]">{s.count} searches</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
