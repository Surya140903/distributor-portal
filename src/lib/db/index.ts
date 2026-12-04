import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const globalForDb = globalThis as unknown as {
  __riyazDb?: Database.Database;
  __riyazSeeded?: boolean;
};

function resolveDbPath() {
  const custom = process.env.DATABASE_PATH;
  if (custom) {
    return path.isAbsolute(custom)
      ? custom
      : path.join(/*turbopackIgnore: true*/ process.cwd(), custom);
  }
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "riyaz.db");
}

function ensureSchema(db: Database.Database) {
  const schemaPath = path.join(
    /*turbopackIgnore: true*/ process.cwd(),
    "src",
    "lib",
    "db",
    "schema.sql"
  );
  const sql = fs.readFileSync(schemaPath, "utf8");
  db.exec(sql);
}

export function getDb() {
  if (globalForDb.__riyazDb) return globalForDb.__riyazDb;

  const dbPath = resolveDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  ensureSchema(db);

  globalForDb.__riyazDb = db;
  return db;
}

export function boolToInt(value: boolean) {
  return value ? 1 : 0;
}

export function intToBool(value: number | boolean) {
  return Boolean(value);
}
