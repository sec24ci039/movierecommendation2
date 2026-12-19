import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, RefreshCw, Server, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError, apiFetch } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';

interface ProviderRow {
  id: string;
  key: string;
  name: string;
  type: string;
  priority: number;
  isEnabled: boolean;
  isConfigured: boolean;
  healthStatus: string;
  _count: { sources: number };
}

interface SourceRow {
  id: string;
  label: string;
  sourceType: string;
  mediaUrl: string;
  quality: string;
  languageCode: string;
  verificationState: string;
  failureCount: number;
  lastError: string | null;
  provider: { id: string; key: string; name: string };
  movie?: { id: string; title: string } | null;
  episode?: { id: string; title: string; seasonNumber: number; episodeNumber: number } | null;
}

export function AdminProvidersPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState<string | null>(null);

  // Add provider form
  const [pKey, setPKey] = useState('');
  const [pName, setPName] = useState('');
  const [pType, setPType] = useState('HLS');
  const [pPriority, setPPriority] = useState(35);

  // Assign source form
  const [targetType, setTargetType] = useState<'MOVIE' | 'EPISODE'>('MOVIE');
  const [targetId, setTargetId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [label, setLabel] = useState('');
  const [sourceType, setSourceType] = useState<'MP4' | 'WEBM' | 'HLS' | 'IFRAME'>('MP4');
  const [mediaUrl, setMediaUrl] = useState('');
  const [quality, setQuality] = useState('1080p');
  const [languageCode, setLanguageCode] = useState('en');
  const [uploading, setUploading] = useState(false);
  const accessToken = useAuthStore((s) => s.accessToken);

  const providersQuery = useQuery({
    queryKey: ['admin', 'providers'],
    queryFn: () => apiFetch<{ providers: ProviderRow[] }>('/admin/providers'),
  });

  const sourcesQuery = useQuery({
    queryKey: ['admin', 'sources'],
    queryFn: () => apiFetch<{ sources: SourceRow[] }>('/admin/sources'),
  });

  const moviesQuery = useQuery({
    queryKey: ['admin', 'movies'],
    queryFn: () => apiFetch<{ movies: Array<{ id: string; title: string }> }>('/admin/movies'),
  });

  const seriesQuery = useQuery({
    queryKey: ['admin', 'series'],
    queryFn: () =>
      apiFetch<{
        series: Array<{
          id: string;
          title: string;
          seasons: Array<{
            seasonNumber: number;
            episodes: Array<{ id: string; episodeNumber: number; title: string }>;
          }>;
        }>;
      }>('/admin/series'),
  });

  const createProvider = useMutation({
    mutationFn: () =>
      apiFetch('/admin/providers', {
        method: 'POST',
        body: JSON.stringify({
          key: pKey,
          name: pName,
          type: pType,
          priority: pPriority,
          isEnabled: true,
          isConfigured: true,
        }),
      }),
    onSuccess: () => {
      setPKey('');
      setPName('');
      setMessage('Streaming provider registered.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Failed'),
  });

  const toggleProvider = useMutation({
    mutationFn: (p: ProviderRow) =>
      apiFetch(`/admin/providers/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !p.isEnabled }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] }),
  });

  const deleteProvider = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/providers/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] }),
  });

  const assignSource = useMutation({
    mutationFn: () =>
      apiFetch('/admin/sources', {
        method: 'POST',
        body: JSON.stringify({
          providerId,
          movieId: targetType === 'MOVIE' ? targetId : null,
          episodeId: targetType === 'EPISODE' ? targetId : null,
          label: label || 'Authorized Stream',
          sourceType,
          mediaUrl,
          quality,
          languageCode,
        }),
      }),
    onSuccess: () => {
      setMediaUrl('');
      setLabel('');
      setMessage('Authorized media source attached.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sources'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
    },
    onError: (err) => setMessage(err instanceof ApiClientError ? err.message : 'Failed'),
  });

  const verifySource = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/sources/${id}/verify`, { method: 'POST' }),
    onSuccess: () => {
      setMessage('Source verification completed.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sources'] });
    },
  });

  const deleteSource = useMutation({
    mutationFn: (id: string) => apiFetch(`/admin/sources/${id}`, { method: 'DELETE' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'sources'] }),
  });

  const healthSweep = useMutation({
    mutationFn: () =>
      apiFetch<{ totalSources: number; verified: number; failed: number; skippedIframes: number }>(
        '/admin/providers/health-sweep',
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      setMessage(
        `Health sweep finished: ${res.verified} verified, ${res.failed} failed, ${res.skippedIframes} iframes skipped (${res.totalSources} total).`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin', 'sources'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
    },
  });

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setMessage(null);
    try {
      const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
      const buf = await file.arrayBuffer();
      const res = await fetch(`${base}/admin/media/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-file-name': file.name,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        credentials: 'include',
        body: buf,
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(errBody?.error?.message ?? 'Upload failed');
      }
      const data = (await res.json()) as { url: string; fileName: string };
      setMediaUrl(data.url);
      if (file.name.endsWith('.webm')) setSourceType('WEBM');
      else if (file.name.endsWith('.m3u8')) setSourceType('HLS');
      else if (file.name.endsWith('.mp4')) setSourceType('MP4');
      setMessage(`Uploaded ${data.fileName} -> ${data.url}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Media upload failed');
    } finally {
      setUploading(false);
    }
  };

  const allEpisodes = (seriesQuery.data?.series ?? []).flatMap((s) =>
    s.seasons.flatMap((sn) =>
      sn.episodes.map((ep) => ({
        id: ep.id,
        label: `${s.title} — S${sn.seasonNumber} E${ep.episodeNumber}: ${ep.title}`,
      })),
    ),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">
            Streaming Providers & Authorized Sources
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Manage all {providersQuery.data?.providers.length ?? 0} modular provider slots. Unconfigured providers remain hidden from viewers until an authorized stream is attached.
          </p>
        </div>

        <button
          type="button"
          onClick={() => healthSweep.mutate()}
          disabled={healthSweep.isPending}
          className="inline-flex items-center gap-2 rounded-full border border-[#A3FF12] bg-[#A3FF12]/15 px-4 py-2 text-xs font-bold text-[#A3FF12] hover:bg-[#A3FF12] hover:text-[#080A0F]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${healthSweep.isPending ? 'animate-spin' : ''}`} />
          {healthSweep.isPending ? 'Probing Sources...' : 'Run Health Sweep Now'}
        </button>
      </div>

      {message && (
        <div className="rounded-xl border border-[#A3FF12]/40 bg-[#A3FF12]/10 px-4 py-2.5 text-xs text-[#A3FF12]">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Register Custom Provider */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProvider.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#A3FF12]" /> Register New Provider
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="provider-key (lowercase)"
              value={pKey}
              onChange={(e) => setPKey(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Provider Display Name"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={pType}
              onChange={(e) => setPType(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="HLS">HLS (.m3u8)</option>
              <option value="MP4">HTML5 MP4</option>
              <option value="WEBM">WebM</option>
              <option value="CDN">CDN</option>
              <option value="CLOUD">Cloud Storage</option>
              <option value="SELF_HOSTED">Self-Hosted</option>
              <option value="IFRAME">Official Iframe</option>
            </select>
            <input
              type="number"
              value={pPriority}
              onChange={(e) => setPPriority(Number(e.target.value))}
              placeholder="Priority"
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            Add Provider
          </button>
        </form>

        {/* Attach Authorized Media Source */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignSource.mutate();
          }}
          className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-3"
        >
          <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Server className="h-4 w-4 text-[#A3FF12]" /> Attach Authorized Source to Title
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={targetType}
              onChange={(e) => {
                setTargetType(e.target.value as 'MOVIE' | 'EPISODE');
                setTargetId('');
              }}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="MOVIE">Movie</option>
              <option value="EPISODE">TV Episode</option>
            </select>
            <select
              required
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="">Select {targetType.toLowerCase()}...</option>
              {targetType === 'MOVIE'
                ? (moviesQuery.data?.movies ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))
                : allEpisodes.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.label}
                    </option>
                  ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              required
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="">Select provider...</option>
              {(providersQuery.data?.providers ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.priority} {p.name} ({p.type})
                </option>
              ))}
            </select>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as 'MP4' | 'WEBM' | 'HLS' | 'IFRAME')}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="MP4">MP4</option>
              <option value="HLS">HLS (.m3u8)</option>
              <option value="WEBM">WebM</option>
              <option value="IFRAME">Official Iframe</option>
            </select>
          </div>

          <input
            type="text"
            required
            placeholder="Authorized media URL (e.g. https://cdn.example.com/stream.m3u8 or /media/sample-cc0.mp4)"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
          />

          <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#29313D] bg-[#191D25]/60 px-3 py-2 text-xs text-[#9CA3AF] cursor-pointer hover:border-[#A3FF12]">
            <span className="inline-flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5 text-[#A3FF12]" />
              {uploading ? 'Uploading authorized media...' : 'Or upload authorized .mp4 / .webm / .m3u8 / .vtt'}
            </span>
            <input
              type="file"
              accept=".mp4,.webm,.m3u8,.vtt,.srt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
              }}
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              placeholder="Label (e.g. Primary 1080p)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="AUTO">AUTO</option>
              <option value="2160p">2160p</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
              <option value="480p">480p</option>
            </select>
            <input
              type="text"
              placeholder="Lang (en)"
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className="h-9 rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            className="rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            Attach Source
          </button>
        </form>
      </div>

      {/* Configured Sources Table */}
      <div className="rounded-2xl border border-[#29313D] bg-[#12151C] overflow-x-auto">
        <div className="border-b border-[#29313D] px-4 py-3">
          <h2 className="font-display text-sm font-bold text-white">
            Configured Playback Sources ({sourcesQuery.data?.sources.length ?? 0})
          </h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#29313D] text-[#9CA3AF]">
            <tr>
              <th className="px-4 py-2.5">Title / Episode</th>
              <th className="px-4 py-2.5">Provider</th>
              <th className="px-4 py-2.5">Type / Quality</th>
              <th className="px-4 py-2.5">State</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#29313D]">
            {(sourcesQuery.data?.sources ?? []).map((src) => (
              <tr key={src.id}>
                <td className="px-4 py-2.5 font-semibold text-white">
                  {src.movie?.title ??
                    (src.episode
                      ? `S${src.episode.seasonNumber} E${src.episode.episodeNumber} • ${src.episode.title}`
                      : src.label)}
                </td>
                <td className="px-4 py-2.5">{src.provider.name}</td>
                <td className="px-4 py-2.5">
                  {src.sourceType} • {src.quality} ({src.languageCode.toUpperCase()})
                </td>
                <td className="px-4 py-2.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      src.verificationState === 'VERIFIED'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : src.verificationState === 'FAILED'
                          ? 'bg-red-500/15 text-red-400'
                          : 'bg-[#A3FF12]/15 text-[#A3FF12]'
                    }`}
                  >
                    {src.verificationState}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => verifySource.mutate(src.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#29313D] px-2 py-1 text-white hover:border-[#A3FF12]"
                  >
                    <RefreshCw className="h-3 w-3" /> Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSource.mutate(src.id)}
                    className="inline-flex items-center rounded-lg border border-red-500/30 p-1 text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* All 30+ Registered Provider Slots */}
      <div className="rounded-2xl border border-[#29313D] bg-[#12151C] overflow-x-auto">
        <div className="border-b border-[#29313D] px-4 py-3">
          <h2 className="font-display text-sm font-bold text-white">
            Modular Provider Registry ({providersQuery.data?.providers.length ?? 0} providers)
          </h2>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#29313D] text-[#9CA3AF]">
            <tr>
              <th className="px-4 py-2.5">Priority</th>
              <th className="px-4 py-2.5">Provider</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Configured</th>
              <th className="px-4 py-2.5">Health</th>
              <th className="px-4 py-2.5">Sources</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#29313D]">
            {(providersQuery.data?.providers ?? []).map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-2.5 font-mono">#{p.priority}</td>
                <td className="px-4 py-2.5 font-semibold text-white">
                  {p.name}
                  <span className="ml-2 text-[10px] text-[#9CA3AF]">{p.key}</span>
                </td>
                <td className="px-4 py-2.5">{p.type}</td>
                <td className="px-4 py-2.5">
                  {p.isConfigured ? (
                    <span className="inline-flex items-center gap-1 text-[#A3FF12]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Configured
                    </span>
                  ) : (
                    <span className="text-[#9CA3AF]">Unconfigured (Admin Only)</span>
                  )}
                </td>
                <td className="px-4 py-2.5">{p.healthStatus}</td>
                <td className="px-4 py-2.5">{p._count.sources}</td>
                <td className="px-4 py-2.5 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => toggleProvider.mutate(p)}
                    className={`rounded-lg px-2.5 py-1 font-semibold border ${
                      p.isEnabled
                        ? 'border-[#A3FF12] text-[#A3FF12]'
                        : 'border-[#29313D] text-[#9CA3AF]'
                    }`}
                  >
                    {p.isEnabled ? 'Enabled' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProvider.mutate(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="inline-flex items-center rounded-lg border border-red-500/30 p-1 text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
