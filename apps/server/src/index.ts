import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { createDb } from './db.ts';

const port = Number(process.env.PORT ?? 8787);
const dbFile = process.env.ASTER_DB ?? './data/aster.db';
const secret = process.env.ASTER_SECRET ?? 'aster-isle-dev-secret-change-me';
const origin = process.env.ASTER_ORIGIN ?? '*';

if (secret === 'aster-isle-dev-secret-change-me') {
  console.warn('[aster] 正在使用开发密钥，生产环境请设置 ASTER_SECRET');
}

const db = createDb(dbFile);
const app = createApp({ db, secret, origin });

serve({ fetch: app.fetch, port, hostname: process.env.HOST ?? '127.0.0.1' }, (info) => {
  console.log(`[aster] 星空服务已启动 http://127.0.0.1:${info.port}  db=${dbFile}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    try {
      db.close();
    } catch {
      /* ignore */
    }
    process.exit(0);
  });
}
