import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Info, Play, Plus, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';
import { HeroSkeleton } from './Skeletons';

interface HeroCarouselProps {
  items: MediaCardDTO[];
  isLoading?: boolean;
  onToggleWatchlist?: (item: MediaCardDTO) => void;
}

export function HeroCarousel({ items, isLoading, onToggleWatchlist }: HeroCarouselProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length]);

  if (isLoading) return <HeroSkeleton />;
  if (items.length === 0) return null;

  const current = items[index % items.length];
  const watchUrl =
    current.mediaType === 'TV'
      ? `/watch/tv/${current.id}/1/1`
      : `/watch/movie/${current.id}`;
  const detailUrl =
    current.mediaType === 'TV' ? `/tv/${current.id}` : `/movie/${current.id}`;

  return (
    <section className="relative overflow-hidden border-b border-[#29313D] bg-[#080A0F]">
      <div className="relative min-h-[470px] sm:min-h-[540px] lg:min-h-[600px] w-full flex items-end">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0.2 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.2 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0"
          >
            {current.backdropPath || current.posterPath ? (
              <img
                src={current.backdropPath ?? current.posterPath ?? ''}
                alt={current.title}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-[#12151C] via-[#080A0F] to-[#191D25]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#080A0F] via-[#080A0F]/80 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080A0F] via-[#080A0F]/35 to-[#080A0F]/40" />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl items-end justify-between gap-8 px-4 pb-10 pt-24 sm:px-6 sm:pb-14 lg:px-8">
          <div className="max-w-2xl space-y-4">
            {/* Genre & Type tags */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-[#A3FF12]/15 px-3 py-1 text-[#A3FF12] border border-[#A3FF12]/35 uppercase tracking-wider">
                {current.mediaType === 'TV' ? 'Series Spotlight' : 'Featured Film'}
              </span>
              {current.genres.slice(0, 3).map((g) => (
                <span
                  key={g}
                  className="rounded-full bg-[#191D25]/80 px-2.5 py-1 text-[#9CA3AF] border border-[#29313D]"
                >
                  {g}
                </span>
              ))}
            </div>

            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
              {current.title}
            </h1>

            {/* Metadata row */}
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/15 px-2 py-0.5 font-bold text-amber-300 border border-amber-400/30">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {current.rating > 0 ? current.rating.toFixed(1) : 'NR'}
              </span>
              <span className="rounded-md bg-[#191D25] px-2 py-0.5 font-bold text-white border border-[#29313D]">
                {current.quality || 'HD'}
              </span>
              {current.year && <span>{current.year}</span>}
              {current.runtime ? <span>{current.runtime} min</span> : null}
              {current.languageCode && (
                <span className="uppercase font-semibold text-white/80">
                  {current.languageCode}
                </span>
              )}
            </div>

            {current.overview && (
              <p className="hidden sm:line-clamp-3 text-sm sm:text-base text-[#9CA3AF] leading-relaxed max-w-xl">
                {current.overview}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={watchUrl}
                className="inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-6 py-3 text-sm font-bold text-[#080A0F] shadow-[0_0_28px_rgba(163,255,18,0.4)] hover:bg-[#b5ff42] transition-all"
              >
                <Play className="h-4 w-4 fill-current" />
                Watch Now
              </Link>
              <Link
                to={detailUrl}
                className="inline-flex items-center gap-2 rounded-full bg-[#191D25]/90 px-5 py-3 text-sm font-semibold text-white border border-[#29313D] hover:border-white/40 transition-colors"
              >
                <Info className="h-4 w-4" />
                Details
              </Link>
              {onToggleWatchlist && (
                <button
                  type="button"
                  onClick={() => onToggleWatchlist(current)}
                  aria-label="Add to Watchlist"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#191D25]/90 text-white border border-[#29313D] hover:border-[#A3FF12] hover:text-[#A3FF12] transition-colors"
                >
                  <Plus className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          {/* Floating side poster + slide controls */}
          <div className="hidden lg:flex flex-col items-end gap-4 shrink-0">
            {current.posterPath && (
              <Link
                to={detailUrl}
                className="block w-44 overflow-hidden rounded-2xl border border-[#29313D] shadow-2xl transition-transform hover:scale-[1.02]"
              >
                <img
                  src={current.posterPath}
                  alt={current.title}
                  className="aspect-[2/3] w-full object-cover"
                />
              </Link>
            )}
            <div className="flex items-center gap-2 rounded-full bg-[#12151C]/90 px-3 py-1.5 border border-[#29313D] backdrop-blur-md">
              <span className="text-xs font-semibold text-[#9CA3AF] px-1">
                <strong className="text-white">{index + 1}</strong> / {items.length}
              </span>
              <button
                type="button"
                aria-label="Previous featured slide"
                onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#191D25] text-white hover:bg-[#A3FF12] hover:text-[#080A0F] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next featured slide"
                onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#191D25] text-white hover:bg-[#A3FF12] hover:text-[#080A0F] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile slide indicators */}
      {items.length > 1 && (
        <div className="flex lg:hidden items-center justify-center gap-1.5 py-2.5 bg-[#080A0F]">
          {items.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Go to slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? 'w-6 bg-[#A3FF12]' : 'w-2 bg-[#29313D]'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
