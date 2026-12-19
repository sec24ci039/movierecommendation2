import fs from 'node:fs';
import path from 'node:path';
import { prisma } from '../src/config/prisma.js';
import { ensureDatabaseReady, stopEmbeddedDatabase } from '../src/db/embeddedPg.js';
import { providerService } from '../src/services/provider.service.js';
import { hashPassword } from '../src/utils/crypto.js';

function writeArtworkSvg(
  slug: string,
  title: string,
  subtitle: string,
  accentA: string,
  accentB: string,
): { poster: string; backdrop: string } {
  const dir = path.resolve(process.cwd(), 'public/media/posters');
  fs.mkdirSync(dir, { recursive: true });

  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const posterSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 750">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#080A0F"/>
      <stop offset="55%" stop-color="${accentA}"/>
      <stop offset="100%" stop-color="#12151C"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="32%" r="55%">
      <stop offset="0%" stop-color="${accentB}" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#080A0F" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="500" height="750" fill="url(#bg)"/>
  <rect width="500" height="750" fill="url(#glow)"/>
  <circle cx="250" cy="260" r="110" fill="none" stroke="${accentB}" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="250" cy="260" r="70" fill="${accentB}" fill-opacity="0.14"/>
  <polygon points="234,230 286,260 234,290" fill="${accentB}"/>
  <rect x="34" y="42" width="108" height="30" rx="15" fill="#080A0F" fill-opacity="0.78" stroke="${accentB}" stroke-opacity="0.6"/>
  <text x="88" y="62" text-anchor="middle" fill="${accentB}" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="1.5">REELBAY</text>
  <text x="40" y="610" fill="#FFFFFF" font-family="Inter,Arial,sans-serif" font-size="34" font-weight="800">${safeTitle}</text>
  <text x="40" y="652" fill="#9CA3AF" font-family="Inter,Arial,sans-serif" font-size="18" font-weight="500">${safeSub}</text>
  <rect x="40" y="684" width="420" height="4" rx="2" fill="${accentB}" fill-opacity="0.65"/>
</svg>`;

  const backdropSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#080A0F"/>
      <stop offset="50%" stop-color="${accentA}"/>
      <stop offset="100%" stop-color="#080A0F"/>
    </linearGradient>
    <radialGradient id="glow" cx="68%" cy="40%" r="50%">
      <stop offset="0%" stop-color="${accentB}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#080A0F" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="720" fill="url(#bg)"/>
  <rect width="1280" height="720" fill="url(#glow)"/>
  <circle cx="880" cy="340" r="190" fill="none" stroke="${accentB}" stroke-opacity="0.22" stroke-width="2"/>
  <circle cx="880" cy="340" r="120" fill="${accentB}" fill-opacity="0.08"/>
  <text x="880" y="356" text-anchor="middle" fill="${accentB}" fill-opacity="0.4" font-family="Inter,Arial,sans-serif" font-size="64" font-weight="900" letter-spacing="6">REELBAY</text>
</svg>`;

  fs.writeFileSync(path.join(dir, `${slug}-poster.svg`), posterSvg, 'utf8');
  fs.writeFileSync(path.join(dir, `${slug}-backdrop.svg`), backdropSvg, 'utf8');

  return {
    poster: `/media/posters/${slug}-poster.svg`,
    backdrop: `/media/posters/${slug}-backdrop.svg`,
  };
}

