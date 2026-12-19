import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';
import { MediaCard } from './MediaCard';
import { RowSkeleton } from './Skeletons';

interface MediaRowProps {
  title: string;
  subtitle?: string;
  items: MediaCardDTO[];
  viewAllTo?: string;
  ranked?: boolean;
  isLoading?: boolean;
}

export function MediaRow({
  title,
  subtitle,
  items,
  viewAllTo,
  ranked = false,
  isLoading = false,
}: MediaRowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.max(300, el.clientWidth * 0.78);
    el.scrollBy({ left: dir === 'left' ? -delta : delta, behavior: 'smooth' });
  };

  if (!isLoading && items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="h-5 w-1 rounded-full bg-[#A3FF12]" />
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs sm:text-sm text-[#9CA3AF]">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollBy('left')}
              aria-label={`Scroll ${title} left`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#191D25] border border-[#29313D] text-white hover:border-[#A3FF12] hover:text-[#A3FF12] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollBy('right')}
              aria-label={`Scroll ${title} right`}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#191D25] border border-[#29313D] text-white hover:border-[#A3FF12] hover:text-[#A3FF12] transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {viewAllTo && (
            <Link
              to={viewAllTo}
              className="text-xs sm:text-sm font-semibold text-[#A3FF12] hover:underline whitespace-nowrap"
            >
              View all →
            </Link>
          )}
        </div>
      </div>

      {isLoading ? (
        <RowSkeleton />
      ) : (
        <div
          ref={scrollerRef}
          className="no-scrollbar flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-mandatory"
        >
          {items.map((item, idx) => (
            <div
              key={`${item.mediaType}-${item.id}`}
              className="w-[44%] sm:w-[30%] md:w-[22%] lg:w-[17.5%] shrink-0 snap-start"
            >
              <MediaCard item={item} rank={ranked ? idx + 1 : undefined} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
