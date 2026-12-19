import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { cache } from '../src/config/cache.js';
import { prisma } from '../src/config/prisma.js';
import { ensureDatabaseReady, stopEmbeddedDatabase } from '../src/db/embeddedPg.js';
import { providerService } from '../src/services/provider.service.js';
import { hashPassword } from '../src/utils/crypto.js';

const app = createApp();

let adminToken = '';
let viewerToken = '';
let seededMovieId = '';
let seededSeriesId = '';
let seededEpisodeId = '';
let unconfiguredProviderId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await ensureDatabaseReady({ inMemory: true, forceEmbedded: true });
  await providerService.syncBuiltinProviders();

  const [userRole, adminRole] = await Promise.all([
    prisma.role.upsert({ where: { name: 'USER' }, update: {}, create: { name: 'USER' } }),
    prisma.role.upsert({ where: { name: 'ADMIN' }, update: {}, create: { name: 'ADMIN' } }),
  ]);

  const adminPass = await hashPassword('Admin@123456');
  await prisma.user.create({
    data: {
      email: 'admin@test.local',
      username: 'test_admin',
      displayName: 'Test Admin',
      passwordHash: adminPass,
      roleId: adminRole.id,
      isEmailVerified: true,
    },
  });

  const mp4Provider = await prisma.streamingProvider.update({
    where: { key: 'reelbay-mp4-direct' },
    data: { isEnabled: true, isConfigured: true, healthStatus: 'CONFIGURED' },
  });

  const unconfigured = await prisma.streamingProvider.findUniqueOrThrow({
    where: { key: 'cdn-bunny-stream' },
  });
  unconfiguredProviderId = unconfigured.id;

  const movie = await prisma.movie.create({
    data: {
      title: 'Solar Horizon Test',
      slug: 'solar-horizon-test',
      overview: 'Deep space test film',
      quality: '4K',
      originalLanguageCode: null,
      isFeatured: true,
      isTrending: true,
      streamingSources: {
        create: {
          providerId: mp4Provider.id,
          label: 'Primary MP4',
          sourceType: 'MP4',
          mediaUrl: '/media/sample-cc0.mp4',
          quality: '1080p',
          languageCode: 'en',
          isPrimary: true,
          isEnabled: true,
          verificationState: 'CONFIGURED',
        },
      },
    },
  });
  seededMovieId = movie.id;

  const series = await prisma.tVSeries.create({
    data: {
      title: 'Quantum Bay Test',
      slug: 'quantum-bay-test',
      numberOfSeasons: 1,
      numberOfEpisodes: 1,
    },
  });
  seededSeriesId = series.id;

  const season = await prisma.season.create({
    data: { tvSeriesId: series.id, seasonNumber: 1, name: 'Season 1', episodeCount: 1 },
  });
  const episode = await prisma.episode.create({
    data: {
      tvSeriesId: series.id,
      seasonId: season.id,
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'Pilot',
    },
  });
  seededEpisodeId = episode.id;

  // Ensure default user role exists for registration tests
  expect(userRole.name).toBe('USER');
});

afterAll(async () => {
  await prisma.$disconnect().catch(() => undefined);
  await cache.close().catch(() => undefined);
  await stopEmbeddedDatabase().catch(() => undefined);
});

