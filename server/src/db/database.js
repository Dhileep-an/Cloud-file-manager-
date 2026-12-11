import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { config } from '../config.js';

let dbInstance = null;

export function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = new Database(config.dbPath);

  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      quota_bytes INTEGER NOT NULL DEFAULT 16106127360,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      parent_id TEXT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('folder', 'file')),
      mime_type TEXT NULL,
      extension TEXT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      storage_key TEXT NULL,
      is_starred INTEGER NOT NULL DEFAULT 0,
      is_trashed INTEGER NOT NULL DEFAULT 0,
      trashed_at TEXT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_accessed_at TEXT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_items_user_parent ON items(user_id, parent_id, is_trashed);
    CREATE INDEX IF NOT EXISTS idx_items_user_starred ON items(user_id, is_starred, is_trashed);
    CREATE INDEX IF NOT EXISTS idx_items_user_updated ON items(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      permission TEXT NOT NULL CHECK(permission IN ('viewer', 'editor')),
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  dbInstance = db;
  return dbInstance;
}
