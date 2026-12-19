import { createApp } from './app.js';
import { cache } from './config/cache.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { ensureBootstrapData } from './db/bootstrapData.js';
import { ensureDatabaseReady, stopEmbeddedDatabase } from './db/embeddedPg.js';
import { healthMonitorService } from './services/healthMonitor.service.js';
import { providerService } from './services/provider.service.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await ensureDatabaseReady();
  await ensureBootstrapData();
  await providerService.syncBuiltinProviders();
  if (env.NODE_ENV !== 'test') {
    healthMonitorService.startBackgroundMonitor();
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info('ReelBay backend API listening', {
      port: env.PORT,
      prefix: env.API_PREFIX,
      env: env.NODE_ENV,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down ReelBay backend', { signal });
    healthMonitorService.stopBackgroundMonitor();
    server.close(async () => {
      await prisma.$disconnect().catch(() => undefined);
      await cache.close().catch(() => undefined);
      await stopEmbeddedDatabase().catch(() => undefined);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start ReelBay backend', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
