import { Play } from 'lucide-react';

export function ReelBayLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A3FF12] text-[#080A0F] shadow-[0_0_20px_rgba(163,255,18,0.35)]">
        <Play className="h-4 w-4 fill-current translate-x-[1px]" />
      </span>
      {!compact && (
        <span className="font-display text-xl font-extrabold tracking-tight text-white">
          Reel<span className="text-[#A3FF12]">Bay</span>
        </span>
      )}
    </span>
  );
}
