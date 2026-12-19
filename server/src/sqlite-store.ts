import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { Store, User } from "./store.ts";

// shortcut: no versioned migrations, tables are created if missing; add a migration runner before the first schema change.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS logins (id TEXT PRIMARY KEY, data TEXT NOT NULL, expires_at INTEGER NOT NULL);
`;

export function sqliteStore(path: string): Store {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);

  return {
    async upsertUser(u) {
      return db
        .prepare("INSERT INTO users (sub, email, name) VALUES (?, ?, ?) ON CONFLICT(sub) DO UPDATE SET email = excluded.email, name = excluded.name RETURNING id, sub, email, name")
        .get(u.sub, u.email, u.name) as User;
    },
    async createSession(userId, expiresAt) {
      const id = randomBytes(32).toString("base64url");
      db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(Date.now());
      db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expiresAt);
      return id;
    },
    async userForSession(id, now) {
      return db
        .prepare("SELECT u.id, u.sub, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?")
        .get(id, now) as User | undefined;
    },
    async deleteSession(id) {
      db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
    },
    async createLogin(data, expiresAt) {
      const id = randomBytes(32).toString("base64url");
      db.prepare("DELETE FROM logins WHERE expires_at < ?").run(Date.now());
      db.prepare("INSERT INTO logins (id, data, expires_at) VALUES (?, ?, ?)").run(id, data, expiresAt);
      return id;
    },
    async takeLogin(id, now) {
      const row = db.prepare("DELETE FROM logins WHERE id = ? RETURNING data, expires_at").get(id) as { data: string; expires_at: number } | undefined;
      return row && row.expires_at > now ? row.data : undefined;
    },
  };
}
