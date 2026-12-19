import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin, User } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { MediaCardDTO } from '@reelbay/shared';
import { MediaCard } from '../components/common/MediaCard';
import { apiFetch } from '../services/api';

interface PersonData {
  id: number;
  name: string;
  biography: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  knownForDepartment: string | null;
  profilePath: string | null;
  credits: MediaCardDTO[];
}

export function PersonDetailPage() {
  const { id = '' } = useParams();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['person', id],
    queryFn: ({ signal }) => apiFetch<{ person: PersonData }>(`/catalog/person/${id}`, { signal }),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 animate-pulse space-y-6">
        <div className="h-60 rounded-2xl bg-[#12151C]" />
      </div>
    );
  }

  if (isError || !data?.person) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <User className="mx-auto h-12 w-12 text-[#9CA3AF]" />
        <h1 className="font-display text-2xl font-bold">Person Not Found</h1>
        <Link to="/" className="inline-block rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]">
          Return Home
        </Link>
      </div>
    );
  }

  const p = data.person;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      <div className="rounded-3xl border border-[#29313D] bg-[#12151C] p-6 sm:p-8 flex flex-col md:flex-row gap-8 items-start">
        <div className="w-40 sm:w-52 shrink-0 overflow-hidden rounded-2xl border border-[#29313D] bg-[#191D25]">
          {p.profilePath ? (
            <img src={p.profilePath} alt={p.name} className="aspect-[2/3] w-full object-cover" />
          ) : (
            <div className="aspect-[2/3] flex items-center justify-center text-[#9CA3AF]">
              <User className="h-12 w-12" />
            </div>
          )}
        </div>

        <div className="flex-1 space-y-4">
          {p.knownForDepartment && (
            <span className="inline-block rounded-full bg-[#A3FF12]/15 px-3 py-1 text-xs font-bold text-[#A3FF12] border border-[#A3FF12]/30">
              {p.knownForDepartment}
            </span>
          )}
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">{p.name}</h1>
          <div className="flex flex-wrap gap-4 text-xs sm:text-sm text-[#9CA3AF]">
            {p.birthday && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#A3FF12]" />
                Born {p.birthday}
                {p.deathday ? ` — Died ${p.deathday}` : ''}
              </span>
            )}
            {p.placeOfBirth && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#A3FF12]" />
                {p.placeOfBirth}
              </span>
            )}
          </div>
          {p.biography && (
            <p className="text-sm text-[#9CA3AF] leading-relaxed whitespace-pre-line max-w-4xl">
              {p.biography}
            </p>
          )}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-white flex items-center gap-2.5">
          <span className="h-5 w-1 rounded-full bg-[#A3FF12]" />
          Known For & Filmography ({p.credits.length})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {p.credits.map((item) => (
            <MediaCard key={`${item.mediaType}-${item.id}`} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}
