import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, apiFetch } from '../../services/api';

interface AdminSeries {
  id: string;
  tmdbId: number | null;
  title: string;
  numberOfSeasons: number;
  numberOfEpisodes: number;
  status: string;
  seasons: Array<{
    id: string;
    seasonNumber: number;
    episodes: Array<{ id: string; episodeNumber: number; title: string; _count: { streamingSources: number } }>;
  }>;
}

export function AdminSeriesPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [overview, setOverview] = useState('');
  const [tmdbIdInput, setTmdbIdInput] = useState('');
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [seasonNumber, setSeasonNumber] = useState(1);
  const [episodeNumber, setEpisodeNumber] = useState(1);
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [introStart, setIntroStart] = useState('');
  const [introEnd, setIntroEnd] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin', 'series'],
    queryFn: () => apiFetch<{ series: AdminSeries[] }>('/admin/series'),
  });

  const createSeries = useMutation({
    mutationFn: () =>
      apiFetch('/admin/series', {
        method: 'POST',
        body: JSON.stringify({ title, overview: overview || null }),
      }),
    onSuccess: () => {
      setTitle('');
      setOverview('');
      setMessage('TV Series created.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'series'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Failed'),
  });

  const importSeries = useMutation({
    mutationFn: () =>
      apiFetch('/admin/series/import-tmdb', {
        method: 'POST',
        body: JSON.stringify({ tmdbId: Number(tmdbIdInput) }),
      }),
    onSuccess: () => {
      setTmdbIdInput('');
      setMessage('TV Series + Seasons imported from TMDB.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'series'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'TMDB import failed'),
  });

  const addEpisode = useMutation({
    mutationFn: () =>
      apiFetch(`/admin/series/${selectedSeriesId}/episodes`, {
        method: 'POST',
        body: JSON.stringify({
          seasonNumber,
          episodeNumber,
          episodeTitle,
          introStartSeconds: introStart ? Number(introStart) : null,
          introEndSeconds: introEnd ? Number(introEnd) : null,
        }),
      }),
    onSuccess: () => {
      setEpisodeTitle('');
      setIntroStart('');
      setIntroEnd('');
      setMessage('Episode saved.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'series'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Episode save failed'),
  });

  const deleteSeries = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/series/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'series'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">TV Series & Episodes</h1>
        <p className="text-xs text-[#9CA3AF]">
          Create TV series manually, import seasons and episodes from TMDB, or add individual episodes.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-[#A3FF12]/40 bg-[#A3FF12]/10 px-4 py-2.5 text-xs text-[#A3FF12]">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSeries.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#A3FF12]" /> Create Series
          </h2>
          <input
            type="text"
            required
            placeholder="Series title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <textarea
            rows={2}
            placeholder="Overview"
            value={overview}
            onChange={(e) => setOverview(e.target.value)}
            className="w-full rounded-xl border border-[#29313D] bg-[#191D25] p-3 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-full bg-[#A3FF12] px-4 py-2 text-xs font-bold text-[#080A0F]"
          >
            Add Series
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            importSeries.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Download className="h-4 w-4 text-[#A3FF12]" /> Import via TMDB ID
          </h2>
          <input
            type="number"
            required
            placeholder="TMDB TV ID (e.g. 1396)"
            value={tmdbIdInput}
            onChange={(e) => setTmdbIdInput(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <button
            type="submit"
            className="rounded-full border border-[#A3FF12] bg-[#A3FF12]/15 px-4 py-2 text-xs font-bold text-[#A3FF12]"
          >
            Import Series & Seasons
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedSeriesId) addEpisode.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white">Add Episode</h2>
          <select
            required
            value={selectedSeriesId}
            onChange={(e) => setSelectedSeriesId(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          >
            <option value="">Select series...</option>
            {(data?.series ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={seasonNumber}
              onChange={(e) => setSeasonNumber(Number(e.target.value))}
              placeholder="Season #"
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              value={episodeNumber}
              onChange={(e) => setEpisodeNumber(Number(e.target.value))}
              placeholder="Episode #"
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Episode title"
            value={episodeTitle}
            onChange={(e) => setEpisodeTitle(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Intro start (sec)"
              value={introStart}
              onChange={(e) => setIntroStart(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              placeholder="Intro end (sec)"
              value={introEnd}
              onChange={(e) => setIntroEnd(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#A3FF12] px-4 py-2 text-xs font-bold text-[#080A0F]"
          >
            Save Episode
          </button>
        </form>
      </div>

      <div className="space-y-3">
        {(data?.series ?? []).map((s) => (
          <div
            key={s.id}
            className="rounded-2xl border border-[#29313D] bg-[#12151C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <h3 className="font-bold text-white text-sm">{s.title}</h3>
              <p className="text-xs text-[#9CA3AF]">
                {s.numberOfSeasons} seasons • {s.numberOfEpisodes} episodes
              </p>
            </div>
            <button
              type="button"
              onClick={() => deleteSeries.mutate(s.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/15 self-start sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