async function main() {
  const { embedded } = await ensureDatabaseReady();

  // 1. Roles
  const [userRole, adminRole] = await Promise.all([
    prisma.role.upsert({
      where: { name: 'USER' },
      update: {},
      create: { name: 'USER', description: 'Standard streaming platform viewer' },
    }),
    prisma.role.upsert({
      where: { name: 'ADMIN' },
      update: {},
      create: { name: 'ADMIN', description: 'Platform administrator with full CMS and provider access' },
    }),
  ]);

  // 2. Demo Users
  const adminPasswordHash = await hashPassword('Admin@123456');
  const viewerPasswordHash = await hashPassword('Viewer@123456');

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@reelbay.local' },
    update: {},
    create: {
      email: 'admin@reelbay.local',
      username: 'reelbay_admin',
      displayName: 'ReelBay Admin',
      passwordHash: adminPasswordHash,
      roleId: adminRole.id,
      isEmailVerified: true,
      lastActiveAt: new Date(),
    },
  });

  await prisma.user.upsert({
    where: { email: 'viewer@reelbay.local' },
    update: {},
    create: {
      email: 'viewer@reelbay.local',
      username: 'reelbay_viewer',
      displayName: 'Alex Rivera',
      passwordHash: viewerPasswordHash,
      roleId: userRole.id,
      isEmailVerified: true,
      lastActiveAt: new Date(),
    },
  });

  // 3. Genres
  const genreList = [
    { tmdbId: 28, name: 'Action', slug: 'action' },
    { tmdbId: 12, name: 'Adventure', slug: 'adventure' },
    { tmdbId: 16, name: 'Animation', slug: 'animation' },
    { tmdbId: 35, name: 'Comedy', slug: 'comedy' },
    { tmdbId: 80, name: 'Crime', slug: 'crime' },
    { tmdbId: 99, name: 'Documentary', slug: 'documentary' },
    { tmdbId: 18, name: 'Drama', slug: 'drama' },
    { tmdbId: 10751, name: 'Family', slug: 'family' },
    { tmdbId: 14, name: 'Fantasy', slug: 'fantasy' },
    { tmdbId: 36, name: 'History', slug: 'history' },
    { tmdbId: 27, name: 'Horror', slug: 'horror' },
    { tmdbId: 9648, name: 'Mystery', slug: 'mystery' },
    { tmdbId: 10749, name: 'Romance', slug: 'romance' },
    { tmdbId: 878, name: 'Science Fiction', slug: 'science-fiction' },
    { tmdbId: 53, name: 'Thriller', slug: 'thriller' },
    { tmdbId: 10759, name: 'Action & Adventure', slug: 'action-adventure' },
    { tmdbId: 10765, name: 'Sci-Fi & Fantasy', slug: 'sci-fi-fantasy' },
  ];

  const genreMap = new Map<string, string>();
  for (const g of genreList) {
    const rec = await prisma.genre.upsert({
      where: { slug: g.slug },
      update: { name: g.name, tmdbId: g.tmdbId },
      create: g,
    });
    genreMap.set(g.slug, rec.id);
  }

  // 4. Languages & Countries
  const languages = [
    { code: 'en', name: 'English', nativeName: 'English', isFeatured: true },
    { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', isFeatured: true },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', isFeatured: true },
    { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', isFeatured: true },
    { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', isFeatured: true },
    { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', isFeatured: true },
    { code: 'ko', name: 'Korean', nativeName: '한국어', isFeatured: true },
    { code: 'ja', name: 'Japanese', nativeName: '日本語', isFeatured: true },
    { code: 'fr', name: 'French', nativeName: 'Français', isFeatured: false },
    { code: 'es', name: 'Spanish', nativeName: 'Español', isFeatured: false },
  ];
  for (const l of languages) {
    await prisma.language.upsert({
      where: { code: l.code },
      update: l,
      create: l,
    });
  }

  const countries = [
    { code: 'US', name: 'United States' },
    { code: 'IN', name: 'India' },
    { code: 'GB', name: 'United Kingdom' },
    { code: 'KR', name: 'South Korea' },
    { code: 'JP', name: 'Japan' },
    { code: 'CA', name: 'Canada' },
    { code: 'FR', name: 'France' },
    { code: 'DE', name: 'Germany' },
  ];
  for (const c of countries) {
    await prisma.country.upsert({
      where: { code: c.code },
      update: { name: c.name },
      create: c,
    });
  }

  // 5. Sync 30 Modular Streaming Providers
  await providerService.syncBuiltinProviders();

  // Enable and configure 4 providers for authorized local/CC0 demo streams
  const [mp4Provider, webmProvider, r2Provider, brokenTestProvider] = await Promise.all([
    prisma.streamingProvider.update({
      where: { key: 'reelbay-mp4-direct' },
      data: { isEnabled: true, isConfigured: true, healthStatus: 'CONFIGURED' },
    }),
    prisma.streamingProvider.update({
      where: { key: 'reelbay-webm-direct' },
      data: { isEnabled: true, isConfigured: true, healthStatus: 'CONFIGURED' },
    }),
    prisma.streamingProvider.update({
      where: { key: 'cdn-cloudflare-r2' },
      data: { isEnabled: true, isConfigured: true, healthStatus: 'CONFIGURED' },
    }),
    prisma.streamingProvider.update({
      where: { key: 'cdn-aws-cloudfront' },
      data: { isEnabled: true, isConfigured: true, healthStatus: 'UNKNOWN' },
    }),
  ]);

  // 6. Curated Movies (with authorized CC0 media on playable demos)
  const sampleCast = [
    { id: 101, name: 'Aria Vance', character: 'Commander Elena Voss', profilePath: null },
    { id: 102, name: 'Vikram Dev', character: 'Dr. Arjun Menon', profilePath: null },
    { id: 103, name: 'Kenji Sato', character: 'Navigator Hiro', profilePath: null },
    { id: 104, name: 'Maya Lin', character: 'Systems Lead Chen', profilePath: null },
  ];
  const sampleCrew = [
    { id: 201, name: 'Nolan Brooks', job: 'Director', department: 'Directing', profilePath: null },
    { id: 202, name: 'Priya Nair', job: 'Screenplay', department: 'Writing', profilePath: null },
  ];

  const seededMovies = [
    {
      slug: 'solar-horizon-2026',
      title: 'Solar Horizon',
      tagline: 'Beyond the heliosphere, silence speaks.',
      overview:
        'When an autonomous deep-space relay detects a rhythmic gravitational anomaly past Neptune, a three-person salvage crew races against solar radiation storms to recover the black box.',
      releaseDate: new Date('2026-08-14'),
      runtime: 132,
      tmdbVoteAverage: 8.6,
      tmdbVoteCount: 1420,
      popularity: 98.4,
      quality: '4K',
      originalLanguageCode: 'en',
      countryCode: 'US',
      isFeatured: true,
      isTrending: true,
      genres: ['science-fiction', 'thriller', 'adventure'],
      accentA: '#162836',
      accentB: '#A3FF12',
      playable: true,
    },
    {
      slug: 'chennai-expressway-2026',
      title: 'Chennai Expressway',
      tagline: 'One night. Four districts. Zero margin.',
      overview:
        'An ethical transit engineer uncovers a high-speed rail sabotage plot stretching from Chennai Central to the coastal corridor and must outmaneuver an entrenched syndicate before dawn.',
      releaseDate: new Date('2026-05-02'),
      runtime: 148,
      tmdbVoteAverage: 8.4,
      tmdbVoteCount: 980,
      popularity: 92.1,
      quality: 'HD',
      originalLanguageCode: 'ta',
      countryCode: 'IN',
      isFeatured: true,
      isTrending: true,
      genres: ['action', 'thriller', 'crime'],
      accentA: '#2A1D16',
      accentB: '#F59E0B',
      playable: true,
    },
    {
      slug: 'neon-monsoon-2025',
      title: 'Neon Monsoon',
      tagline: 'Every shadow hides an informant.',
      overview:
        'During Mumbai’s heaviest monsoon in fifty years, a suspended cyber-forensics specialist tracks a ghost ledger across flooded transit tunnels and rooftop server farms.',
      releaseDate: new Date('2025-11-21'),
      runtime: 139,
      tmdbVoteAverage: 8.1,
      tmdbVoteCount: 740,
      popularity: 85.0,
      quality: 'HD',
      originalLanguageCode: 'hi',
      countryCode: 'IN',
      isFeatured: false,
      isTrending: true,
      genres: ['crime', 'mystery', 'drama'],
      accentA: '#1E1633',
      accentB: '#38BDF8',
      playable: true,
    },
    {
      slug: 'kaveri-chronicles-2026',
      title: 'Kaveri Chronicles',
      tagline: 'Water remembers what history erased.',
      overview:
        'A documentary archivist restores century-old film reels in Thanjavur and discovers an uncredited musical score that reshapes a family’s legacy.',
      releaseDate: new Date('2026-02-19'),
      runtime: 126,
      tmdbVoteAverage: 8.3,
      tmdbVoteCount: 410,
      popularity: 79.4,
      quality: 'HD',
      originalLanguageCode: 'ta',
      countryCode: 'IN',
      isFeatured: false,
      isTrending: false,
      genres: ['drama', 'history'],
      accentA: '#142621',
      accentB: '#34D399',
      playable: false,
    },
    {
      slug: 'deccan-signal-2025',
      title: 'Deccan Signal',
      tagline: 'Frequency locked.',
      overview:
        'An amateur radio astronomer in Hyderabad intercepts a burst transmission echoing every forty minutes, drawing intelligence agencies to an abandoned observatory.',
      releaseDate: new Date('2025-09-10'),
      runtime: 134,
      tmdbVoteAverage: 7.9,
      tmdbVoteCount: 520,
      popularity: 76.2,
      quality: 'HD',
      originalLanguageCode: 'te',
      countryCode: 'IN',
      isFeatured: false,
      isTrending: true,
      genres: ['science-fiction', 'mystery'],
      accentA: '#26192C',
      accentB: '#E879F9',
      playable: false,
    },
    {
      slug: 'malabar-tide-2026',
      title: 'Malabar Tide',
      tagline: 'A harbour town keeps its own council.',
      overview:
        'When a lighthouse keeper vanishes off the Kochi coast, a marine investigator uncovers decades of maritime insurance intrigue.',
      releaseDate: new Date('2026-01-15'),
      runtime: 122,
      tmdbVoteAverage: 8.5,
      tmdbVoteCount: 615,
      popularity: 81.8,
      quality: 'HD',
      originalLanguageCode: 'ml',
      countryCode: 'IN',
      isFeatured: false,
      isTrending: true,
      genres: ['thriller', 'drama'],
      accentA: '#122229',
      accentB: '#22D3EE',
      playable: false,
    },
    {
      slug: 'western-ghats-2025',
      title: 'Western Ghats Echo',
      tagline: 'Above the mist line.',
      overview:
        'Forest rangers in Karnataka defend a wildlife corridor from illegal mining syndicates during an unprecedented dry season.',
      releaseDate: new Date('2025-12-05'),
      runtime: 141,
      tmdbVoteAverage: 8.2,
      tmdbVoteCount: 390,
      popularity: 74.5,
      quality: 'HD',
      originalLanguageCode: 'kn',
      countryCode: 'IN',
      isFeatured: false,
      isTrending: false,
      genres: ['action', 'adventure'],
      accentA: '#172617',
      accentB: '#A3FF12',
      playable: false,
    },
    {
      slug: 'botanical-bloom-cc0',
      title: 'Botanical Bloom (CC0 Reference Film)',
      tagline: 'Open-license reference stream with multi-server testing.',
      overview:
        'Public domain botanical study reel configured with primary MP4, secondary WebM, CDN mirror, and an intentionally broken test mirror for automated player recovery testing.',
      releaseDate: new Date('2026-03-01'),
      runtime: 1,
      tmdbVoteAverage: 9.0,
      tmdbVoteCount: 250,
      popularity: 95.0,
      quality: 'HD',
      originalLanguageCode: 'en',
      countryCode: 'US',
      isFeatured: true,
      isTrending: true,
      genres: ['documentary', 'family'],
      accentA: '#16281A',
      accentB: '#A3FF12',
      playable: true,
    },
  ];

  for (const m of seededMovies) {
    const art = writeArtworkSvg(m.slug, m.title, `${m.quality} • ${m.originalLanguageCode.toUpperCase()}`, m.accentA, m.accentB);
    const movie = await prisma.movie.upsert({
      where: { slug: m.slug },
      update: {
        title: m.title,
        posterPath: art.poster,
        backdropPath: art.backdrop,
        isFeatured: m.isFeatured,
        isTrending: m.isTrending,
      },
      create: {
        title: m.title,
        slug: m.slug,
        tagline: m.tagline,
        overview: m.overview,
        posterPath: art.poster,
        backdropPath: art.backdrop,
        releaseDate: m.releaseDate,
        runtime: m.runtime,
        tmdbVoteAverage: m.tmdbVoteAverage,
        tmdbVoteCount: m.tmdbVoteCount,
        popularity: m.popularity,
        quality: m.quality,
        originalLanguageCode: m.originalLanguageCode,
        countryCode: m.countryCode,
        isFeatured: m.isFeatured,
        isTrending: m.isTrending,
        castJson: sampleCast,
        crewJson: sampleCrew,
        genres: {
          create: m.genres
            .map((slug) => genreMap.get(slug))
            .filter((id): id is string => Boolean(id))
            .map((genreId) => ({ genreId })),
        },
      },
    });

    if (m.playable) {
      const existingCount = await prisma.streamingSource.count({ where: { movieId: movie.id } });
      if (existingCount === 0) {
        await prisma.streamingSource.create({
          data: {
            providerId: mp4Provider.id,
            movieId: movie.id,
            label: 'Server 1 • Primary MP4',
            sourceType: 'MP4',
            mediaUrl: '/media/sample-cc0.mp4',
            quality: '1080p',
            languageCode: m.originalLanguageCode,
            isPrimary: true,
            isEnabled: true,
            verificationState: 'CONFIGURED',
            subtitles: {
              create: [
                {
                  movieId: movie.id,
                  languageCode: 'en',
                  label: 'English (CC)',
                  format: 'VTT',
                  url: '/media/subtitles-en.vtt',
                  isDefault: true,
                },
                {
                  movieId: movie.id,
                  languageCode: 'ta',
                  label: 'Tamil',
                  format: 'VTT',
                  url: '/media/subtitles-ta.vtt',
                  isDefault: false,
                },
              ],
            },
          },
        });

        await prisma.streamingSource.create({
          data: {
            providerId: webmProvider.id,
            movieId: movie.id,
            label: 'Server 2 • WebM VP9',
            sourceType: 'WEBM',
            mediaUrl: '/media/sample-cc0.webm',
            quality: '720p',
            languageCode: m.originalLanguageCode,
            isPrimary: false,
            isEnabled: true,
            verificationState: 'CONFIGURED',
          },
        });

        await prisma.streamingSource.create({
          data: {
            providerId: r2Provider.id,
            movieId: movie.id,
            label: 'Server 3 • R2 Edge Mirror',
            sourceType: 'MP4',
            mediaUrl: '/media/sample-cc0.mp4',
            quality: '1080p',
            languageCode: 'en',
            isPrimary: false,
            isEnabled: true,
            verificationState: 'CONFIGURED',
          },
        });

        // Broken test mirror for failed playback recovery testing on Botanical Bloom
        if (m.slug === 'botanical-bloom-cc0') {
          await prisma.streamingSource.create({
            data: {
              providerId: brokenTestProvider.id,
              movieId: movie.id,
              label: 'Server 4 • Offline Recovery Test',
              sourceType: 'MP4',
              mediaUrl: '/media/does-not-exist-404.mp4',
              quality: '1080p',
              languageCode: 'en',
              isPrimary: false,
              isEnabled: true,
              verificationState: 'UNKNOWN',
            },
          });
        }
      }
    }
  }

  // 7. Curated TV Series with Multi-Season Episodes
  const seededSeries = [
    {
      slug: 'quantum-bay-series',
      title: 'Quantum Bay',
      tagline: 'Every timeline leaves a trace.',
      overview:
        'A coastal research station running sub-oceanic fiber arrays begins receiving telemetry from twenty-four hours in the future.',
      firstAirDate: new Date('2025-10-12'),
      episodeRuntime: 46,
      tmdbVoteAverage: 8.8,
      tmdbVoteCount: 1150,
      popularity: 96.5,
      quality: '4K',
      originalLanguageCode: 'en',
      countryCode: 'US',
      isFeatured: true,
      isTrending: true,
      genres: ['sci-fi-fantasy', 'mystery', 'drama'],
      accentA: '#131D2D',
      accentB: '#A3FF12',
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodes: [
            { episodeNumber: 1, title: 'Echoes at Depth', overview: 'Anomalous packets appear on the Pacific trunk cable.', runtime: 48 },
            { episodeNumber: 2, title: 'Zero Latency', overview: 'The station crew isolates the temporal drift.', runtime: 45 },
            { episodeNumber: 3, title: 'Tidal Lock', overview: 'A storm forces a manual dive to node seven.', runtime: 47 },
          ],
        },
        {
          seasonNumber: 2,
          name: 'Season 2',
          episodes: [
            { episodeNumber: 1, title: 'Surface Breach', overview: 'New oversight arrives at Quantum Bay.', runtime: 50 },
            { episodeNumber: 2, title: 'Harmonic Drift', overview: 'Two signals collide across separate continents.', runtime: 49 },
          ],
        },
      ],
    },
    {
      slug: 'seoul-nocturne-kdrama',
      title: 'Seoul Nocturne',
      tagline: 'After midnight, the city rewrites its rules.',
      overview:
        'A night-shift prosecutor and an investigative sound engineer decode encrypted broadcasts across Seoul’s underground jazz clubs.',
      firstAirDate: new Date('2026-01-20'),
      episodeRuntime: 58,
      tmdbVoteAverage: 8.7,
      tmdbVoteCount: 890,
      popularity: 91.0,
      quality: 'HD',
      originalLanguageCode: 'ko',
      countryCode: 'KR',
      isFeatured: true,
      isTrending: true,
      genres: ['crime', 'thriller', 'drama'],
      accentA: '#23152A',
      accentB: '#F472B6',
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodes: [
            { episodeNumber: 1, title: 'First Vinyl', overview: 'A cassette surfaces in Jongno.', runtime: 58 },
            { episodeNumber: 2, title: 'Static Bridge', overview: 'The Han River relay goes dark.', runtime: 56 },
          ],
        },
      ],
    },
    {
      slug: 'astral-blade-anime',
      title: 'Astral Blade: Zero',
      tagline: 'Forge the sky.',
      overview:
        'In a floating orbital archipelago, young sky-smiths pilot resonance gliders to defend solar harvesters from rogue automatons.',
      firstAirDate: new Date('2026-04-04'),
      episodeRuntime: 24,
      tmdbVoteAverage: 8.9,
      tmdbVoteCount: 1620,
      popularity: 94.2,
      quality: 'HD',
      originalLanguageCode: 'ja',
      countryCode: 'JP',
      isFeatured: false,
      isTrending: true,
      genres: ['animation', 'action-adventure', 'sci-fi-fantasy'],
      accentA: '#171C33',
      accentB: '#60A5FA',
      seasons: [
        {
          seasonNumber: 1,
          name: 'Season 1',
          episodes: [
            { episodeNumber: 1, title: 'Ignition Wing', overview: 'A rookie pilot clears the upper cloud wall.', runtime: 24 },
            { episodeNumber: 2, title: 'Core Resonance', overview: 'The forge awakens.', runtime: 24 },
          ],
        },
      ],
    },
  ];

  for (const s of seededSeries) {
    const art = writeArtworkSvg(s.slug, s.title, `SERIES • ${s.originalLanguageCode.toUpperCase()}`, s.accentA, s.accentB);
    const totalEps = s.seasons.reduce((acc, sn) => acc + sn.episodes.length, 0);
    const series = await prisma.tVSeries.upsert({
      where: { slug: s.slug },
      update: {
        title: s.title,
        posterPath: art.poster,
        backdropPath: art.backdrop,
        numberOfSeasons: s.seasons.length,
        numberOfEpisodes: totalEps,
      },
      create: {
        title: s.title,
        slug: s.slug,
        tagline: s.tagline,
        overview: s.overview,
        posterPath: art.poster,
        backdropPath: art.backdrop,
        firstAirDate: s.firstAirDate,
        numberOfSeasons: s.seasons.length,
        numberOfEpisodes: totalEps,
        episodeRuntime: s.episodeRuntime,
        tmdbVoteAverage: s.tmdbVoteAverage,
        tmdbVoteCount: s.tmdbVoteCount,
        popularity: s.popularity,
        quality: s.quality,
        originalLanguageCode: s.originalLanguageCode,
        countryCode: s.countryCode,
        isFeatured: s.isFeatured,
        isTrending: s.isTrending,
        castJson: sampleCast,
        crewJson: sampleCrew,
        genres: {
          create: s.genres
            .map((slug) => genreMap.get(slug))
            .filter((id): id is string => Boolean(id))
            .map((genreId) => ({ genreId })),
        },
      },
    });

    for (const sn of s.seasons) {
      const season = await prisma.season.upsert({
        where: {
          tvSeriesId_seasonNumber: { tvSeriesId: series.id, seasonNumber: sn.seasonNumber },
        },
        update: { episodeCount: sn.episodes.length },
        create: {
          tvSeriesId: series.id,
          seasonNumber: sn.seasonNumber,
          name: sn.name,
          posterPath: art.poster,
          episodeCount: sn.episodes.length,
        },
      });

      for (const ep of sn.episodes) {
        const episode = await prisma.episode.upsert({
          where: {
            seasonId_episodeNumber: { seasonId: season.id, episodeNumber: ep.episodeNumber },
          },
          update: { title: ep.title, stillPath: art.backdrop },
          create: {
            tvSeriesId: series.id,
            seasonId: season.id,
            seasonNumber: sn.seasonNumber,
            episodeNumber: ep.episodeNumber,
            title: ep.title,
            overview: ep.overview,
            stillPath: art.backdrop,
            runtime: ep.runtime,
            airDate: s.firstAirDate,
          },
        });

        const epSources = await prisma.streamingSource.count({ where: { episodeId: episode.id } });
        if (epSources === 0) {
          await prisma.streamingSource.create({
            data: {
              providerId: mp4Provider.id,
              episodeId: episode.id,
              label: 'Server 1 • Primary MP4',
              sourceType: 'MP4',
              mediaUrl: '/media/sample-cc0.mp4',
              quality: '1080p',
              languageCode: s.originalLanguageCode,
              isPrimary: true,
              isEnabled: true,
              verificationState: 'CONFIGURED',
              subtitles: {
                create: [
                  {
                    episodeId: episode.id,
                    languageCode: 'en',
                    label: 'English (CC)',
                    format: 'VTT',
                    url: '/media/subtitles-en.vtt',
                    isDefault: true,
                  },
                ],
              },
            },
          });

          await prisma.streamingSource.create({
            data: {
              providerId: webmProvider.id,
              episodeId: episode.id,
              label: 'Server 2 • WebM VP9',
              sourceType: 'WEBM',
              mediaUrl: '/media/sample-cc0.webm',
              quality: '720p',
              languageCode: s.originalLanguageCode,
              isPrimary: false,
              isEnabled: true,
              verificationState: 'CONFIGURED',
            },
          });
        }
      }
    }
  }

  // 8. Default Application Settings
  await prisma.applicationSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      siteName: 'ReelBay',
      themeAccent: '#A3FF12',
      defaultLanguage: 'en',
      maintenanceMode: false,
      homepageSectionsJson: [
        'hero',
        'continue_watching',
        'trending',
        'top10',
        'latest_releases',
        'tamil_cinema',
        'popular_series',
        'korean_dramas',
        'anime',
        'recommended',
      ],
    },
  });

  // 9. Initial Admin Log
  const logCount = await prisma.adminLog.count();
  if (logCount === 0) {
    await prisma.adminLog.create({
      data: {
        adminUserId: adminUser.id,
        action: 'SEED_DATABASE',
        entityType: 'SYSTEM',
        detailsJson: { providersSynced: 30, embeddedPg: embedded },
      },
    });
  }

  console.log('ReelBay seed completed successfully.');
  await prisma.$disconnect();
  await stopEmbeddedDatabase();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await prisma.$disconnect().catch(() => undefined);
  await stopEmbeddedDatabase().catch(() => undefined);
  process.exit(1);
});
