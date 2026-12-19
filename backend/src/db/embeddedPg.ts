import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { logger } from '../utils/logger.js';

let activeServer: PGLiteSocketServer | null = null;
let activeDb: PGlite | null = null;

function isPortOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(500);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

function findAvailablePort(startPort = 5432): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      resolve(findAvailablePort(startPort + 1));
    });
    server.listen(startPort, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : startPort;
      server.close(() => resolve(port));
    });
    setTimeout(() => reject(new Error('Port discovery timed out')), 3000);
  });
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (!inSingleQuote && !inDoubleQuote && ch === '-' && next === '-') {
      const newline = sql.indexOf('\n', i);
      if (newline === -1) break;
      i = newline;
      continue;
    }

    if (ch === "'" && !inDoubleQuote) {
      inSingleQuote = !inSingleQuote;
    } else if (ch === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
    }

    if (ch === ';' && !inSingleQuote && !inDoubleQuote) {
      const trimmed = current.trim();
      if (trimmed.length > 0) statements.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail.length > 0) statements.push(tail);
  return statements;
}

export async function ensureDatabaseReady(options?: {
  inMemory?: boolean;
  forceEmbedded?: boolean;
}): Promise<{ embedded: boolean; databaseUrl: string }> {
  const currentUrl = process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:5432/reelbay?schema=public';
  const forceEmbedded = options?.forceEmbedded ?? process.env.USE_EMBEDDED_PG === 'true';

  if (!forceEmbedded && process.env.NODE_ENV === 'production') {
    return { embedded: false, databaseUrl: currentUrl };
  }

  let host = '127.0.0.1';
  let port = 5432;
  try {
    const parsed = new URL(currentUrl);
    host = parsed.hostname || '127.0.0.1';
    port = Number(parsed.port || 5432);
  } catch {
    // ignore
  }

  if (!forceEmbedded && !options?.inMemory) {
    const reachable = await isPortOpen(host, port);
    if (reachable) {
      return { embedded: false, databaseUrl: currentUrl };
    }
  }

  if (activeServer) {
    return {
      embedded: true,
      databaseUrl: process.env.DATABASE_URL ?? currentUrl,
    };
  }

  const dataDir = options?.inMemory
    ? undefined
    : path.resolve(process.cwd(), '.pglite-data');
  if (dataDir) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const db = new PGlite(dataDir);
  await db.waitReady;

  // Apply initial migration if schema has not been initialized
  const existing = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'roles') AS exists;`,
  );

  if (!existing.rows[0]?.exists) {
    const migrationPath = path.resolve(
      process.cwd(),
      'prisma/migrations/0001_init/migration.sql',
    );
    const fallbackPath = path.resolve(
      process.cwd(),
      'backend/prisma/migrations/0001_init/migration.sql',
    );
    const sqlFile = fs.existsSync(migrationPath) ? migrationPath : fallbackPath;
    const rawSql = fs.readFileSync(sqlFile, 'utf8');
    const statements = splitSqlStatements(rawSql);
    for (const stmt of statements) {
      await db.exec(stmt);
    }
    logger.info('Initialized embedded PostgreSQL schema from 0001_init migration');
  }

  const nextLevelExists = await db.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'viewer_profiles') AS exists;`,
  );

  if (!nextLevelExists.rows[0]?.exists) {
    const m2Path = path.resolve(
      process.cwd(),
      'prisma/migrations/0002_next_level/migration.sql',
    );
    const m2Fallback = path.resolve(
      process.cwd(),
      'backend/prisma/migrations/0002_next_level/migration.sql',
    );
    const sqlFile2 = fs.existsSync(m2Path) ? m2Path : m2Fallback;
    if (fs.existsSync(sqlFile2)) {
      await db.exec(fs.readFileSync(sqlFile2, 'utf8'));
      logger.info('Applied 0002_next_level embedded PostgreSQL migration');
    }
  }

  const freePort = await findAvailablePort(options?.inMemory ? 55432 : 5432);
  const server = new PGLiteSocketServer({
    db,
    host: '127.0.0.1',
    port: freePort,
  });
  await server.start();

  const embeddedUrl = `postgresql://postgres:postgres@127.0.0.1:${freePort}/postgres?schema=public&sslmode=disable&connection_limit=1&pool_timeout=30`;
  process.env.DATABASE_URL = embeddedUrl;
  activeDb = db;
  activeServer = server;
  logger.info('Embedded PostgreSQL socket server started', { port: freePort, inMemory: Boolean(options?.inMemory) });

  return { embedded: true, databaseUrl: embeddedUrl };
}

export async function stopEmbeddedDatabase(): Promise<void> {
  if (activeServer) {
    await activeServer.stop();
    activeServer = null;
  }
  if (activeDb) {
    await activeDb.close();
    activeDb = null;
  }
}
