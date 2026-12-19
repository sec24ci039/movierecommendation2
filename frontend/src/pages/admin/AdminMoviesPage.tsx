import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, apiFetch } from '../../services/api';

interface AdminMovie {
  id: string;
  tmdbId: number | null;
  title: string;
  quality: string;
  status: 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';
  isFeatured: boolean;
  isTrending: boolean;
  originalLanguageCode: string | null;
  _count: { streamingSources: number };
}

export function AdminMoviesPage() {
  const queryClient = useQueryClient();
  const [tmdbIdInput, setTmdbIdInput] = useState('');
  const [title, setTitle] = useState('');
  const [overview, setOverview] = useState('');
  const [quality, setQuality] = useState('HD');
  const [languageCode, setLanguageCode] = useState('en');
  const [message, setMessage] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'movies'],
    queryFn: () => apiFetch<{ movies: AdminMovie[] }>('/admin/movies'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/movies', {
        method: 'POST',
        body: JSON.stringify({
          title,
          overview: overview || null,
          quality,
          originalLanguageCode: languageCode || 'en',
        }),
      }),
    onSuccess: () => {
      setTitle('');
      setOverview('');
      setMessage('Movie added to catalog.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Failed to create movie'),
  });

  const importMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/movies/import-tmdb', {
        method: 'POST',
        body: JSON.stringify({ tmdbId: Number(tmdbIdInput) }),
      }),
    onSuccess: () => {
      setTmdbIdInput('');
      setMessage('Imported movie from TMDB.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'TMDB import failed'),
  });

  const syncTrendingMutation = useMutation({
    mutationFn: () => apiFetch<{ importedCount: number }>('/admin/movies/sync-trending', { method: 'POST' }),
    onSuccess: (res) => {
      setMessage(`Synced ${res.importedCount} trending TMDB movies into PostgreSQL.`);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Bulk sync failed'),
  });

  const toggleFeaturedMutation = useMutation({
    mutationFn: (m: AdminMovie) =>
      apiFetch(`/admin/movies/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isFeatured: !m.isFeatured }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] }),
  });

  const archiveMutation = useMutation({
    mutationFn: (m: AdminMovie) =>
      apiFetch(`/admin/movies/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: m.status === 'ARCHIVED' ? 'PUBLISHED' : 'ARCHIVED' }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/movies/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'movies'] }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Movies Management</h1>
        <p className="text-xs text-[#9CA3AF]">
          Add movies manually, import metadata by TMDB ID, manage featured flags, and archive/delete content.
        </p>
      </div>

      {message && (
        <div className="rounded-xl border border-[#A3FF12]/40 bg-[#A3FF12]/10 px-4 py-2.5 text-xs text-[#A3FF12]">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Manual Add */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#A3FF12]" /> Add Movie Manually
          </h2>
          <input
            type="text"
            required
            placeholder="Movie title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <textarea
            rows={2}
            placeholder="Synopsis / overview"
            value={overview}
            onChange={(e) => setOverview(e.target.value)}
            className="w-full rounded-xl border border-[#29313D] bg-[#191D25] p-3 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="4K">4K</option>
              <option value="HD">HD</option>
              <option value="SD">SD</option>
            </select>
            <input
              type="text"
              placeholder="Language (en, ta, hi)"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            Create Movie
          </button>
        </form>

        {/* Import by TMDB ID */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            importMutation.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Download className="h-4 w-4 text-[#A3FF12]" /> Import Movie via TMDB ID
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Fetches official TMDB metadata, cast, genres, trailers, and watch providers into PostgreSQL.
          </p>
          <input
            type="number"
            required
            placeholder="TMDB Movie ID (e.g. 550)"
            value={tmdbIdInput}
            onChange={(e) => setTmdbIdInput(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={importMutation.isPending}
              className="rounded-full border border-[#A3FF12] bg-[#A3FF12]/15 px-5 py-2 text-xs font-bold text-[#A3FF12] hover:bg-[#A3FF12] hover:text-[#080A0F]"
            >
              {importMutation.isPending ? 'Importing...' : 'Import Movie'}
            </button>
            <button
              type="button"
              onClick={() => syncTrendingMutation.mutate()}
              disabled={syncTrendingMutation.isPending}
              className="rounded-full border border-[#29313D] bg-[#191D25] px-4 py-2 text-xs font-semibold text-white hover:border-[#A3FF12]"
            >
              {syncTrendingMutation.isPending ? 'Syncing...' : 'Sync Top 5 Trending'}
            </button>
          </div>
        </form>
      </div>

      {/* Movie List */}
      <div className="rounded-2xl border border-[#29313D] bg-[#12151C] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#29313D] text-[#9CA3AF]">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Quality</th>
              <th className="px-4 py-3">Lang</th>
              <th className="px-4 py-3">Sources</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#29313D]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-[#9CA3AF]">
                  Loading movies...
                </td>
              </tr>
            ) : (
              (data?.movies ?? []).map((m) => (
                <tr key={m.id} className="hover:bg-[#191D25]/60">
                  <td className="px-4 py-3 font-semibold text-white">
                    {m.title}
                    {m.tmdbId && <span className="ml-2 text-[10px] text-[#9CA3AF]">TMDB #{m.tmdbId}</span>}
                  </td>
                  <td className="px-4 py-3">{m.quality}</td>
                  <td className="px-4 py-3 uppercase">{m.originalLanguageCode ?? '-'}</td>
                  <td className="px-4 py-3">{m._count.streamingSources}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m.status === 'PUBLISHED'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => toggleFeaturedMutation.mutate(m)}
                      title="Toggle Featured"
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 border ${
                        m.isFeatured
                          ? 'border-[#A3FF12] text-[#A3FF12]'
                          : 'border-[#29313D] text-[#9CA3AF]'
                      }`}
                    >
                      <Star className="h-3 w-3" /> Featured
                    </button>
                    <button
                      type="button"
                      onClick={() => archiveMutation.mutate(m)}
                      className="rounded-lg border border-[#29313D] px-2 py-1 text-[#9CA3AF] hover:text-white"
                    >
                      {m.status === 'ARCHIVED' ? 'Publish' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(m.id)}
                      aria-label={`Delete ${m.title}`}
                      className="inline-flex items-center rounded-lg border border-red-500/30 p-1 text-red-400 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
