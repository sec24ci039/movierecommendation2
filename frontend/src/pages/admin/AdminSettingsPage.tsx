import { useMutation, useQuery } from '@tanstack/react-query';
import { Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../services/api';

interface SiteSettings {
  siteName: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  themeAccent: string;
  defaultLanguage: string;
  maintenanceMode: boolean;
}

export function AdminSettingsPage() {
  const [siteName, setSiteName] = useState('ReelBay');
  const [logoUrl, setLogoUrl] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [themeAccent, setThemeAccent] = useState('#A3FF12');
  const [defaultLanguage, setDefaultLanguage] = useState('en');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: () => apiFetch<{ settings: SiteSettings }>('/catalog/settings'),
  });

  useEffect(() => {
    if (data?.settings) {
      setSiteName(data.settings.siteName);
      setLogoUrl(data.settings.logoUrl ?? '');
      setFaviconUrl(data.settings.faviconUrl ?? '');
      setThemeAccent(data.settings.themeAccent);
      setDefaultLanguage(data.settings.defaultLanguage);
      setMaintenanceMode(data.settings.maintenanceMode);
    }
  }, [data?.settings]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          siteName,
          logoUrl: logoUrl || null,
          faviconUrl: faviconUrl || null,
          themeAccent,
          defaultLanguage,
          maintenanceMode,
        }),
      }),
    onSuccess: () => setSavedMsg('Platform settings updated.'),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white flex items-center gap-2">
          <Settings className="h-6 w-6 text-[#A3FF12]" /> Application Settings
        </h1>
        <p className="text-xs text-[#9CA3AF]">
          Configure platform branding, theme accent, default language, and maintenance mode.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSavedMsg(null);
          saveMutation.mutate();
        }}
        className="rounded-2xl border border-[#29313D] bg-[#12151C] p-6 space-y-4"
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Website Name</label>
          <input
            type="text"
            required
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-sm text-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Logo URL</label>
            <input
              type="text"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="Optional custom logo URL"
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Favicon URL</label>
            <input
              type="text"
              value={faviconUrl}
              onChange={(e) => setFaviconUrl(e.target.value)}
              placeholder="Optional favicon URL"
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Theme Accent</label>
            <input
              type="text"
              value={themeAccent}
              onChange={(e) => setThemeAccent(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Default Language</label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white"
            >
              <option value="en">English (en)</option>
              <option value="ta">Tamil (ta)</option>
              <option value="hi">Hindi (hi)</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer text-sm text-white">
          <input
            type="checkbox"
            checked={maintenanceMode}
            onChange={(e) => setMaintenanceMode(e.target.checked)}
            className="h-4 w-4 accent-[#A3FF12]"
          />
          Enable Maintenance Mode
        </label>

        {savedMsg && <p className="text-xs font-semibold text-[#A3FF12]">{savedMsg}</p>}

        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="rounded-full bg-[#A3FF12] px-6 py-2.5 text-xs font-bold text-[#080A0F]"
        >
          Save Settings
        </button>
      </form>
    </div>
  );
}
