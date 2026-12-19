import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, FileText } from 'lucide-react';
import { apiFetch } from '../../services/api';

interface AdminStatsResponse {
  recentFailures: Array<{
    id: string;
    label: string;
    failureCount: number;
    lastError: string | null;
    provider: { name: string };
    movie?: { title: string } | null;
    episode?: { title: string; seasonNumber: number; episodeNumber: number } | null;
  }>;
}

interface AdminLogRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  createdAt: string;
  adminUser: { username: string; email: string };
}

export function AdminAnalyticsPage() {
  const stats = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: () => apiFetch<AdminStatsResponse>('/admin/stats'),
  });

  const logs = useQuery({
    queryKey: ['admin', 'logs'],
    queryFn: () => apiFetch<{ logs: AdminLogRow[] }>('/admin/logs'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Analytics & Audit Logs</h1>
        <p className="text-xs text-[#9CA3AF]">
          Monitor playback failures across providers and review administrative activity logs.
        </p>
      </div>

      <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-red-400" /> Recent Playback Failures
        </h2>
        {(stats.data?.recentFailures ?? []).length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">No playback failures reported.</p>
        ) : (
          <div className="space-y-2">
            {stats.data!.recentFailures.map((f) => (
              <div
                key={f.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-red-500/20 bg-[#191D25] px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-white">
                    {f.movie?.title ??
                      (f.episode
                        ? `S${f.episode.seasonNumber} E${f.episode.episodeNumber} • ${f.episode.title}`
                        : f.label)}{' '}
                    ({f.provider.name})
                  </p>
                  <p className="text-[#9CA3AF]">{f.lastError || 'Unknown stream error'}</p>
                </div>
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-bold text-red-400 self-start sm:self-auto">
                  {f.failureCount} failures
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#A3FF12]" /> Administrator Activity Logs
        </h2>
        <div className="space-y-2">
          {(logs.data?.logs ?? []).map((log) => (
            <div
              key={log.id}
              className="flex items-center justify-between rounded-xl bg-[#191D25] px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-bold text-[#A3FF12]">{log.action}</span>
                <span className="mx-2 text-[#9CA3AF]">on {log.entityType}</span>
                <span className="text-white">by @{log.adminUser.username}</span>
              </div>
              <span className="text-[#9CA3AF]">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
