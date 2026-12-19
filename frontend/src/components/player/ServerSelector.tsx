import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Globe,
  HelpCircle,
  Loader2,
  Server,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { HealthStatus, StreamingSourceDTO } from '@reelbay/shared';

interface ServerSelectorProps {
  sources: StreamingSourceDTO[];
  activeSource: StreamingSourceDTO | null;
  isSwitching?: boolean;
  onSelect: (source: StreamingSourceDTO) => void;
  primaryLanguage?: string | null;
}

function StatusBadge({ state }: { state: HealthStatus }) {
  switch (state) {
    case 'VERIFIED':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
          <CheckCircle2 className="h-3 w-3" />
          Verified
        </span>
      );
    case 'FAILED':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-400">
          <AlertCircle className="h-3 w-3" />
          Failed
        </span>
      );
    case 'CONFIGURED':
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#A3FF12]">
          <Sparkles className="h-3 w-3" />
          Configured
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#9CA3AF]">
          <HelpCircle className="h-3 w-3" />
          Unknown
        </span>
      );
  }
}

export function ServerSelector({
  sources,
  activeSource,
  isSwitching = false,
  onSelect,
  primaryLanguage = 'en',
}: ServerSelectorProps) {
  const [expanded, setExpanded] = useState(false);

  if (sources.length === 0) {
    return (
      <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-5">
        <div className="flex items-center gap-2.5 text-white font-semibold">
          <Server className="h-4 w-4 text-[#A3FF12]" />
          <span>Streaming Servers</span>
        </div>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          No configured playback servers exist for this title yet. Unconfigured provider slots are hidden from viewers and managed in the admin dashboard.
        </p>
      </div>
    );
  }

  const baseLang = (primaryLanguage || 'en').toLowerCase();
  const primaryGroup = sources.filter(
    (s) => s.languageCode.toLowerCase() === baseLang || s.isPrimary,
  );
  const otherLanguageGroup = sources.filter(
    (s) => !primaryGroup.some((p) => p.id === s.id),
  );

  const displayPrimary = primaryGroup.length > 0 ? primaryGroup : sources;
  const visiblePrimary = expanded ? displayPrimary : displayPrimary.slice(0, 10);

  const nextAvailable =
    sources.find(
      (s) =>
        s.id !== activeSource?.id &&
        s.verificationState !== 'FAILED',
    ) ?? sources.find((s) => s.id !== activeSource?.id);

  return (
    <section className="rounded-2xl border border-[#29313D] bg-[#12151C] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-[#A3FF12]" />
          <h3 className="font-display text-sm sm:text-base font-bold text-white">
            Servers
          </h3>
          <span className="text-xs text-[#9CA3AF]">
            — choose an authorized stream source ({sources.length} configured)
          </span>
        </div>
      </div>

      {/* Active Server Highlight + Next Server CTA */}
      {activeSource && (
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#A3FF12]/60 bg-[#A3FF12]/10 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A3FF12] text-sm font-extrabold text-[#080A0F]">
                {activeSource.serverNumber}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-white truncate">
                    {activeSource.providerName}
                  </p>
                  <span className="inline-block h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
                </div>
                <p className="text-xs text-[#9CA3AF] truncate">
                  {activeSource.label} • {activeSource.quality} • {activeSource.languageCode.toUpperCase()}
                </p>
              </div>
            </div>
            <StatusBadge state={activeSource.verificationState} />
          </div>

          {nextAvailable && (
            <button
              type="button"
              onClick={() => onSelect(nextAvailable)}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#29313D] bg-[#191D25] px-4 py-3 text-left hover:border-[#A3FF12]/70 transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-white">Not working?</p>
                <p className="text-[11px] text-[#A3FF12] flex items-center gap-0.5">
                  Try Server {nextAvailable.serverNumber} ({nextAvailable.providerName})
                  <ChevronRight className="h-3.5 w-3.5" />
                </p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Primary Server Grid */}
      <div>
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
          Configured Servers
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {visiblePrimary.map((srv) => {
            const isActive = activeSource?.id === srv.id;
            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => onSelect(srv)}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                  isActive
                    ? 'border-[#A3FF12] bg-[#A3FF12]/10 shadow-[0_0_18px_rgba(163,255,18,0.14)]'
                    : 'border-[#29313D] bg-[#191D25] hover:border-white/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span
                    className={`flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-extrabold ${
                      isActive
                        ? 'bg-[#A3FF12] text-[#080A0F]'
                        : 'bg-[#12151C] text-[#9CA3AF] border border-[#29313D]'
                    }`}
                  >
                    {srv.serverNumber}
                  </span>
                  {isActive && isSwitching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A3FF12]" />
                  ) : (
                    <span className="rounded bg-[#080A0F]/80 px-1.5 py-0.5 text-[10px] font-semibold text-white border border-[#29313D]">
                      {srv.quality}
                    </span>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{srv.providerName}</p>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <StatusBadge state={srv.verificationState} />
                    <span className="text-[10px] uppercase text-[#9CA3AF]">
                      {srv.languageCode}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {displayPrimary.length > 10 && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3FF12] hover:underline"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4" /> Collapse server list
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4" /> Show all {displayPrimary.length} servers
              </>
            )}
          </button>
        )}
      </div>

      {/* Other Language Servers */}
      {otherLanguageGroup.length > 0 && (
        <div className="pt-2 border-t border-[#29313D]">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
            <Globe className="h-3.5 w-3.5 text-[#A3FF12]" />
            Other Language Servers
          </p>
          <div className="flex flex-wrap gap-2">
            {otherLanguageGroup.map((srv) => {
              const isActive = activeSource?.id === srv.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => onSelect(srv)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-white'
                      : 'border-[#29313D] bg-[#191D25] text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  <span className="font-extrabold text-[#A3FF12]">{srv.serverNumber}</span>
                  <span className="uppercase">{srv.languageCode}</span>
                  <span>{srv.providerName}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