describe('ReelBay Backend API Integration', () => {
  it('GET /api/v1/health returns ok with connected database', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
  });

  it('registers, logs in, refreshes session, and rejects admin routes for viewer', async () => {
    const regRes = await request(app).post('/api/v1/auth/register').send({
      email: 'viewer@test.local',
      username: 'viewer_one',
      password: 'Password123!',
      displayName: 'Viewer One',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.role).toBe('USER');
    viewerToken = regRes.body.accessToken;

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: regRes.body.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();

    const adminDenied = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(adminDenied.status).toBe(403);
  });

  it('logs in admin and accesses protected dashboard stats', async () => {
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      identifier: 'admin@test.local',
      password: 'Admin@123456',
    });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.accessToken;

    const statsRes = await request(app)
      .get('/api/v1/admin/stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.totals.providers).toBeGreaterThanOrEqual(28);
  });

  it('serves catalog home, search browse, and movie/TV details', async () => {
    const homeRes = await request(app).get('/api/v1/catalog/home');
    expect(homeRes.status).toBe(200);
    expect(homeRes.body.hero.length).toBeGreaterThan(0);

    const searchRes = await request(app).get('/api/v1/catalog/browse?q=Solar');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.some((i: { title: string }) => i.title.includes('Solar'))).toBe(true);

    const movieRes = await request(app).get(`/api/v1/catalog/movies/${seededMovieId}`);
    expect(movieRes.status).toBe(200);
    expect(movieRes.body.movie.streamingSources).toHaveLength(1);

    const tvRes = await request(app).get(`/api/v1/catalog/tv/${seededSeriesId}/season/1?episode=1`);
    expect(tvRes.status).toBe(200);
    expect(tvRes.body.currentEpisode.id).toBe(seededEpisodeId);
    expect(tvRes.body.streamingSources).toHaveLength(0);
  });

  it('persists watchlist and watch progress for authenticated user', async () => {
    const toggleRes = await request(app)
      .post('/api/v1/user/watchlist/toggle')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        mediaType: 'MOVIE',
        movieId: seededMovieId,
        titleSnapshot: 'Solar Horizon Test',
      });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.saved).toBe(true);

    const listRes = await request(app)
      .get('/api/v1/user/watchlist')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);

    const progRes = await request(app)
      .post('/api/v1/user/progress')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        mediaType: 'MOVIE',
        movieId: seededMovieId,
        titleSnapshot: 'Solar Horizon Test',
        positionSeconds: 42,
        durationSeconds: 300,
      });
    expect(progRes.status).toBe(200);

    const cwRes = await request(app)
      .get('/api/v1/user/continue-watching')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(cwRes.status).toBe(200);
    expect(cwRes.body.items[0].positionSeconds).toBe(42);
  });

  it('enforces honest iframe verification and admin source attachment', async () => {
    const attachRes = await request(app)
      .post('/api/v1/admin/sources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        providerId: unconfiguredProviderId,
        movieId: seededMovieId,
        label: 'Official Vimeo Embed',
        sourceType: 'IFRAME',
        mediaUrl: 'https://player.vimeo.com/video/123456',
        quality: '1080p',
        languageCode: 'en',
      });
    expect(attachRes.status).toBe(201);
    const iframeSourceId = attachRes.body.source.id as string;

    // Attempting to mark an IFRAME source VERIFIED must remain UNKNOWN
    const telRes = await request(app).post('/api/v1/player/telemetry').send({
      sourceId: iframeSourceId,
      status: 'VERIFIED',
    });
    expect(telRes.status).toBe(200);
    expect(telRes.body.source.verificationState).toBe('UNKNOWN');

    const sourcesRes = await request(app).get(`/api/v1/player/sources/movie/${seededMovieId}`);
    expect(sourcesRes.status).toBe(200);
    expect(sourcesRes.body.sources).toHaveLength(2);
  });

  it('supports viewer profiles, calendar feed, reviews, media upload, and provider health sweep', async () => {
    const calRes = await request(app).get('/api/v1/catalog/calendar');
    expect(calRes.status).toBe(200);
    expect(Array.isArray(calRes.body.upcomingMovies)).toBe(true);

    const profilesRes = await request(app)
      .get('/api/v1/user/profiles')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(profilesRes.status).toBe(200);
    expect(profilesRes.body.profiles.length).toBeGreaterThanOrEqual(1);

    const kidsRes = await request(app)
      .post('/api/v1/user/profiles')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Kids Corner', isKids: true });
    expect(kidsRes.status).toBe(201);
    expect(kidsRes.body.profile.isKids).toBe(true);

    const reviewRes = await request(app)
      .post('/api/v1/catalog/reviews')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        mediaType: 'TV',
        targetId: seededSeriesId,
        content: 'Great sci-fi premiere!',
        score: 9,
      });
    expect(reviewRes.status).toBe(201);

    const uploadRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('Content-Type', 'application/octet-stream')
      .set('x-file-name', 'test-captions.vtt')
      .send(Buffer.from('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello ReelBay\n'));
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.url).toMatch(/^\/media\/uploads\/test-captions-/);

    const sweepRes = await request(app)
      .post('/api/v1/admin/providers/health-sweep')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sweepRes.status).toBe(200);
    expect(sweepRes.body.totalSources).toBeGreaterThanOrEqual(2);
    expect(sweepRes.body.skippedIframes).toBeGreaterThanOrEqual(1);
  });
});
