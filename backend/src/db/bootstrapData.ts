import { prisma } from '../config/prisma.js';
import { hashPassword } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

const DEFAULT_GENRES = [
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

const DEFAULT_LANGUAGES = [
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

const DEFAULT_COUNTRIES = [
  { code: 'US', name: 'United States' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'KR', name: 'South Korea' },
  { code: 'JP', name: 'Japan' },
  { code: 'CA', name: 'Canada' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
];

export async function ensureBootstrapData(): Promise<void> {
  await prisma.role.upsert({
    where: { name: 'USER' },
    update: {},
    create: { name: 'USER', description: 'Standard streaming platform viewer' },
  });
  const adminRole = await prisma.role.upsert({
    where: { name: 'ADMIN' },
    update: {},
    create: { name: 'ADMIN', description: 'Platform administrator with full CMS and provider access' },
  });

  const existingGenres = await prisma.genre.count();
  if (existingGenres === 0) {
    for (const g of DEFAULT_GENRES) {
      await prisma.genre.upsert({
        where: { slug: g.slug },
        update: {},
        create: g,
      });
    }
  }

  const existingLangs = await prisma.language.count();
  if (existingLangs === 0) {
    for (const l of DEFAULT_LANGUAGES) {
      await prisma.language.upsert({
        where: { code: l.code },
        update: {},
        create: l,
      });
    }
  }

  const existingCountries = await prisma.country.count();
  if (existingCountries === 0) {
    for (const c of DEFAULT_COUNTRIES) {
      await prisma.country.upsert({
        where: { code: c.code },
        update: {},
        create: c,
      });
    }
  }

  await prisma.applicationSetting.upsert({
    where: { key: 'default' },
    update: {},
    create: {
      key: 'default',
      siteName: 'ReelBay',
      themeAccent: '#A3FF12',
      defaultLanguage: 'en',
      maintenanceMode: false,
    },
  });

  const adminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existingAdmin) {
      const passwordHash = await hashPassword(adminPassword);
      await prisma.user.create({
        data: {
          email: adminEmail,
          username: adminEmail.split('@')[0].replace(/[^a-z0-9_]/g, '_') || 'reelbay_admin',
          displayName: 'ReelBay Admin',
          passwordHash,
          roleId: adminRole.id,
          isEmailVerified: true,
        },
      });
      logger.info('Bootstrapped initial production admin account', { email: adminEmail });
    }
  }
}
