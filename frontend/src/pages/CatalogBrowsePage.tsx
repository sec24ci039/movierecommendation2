import { useQuery } from '@tanstack/react-query';
import { Filter, Film, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import type { MediaCardDTO, PaginatedResult } from '@reelbay/shared';
import { MediaCard } from '../components/common/MediaCard';
import { RowSkeleton } from '../components/common/Skeletons';
import { apiFetch } from '../services/api';
import { useAuthStore } from '../stores/useAuthStore';

interface CatalogBrowsePageProps {
  presetTitle?: string;
  defaultType?: 'ALL' | 'MOVIE' | 'TV';
  defaultSort?: 'popular' | 'latest' | 'top_rated' | 'trending';
}

interface TaxonomyResponse {
  genres: Array<{ id: string; name: string; slug: string }>;
  languages: Array<{ id: string; code: string; name: string }>;
  countries: Array<{ id: string; code: string; name: string }>;
}

export function CatalogBrowsePage({
  presetTitle,
  defaultType = 'ALL',
  defaultSort = 'popular',
}: CatalogBrowsePageProps) {
  const params = useParams<{ id?: string; code?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeProfile = useAuthStore((s) => s.activeProfile);

  const initialQ = searchParams.get('q') ?? '';
  const initialPage = Math.max(1, Number(searchParams.get('page') ?? 1));

  const [showFilters, setShowFilters] = useState(false);
  const [q, setQ] = useState(initialQ);
  const [type, setType] = useState<'ALL' | 'MOVIE' | 'TV'>(
    (searchParams.get('type') as 'ALL' | 'MOVIE' | 'TV') || defaultType,
  );
  const [genre, setGenre] = useState(params.id ?? searchParams.get('genre') ?? '');
  const [language, setLanguage] = useState(
    (window.location.pathname.startsWith('/language/') ? params.code : searchParams.get('language')) ?? '',
  );
  const [country, setCountry] = useState(
    (window.location.pathname.startsWith('/country/') ? params.code : searchParams.get('country')) ?? '',
  );
  const [year, setYear] = useState(searchParams.get('year') ?? '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') ?? '');
  const [sort, setSort] = useState<'popular' | 'latest' | 'top_rated' | 'trending'>(
    (searchParams.get('sort') as 'popular' | 'latest' | 'top_rated' | 'trending') || defaultSort,
  );
  const [page, setPage] = useState(initialPage);

  useEffect(() => {
    setQ(searchParams.get('q') ?? '');
    if (window.location.pathname.startsWith('/genre/')) setGenre(params.id ?? '');
    if (window.location.pathname.startsWith('/language/')) setLanguage(params.code ?? '');
    if (window.location.pathname.startsWith('/country/')) setCountry(params.code ?? '');
  }, [params.id, params.code, searchParams]);

  const { data: taxonomies } = useQuery({
    queryKey: ['taxonomies'],
    queryFn: () => apiFetch<TaxonomyResponse>('/catalog/taxonomies'),
    staleTime: 10 * 60 * 1000,
  });

  const queryString = new URLSearchParams({
    type,
    sort,
    page: String(page),
    limit: '24',
    ...(q.trim() ? { q: q.trim() } : {}),
    ...(genre ? { genre } : {}),
    ...(language ? { language } : {}),
    ...(country ? { country } : {}),
    ...(year ? { year } : {}),
    ...(minRating ? { minRating } : {}),
    ...(activeProfile?.isKids ? { kidsSafe: 'true' } : {}),
  }).toString();

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['catalog-browse', queryString],
    queryFn: ({ signal }) =>
      apiFetch<PaginatedResult<MediaCardDTO>>(`/catalog/browse?${queryString}`, { signal }),
  });

  const resetFilters = () => {
    setQ('');
    setType(defaultType);
    setGenre('');
    setLanguage('');
    setCountry('');
    setYear('');
    setMinRating('');
    setSort(defaultSort);
    setPage(1);
    setSearchParams({});
  };

  const pageHeading =
    q.trim().length > 0
      ? `Search Results for "${q.trim()}"`
      : presetTitle
        ? presetTitle
        : genre
          ? `Genre: ${genre.replace(/-/g, ' ')}`
          : language
            ? `Language: ${language.toUpperCase()}`
            : country
              ? `Country: ${country.toUpperCase()}`
              : 'Explore Catalog';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white capitalize">
            {pageHeading}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#9CA3AF]">
            {data ? `${data.totalResults} titles available` : 'Filtering catalog...'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#29313D] bg-[#12151C] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:border-[#A3FF12]"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#A3FF12]" />
            Filters
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#29313D] bg-[#12151C] px-3 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Keyword</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Title or keyword..."
                  className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] pl-8 pr-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Type</label>
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value as 'ALL' | 'MOVIE' | 'TV');
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="ALL">All (Movies & Series)</option>
                <option value="MOVIE">Movies Only</option>
                <option value="TV">TV Series Only</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Genre</label>
              <select
                value={genre}
                onChange={(e) => {
                  setGenre(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="">All Genres</option>
                {(taxonomies?.genres ?? []).map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Language</label>
              <select
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="">All Languages</option>
                {(taxonomies?.languages ?? []).map((l) => (
                  <option key={l.id} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Country</label>
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="">All Countries</option>
                {(taxonomies?.countries ?? []).map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Release Year</label>
              <input
                type="number"
                min={1920}
                max={2030}
                placeholder="e.g. 2026"
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Min Rating</label>
              <select
                value={minRating}
                onChange={(e) => {
                  setMinRating(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="">Any Rating</option>
                <option value="8">8.0+ IMDb/TMDB</option>
                <option value="7">7.0+ IMDb/TMDB</option>
                <option value="6">6.0+ IMDb/TMDB</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#9CA3AF]">Sort By</label>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as 'popular' | 'latest' | 'top_rated' | 'trending');
                  setPage(1);
                }}
                className="h-9 w-full rounded-xl border border-[#29313D] bg-[#191D25] px-3 text-xs text-white focus:border-[#A3FF12] focus:outline-none"
              >
                <option value="popular">Popular</option>
                <option value="trending">Trending</option>
                <option value="latest">Latest Released</option>
                <option value="top_rated">Top Rated</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {isLoading ? (
        <RowSkeleton count={12} />
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-[#29313D] bg-[#12151C] py-16 px-6 text-center">
          <Film className="mx-auto h-10 w-10 text-[#9CA3AF] mb-3" />
          <h3 className="font-display text-lg font-bold text-white">No Titles Found</h3>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Try clearing one or more filters or searching with a broader title.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#A3FF12] px-5 py-2 text-xs font-bold text-[#080A0F]"
          >
            <Filter className="h-3.5 w-3.5" /> Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {data.items.map((item) => (
              <MediaCard key={`${item.mediaType}-${item.id}`} item={item} />
            ))}
          </div>

          {/* Pagination */}
          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-[#29313D] bg-[#191D25] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 hover:border-[#A3FF12]"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-[#9CA3AF]">
                Page <strong className="text-white">{page}</strong> of {data.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-[#29313D] bg-[#191D25] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40 hover:border-[#A3FF12]"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
