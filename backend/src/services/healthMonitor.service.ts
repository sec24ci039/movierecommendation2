import fs from 'node:fs';
import path from 'node:path';
import type { HealthStatus, SourceMediaType } from '@reelbay/shared';
import { prisma } from '../config/prisma.js';
import { providerRegistry } from '../providers/registry.js';
import { logger } from '../utils/logger.js';

let sweepTimer: NodeJS.Timeout | null = null;

export interface HealthSweepResult {
  checkedAt: string;
  totalSources: number;
  verified: number;
  failed: number;
  skippedIframes: number;
}

export const healthMonitorService = {
  async runProviderHealthSweep(): Promise<HealthSweepResult> {
    const sources = await prisma.streamingSource.findMany({
      where: { isEnabled: true },
      include: { provider: true },
    });

    let verified = 0;
    let failed = 0;
    let skippedIframes = 0;

    for (const src of sources) {
      if (src.sourceType === 'IFRAME') {
        skippedIframes += 1;
        continue;
      }

      let nextState: HealthStatus = 'CONFIGURED';
      let lastError: string | null = null;

      if (src.mediaUrl.startsWith('/media/')) {
        const relPath = src.mediaUrl.replace(/^\/media\//, '');
        const filePath = path.resolve(process.cwd(), 'public/media', relPath);
        if (fs.existsSync(filePath)) {
          nextState = 'VERIFIED';
          verified += 1;
        } else {
          nextState = 'FAILED';
          lastError = `Local media asset missing: ${src.mediaUrl}`;
          failed += 1;
        }
      } else {
        const adapter = providerRegistry.getAdapter(src.provider.key);
        const probe = await adapter.probeSource(src.mediaUrl, src.sourceType as SourceMediaType);
        nextState = probe.verificationState;
        lastError = probe.error ?? null;
        if (nextState === 'VERIFIED') verified += 1;
        else if (nextState === 'FAILED') failed += 1;
      }

      await prisma.streamingSource.update({
        where: { id: src.id },
        data: {
          verificationState: nextState,
          lastVerifiedAt: nextState === 'VERIFIED' ? new Date() : src.lastVerifiedAt,
          lastError,
        },
      });

      await prisma.streamingProvider.update({
        where: { id: src.providerId },
        data: {
          healthStatus: nextState,
          lastCheckedAt: new Date(),
          lastError,
        },
      });
    }

    const result: HealthSweepResult = {
      checkedAt: new Date().toISOString(),
      totalSources: sources.length,
      verified,
      failed,
      skippedIframes,
    };

    logger.info('Completed provider health sweep', result as unknown as Record<string, unknown>);
    return result;
  },

  startBackgroundMonitor(intervalMs = 15 * 60 * 1000) {
    if (sweepTimer) return;
    sweepTimer = setInterval(() => {
      void this.runProviderHealthSweep().catch((err) => {
        logger.warn('Background health sweep failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
    }, intervalMs);
    sweepTimer.unref();
  },

  stopBackgroundMonitor() {
    if (sweepTimer) {
      clearInterval(sweepTimer);
      sweepTimer = null;
    }
  },
};
