import { useQuery } from '@tanstack/react-query';
import { Calendar, Film, Tv } from 'lucide-react';
import type { MediaCardDTO } from '@reelbay/shared';
import { MediaCard } from '../components/common/MediaCard';
import { RowSkeleton } from '../components/common/Skeletons';
import { apiFetch } from '../services/api';

interface CalendarResponse {
  onTheAir: MediaCardDTO[];
  upcomingMovies: MediaCardDTO[];
}

export function CalendarPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['catalog-calendar'],
    queryFn: ({ signal }) => apiFetch<CalendarResponse>('/catalog/calendar', { signal }),
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
          <Calendar className="h-6 w-6 text-[#A3FF12]" /> Release & TV Airing Calendar
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
          TV series airing this week and upcoming theatrical releases.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
          <Tv className="h-5 w-5 text-[#A3FF12]" /> On The Air This Week
        </h2>
        {isLoading ? (
          <RowSkeleton count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {(data?.onTheAir ?? []).map((item) => (
              <MediaCard key={`tv-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
          <Film className="h-5 w-5 text-[#A3FF12]" /> Upcoming Movies
        </h2>
        {isLoading ? (
          <RowSkeleton count={6} />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {(data?.upcomingMovies ?? []).map((item) => (
              <MediaCard key={`movie-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
