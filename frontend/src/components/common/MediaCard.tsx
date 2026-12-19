import { Film, Play, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';

interface MediaCardProps {
  item: MediaCardDTO;
  rank?: number;
}

export function MediaCard({ item, rank }: MediaCardProps) {
  const detailPath =
    item.mediaType === 'TV'
      ? `/tv/${item.id}`
      : `/movie/${item.id}`;

  return (
    <Link
      to={detailPath}
      className="group relative flex flex-col rounded-xl bg-[#191D25] border border-[#29313D] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-[#A3FF12]/60 hover:shadow-[0_12px_32px_rgba(0,0,0,0.65)]"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#12151C]">
        {item.posterPath ? (
          <img
            src={item.posterPath}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-[#9CA3AF]">
            <Film className="h-10 w-10 text-[#A3FF12]/70" />
            <span className="text-xs font-medium line-clamp-2">{item.title}</span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#080A0F] via-transparent to-black/30 opacity-80 transition-opacity group-hover:opacity-95" />

        {/* Rank badge for Top 10 */}
        {rank !== undefined && (
          <div className="absolute left-2.5 top-2.5 flex h-8 min-w-8 items-center justify-center rounded-lg bg-[#A3FF12] px-2 text-xs font-extrabold text-[#080A0F] shadow-lg">
            #{rank}
          </div>
        )}

        {/* Top-right badges */}
        <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-1">
          <span className="rounded-md bg-[#080A0F]/85 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#A3FF12] border border-[#A3FF12]/30 backdrop-blur-sm">
            {item.quality || 'HD'}
          </span>
          {item.mediaType === 'TV' && item.episodeCount ? (
            <span className="rounded-md bg-[#12151C]/90 px-2 py-0.5 text-[10px] font-semibold text-white border border-[#29313D]">
              Eps {item.episodeCount}
            </span>
          ) : null}
        </div>

        {/* Hover play pill */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#A3FF12] text-[#080A0F] shadow-[0_0_25px_rgba(163,255,18,0.6)]">
            <Play className="h-5 w-5 fill-current translate-x-[1px]" />
          </span>
        </div>

        {/* Bottom rating & year overlay */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#080A0F]/80 px-1.5 py-0.5 font-semibold text-amber-300 backdrop-blur-sm">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {item.rating > 0 ? item.rating.toFixed(1) : 'NR'}
          </span>
          {item.year && (
            <span className="rounded-md bg-[#080A0F]/80 px-1.5 py-0.5 text-[11px] font-medium text-[#9CA3AF] backdrop-blur-sm">
              {item.year}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <h3 className="text-sm font-semibold text-white line-clamp-1 group-hover:text-[#A3FF12] transition-colors">
          {item.title}
        </h3>
        <div className="mt-1 flex items-center justify-between text-xs text-[#9CA3AF]">
          <span className="line-clamp-1">
            {item.genres.slice(0, 2).join(' • ') || (item.mediaType === 'TV' ? 'TV Series' : 'Movie')}
          </span>
          {item.languageCode && (
            <span className="uppercase text-[10px] font-semibold text-[#9CA3AF]/80 ml-1 shrink-0">
              {item.languageCode}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
