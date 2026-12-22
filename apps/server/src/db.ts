import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';

// node:sqlite 是 Node 22.5+ 的前缀型内置模块，Vite 5 / Vitest 2 的静态分析尚未收录它；
// 通过 createRequire 按原生模块加载，可同时兼容 esbuild 打包与 Vitest 运行。
const nativeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nativeRequire('node:sqlite') as typeof import('node:sqlite');

export type Db = DatabaseSyncType;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  mood INTEGER NOT NULL CHECK (mood BETWEEN 0 AND 4),
  happened_at TEXT NOT NULL,
  share_token TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_memories_user_time ON memories(user_id, happened_at DESC);
CREATE INDEX IF NOT EXISTS idx_memories_share ON memories(share_token);
`;

/** 打开（或创建）SQLite 数据库并确保表结构存在。 */
export function createDb(file: string): Db {
  if (file !== ':memory:') {
    mkdirSync(dirname(file), { recursive: true });
  }
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}
