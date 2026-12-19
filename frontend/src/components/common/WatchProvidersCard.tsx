import { ExternalLink, Globe, Tv } from 'lucide-react';
import { useState } from 'react';

interface ProviderEntry {
  provider_id: number;
  provider_name: string;
  logo_path?: string | null;
}

interface RegionProviders {
  link?: string;
  flatrate?: ProviderEntry[];
  rent?: ProviderEntry[];
  buy?: ProviderEntry[];
}

interface WatchProvidersCardProps {
  watchProviders?: Record<string, RegionProviders> | unknown;
  defaultRegion?: string;
}

const REGION_LABELS: Record<string, string> = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  KR: 'South Korea',
  JP: 'Japan',
  DE: 'Germany',
};

export function WatchProvidersCard({
  watchProviders,
  defaultRegion = 'IN',
}: WatchProvidersCardProps) {
  const map = (watchProviders && typeof watchProviders === 'object'
    ? watchProviders
    : {}) as Record<string, RegionProviders>;
  const availableRegions = Object.keys(map).filter(
    (code) =>
      (map[code]?.flatrate?.length ?? 0) > 0 ||
      (map[code]?.rent?.length ?? 0) > 0 ||
      (map[code]?.buy?.length ?? 0) > 0,
  );

  const initialRegion = availableRegions.includes(defaultRegion)
    ? defaultRegion
    : availableRegions.includes('US')
      ? 'US'
      : availableRegions[0] ?? 'US';

  const [region, setRegion] = useState(initialRegion);
  if (availableRegions.length === 0) return null;

  const current = map[region] ?? map[availableRegions[0]];

  const renderGroup = (label: string, entries?: ProviderEntry[]) => {
    if (!entries || entries.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">{label}</p>
        <div className="flex flex-wrap gap-2">
          {entries.slice(0, 8).map((p) => (
            <div
              key={`${label}-${p.provider_id}`}
              className="flex items-center gap-2 rounded-xl border border-[#29313D] bg-[#191D25] px-2.5 py-1.5 text-xs text-white"
            >
              {p.logo_path && (
                <img
                  src={`https://image.tmdb.org/t/p/w92${p.logo_path}`}
                  alt={p.provider_name}
                  className="h-6 w-6 rounded-md object-cover"
                />
              )}
              <span className="font-medium">{p.provider_name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Tv className="h-4 w-4 text-[#A3FF12]" />
          <h3 className="font-display text-base font-bold text-white">Where to Watch</h3>
        </div>

        <div className="flex items-center gap-2">
          <Globe className="h-3.5 w-3.5 text-[#9CA3AF]" />
          <select
            aria-label="Select watch provider region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="h-8 rounded-lg border border-[#29313D] bg-[#191D25] px-2.5 text-xs font-semibold text-white"
          >
            {availableRegions.map((code) => (
              <option key={code} value={code}>
                {REGION_LABELS[code] ? `${REGION_LABELS[code]} (${code})` : code}
              </option>
            ))}
          </select>
          {current?.link && (
            <a
              href={current.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-[#29313D] bg-[#191D25] px-2.5 py-1 text-xs font-semibold text-[#A3FF12] hover:border-[#A3FF12]"
            >
              TMDB <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {renderGroup('Stream', current?.flatrate)}
        {renderGroup('Rent', current?.rent)}
        {renderGroup('Buy', current?.buy)}
      </div>

      <p className="text-[11px] text-[#9CA3AF]">
        Streaming availability data provided by JustWatch via TMDB.
      </p>
    </section>
  );
}
