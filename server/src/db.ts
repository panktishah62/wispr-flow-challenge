import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { config } from './config';
import { localDate } from './time';
import { LANGS, type Entry, type EntryType, type InputMode, type Lang, type Payment, type Profile, type Role, type Totals } from './types';

const LANG_CHECK = `CHECK (lang IN (${LANGS.map((l) => `'${l}'`).join(',')}))`;

const PROFILES_TABLE = (name: string) => `
CREATE TABLE IF NOT EXISTS ${name} (
  device_id   TEXT PRIMARY KEY,
  name        TEXT,
  lang        TEXT NOT NULL DEFAULT 'hi' ${LANG_CHECK},
  role        TEXT CHECK (role IN ('driver','vendor')),
  plate_price INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);`;

const SCHEMA = `
${PROFILES_TABLE('profiles')}

CREATE TABLE IF NOT EXISTS entries (
  id          TEXT PRIMARY KEY,
  device_id   TEXT NOT NULL,
  ts          TEXT NOT NULL,
  local_date  TEXT NOT NULL,
  type        TEXT NOT NULL CHECK (type IN ('income','expense','event')),
  category    TEXT NOT NULL,
  amount      INTEGER NOT NULL DEFAULT 0,
  item        TEXT,
  qty         REAL,
  unit        TEXT,
  payment     TEXT CHECK (payment IN ('cash','upi')),
  platform    TEXT,
  transcript  TEXT,
  stt_provider TEXT,
  nlu_source  TEXT,
  input_mode  TEXT NOT NULL DEFAULT 'voice' CHECK (input_mode IN ('voice','keypad','demo')),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_entries_device_date ON entries(device_id, local_date);

CREATE TABLE IF NOT EXISTS voice_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT, ts TEXT, lang TEXT,
  stt_provider TEXT, stt_ms INTEGER, nlu_source TEXT, nlu_ms INTEGER, tts_ms INTEGER, total_ms INTEGER,
  intent TEXT, confidence REAL, outcome TEXT
);
`;

let db: Database.Database | null = null;

export function openDb(file: string): Database.Database {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const conn = new Database(file);
  conn.pragma('journal_mode = WAL');
  conn.pragma('foreign_keys = ON');
  conn.exec(SCHEMA);
  migrateProfileLangs(conn);
  return conn;
}

/** SQLite can't alter a CHECK constraint, so rebuild `profiles` when it allows fewer languages than LANGS. */
function migrateProfileLangs(conn: Database.Database): void {
  const row = conn.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'profiles'").get() as
    | { sql: string }
    | undefined;
  if (!row || row.sql.includes(LANG_CHECK)) return;
  conn.transaction(() => {
    conn.exec(PROFILES_TABLE('profiles_new'));
    conn.exec('INSERT INTO profiles_new SELECT device_id, name, lang, role, plate_price, created_at FROM profiles');
    conn.exec('DROP TABLE profiles');
    conn.exec('ALTER TABLE profiles_new RENAME TO profiles');
  })();
}

export function getDb(): Database.Database {
  if (!db) db = openDb(path.join(config.dataDir, 'kamai.db'));
  return db;
}

export function setDb(conn: Database.Database): void {
  db = conn;
}

// ---------- profiles ----------

export function getProfile(deviceId: string): Profile | null {
  return (getDb().prepare('SELECT * FROM profiles WHERE device_id = ?').get(deviceId) as Profile | undefined) ?? null;
}

export interface ProfilePatch {
  name?: string | null;
  lang?: Lang;
  role?: Role | null;
  plate_price?: number | null;
}

export function upsertProfile(deviceId: string, patch: ProfilePatch): Profile {
  const existing = getProfile(deviceId);
  const merged = {
    name: patch.name !== undefined ? patch.name : (existing?.name ?? null),
    lang: patch.lang ?? existing?.lang ?? 'hi',
    role: patch.role !== undefined ? patch.role : (existing?.role ?? null),
    plate_price: patch.plate_price !== undefined ? patch.plate_price : (existing?.plate_price ?? null),
  };
  getDb()
    .prepare(
      `INSERT INTO profiles (device_id, name, lang, role, plate_price) VALUES (@device_id, @name, @lang, @role, @plate_price)
       ON CONFLICT(device_id) DO UPDATE SET name = excluded.name, lang = excluded.lang, role = excluded.role, plate_price = excluded.plate_price`,
    )
    .run({ device_id: deviceId, ...merged });
  return getProfile(deviceId)!;
}

export function profileLangs(): Lang[] {
  return (getDb().prepare('SELECT DISTINCT lang FROM profiles').all() as { lang: Lang }[]).map((r) => r.lang);
}

export function deleteProfile(deviceId: string): void {
  getDb().prepare('DELETE FROM profiles WHERE device_id = ?').run(deviceId);
}

// ---------- entries ----------

export interface NewEntry {
  ts?: string;
  type: EntryType;
  category: string;
  amount?: number;
  item?: string | null;
  qty?: number | null;
  unit?: string | null;
  payment?: Payment | null;
  platform?: string | null;
  transcript?: string | null;
  stt_provider?: string | null;
  nlu_source?: string | null;
  input_mode?: InputMode;
}

export function insertEntry(deviceId: string, e: NewEntry): Entry {
  const ts = e.ts ? new Date(e.ts).toISOString() : new Date().toISOString();
  const row = {
    id: crypto.randomUUID(),
    device_id: deviceId,
    ts,
    local_date: localDate(ts),
    type: e.type,
    category: e.category,
    amount: Math.max(0, Math.round(e.amount ?? 0)),
    item: e.item ?? null,
    qty: e.qty ?? null,
    unit: e.unit ?? null,
    payment: e.payment ?? null,
    platform: e.platform ?? null,
    transcript: e.transcript ?? null,
    stt_provider: e.stt_provider ?? null,
    nlu_source: e.nlu_source ?? null,
    input_mode: e.input_mode ?? 'voice',
  };
  getDb()
    .prepare(
      `INSERT INTO entries (id, device_id, ts, local_date, type, category, amount, item, qty, unit, payment, platform, transcript, stt_provider, nlu_source, input_mode)
       VALUES (@id, @device_id, @ts, @local_date, @type, @category, @amount, @item, @qty, @unit, @payment, @platform, @transcript, @stt_provider, @nlu_source, @input_mode)`,
    )
    .run(row);
  return getEntry(deviceId, row.id)!;
}

export function insertEntriesBulk(deviceId: string, list: NewEntry[]): number {
  const tx = getDb().transaction((items: NewEntry[]) => {
    for (const e of items) insertEntry(deviceId, e);
  });
  tx(list);
  return list.length;
}

export function getEntry(deviceId: string, id: string): Entry | null {
  return (
    (getDb().prepare('SELECT * FROM entries WHERE device_id = ? AND id = ?').get(deviceId, id) as Entry | undefined) ??
    null
  );
}

export function updateEntryAmount(deviceId: string, id: string, amount: number): Entry | null {
  getDb().prepare('UPDATE entries SET amount = ? WHERE device_id = ? AND id = ?').run(Math.round(amount), deviceId, id);
  return getEntry(deviceId, id);
}

export function listEntriesByDate(deviceId: string, date: string): Entry[] {
  return getDb()
    .prepare('SELECT * FROM entries WHERE device_id = ? AND local_date = ? ORDER BY ts DESC, created_at DESC')
    .all(deviceId, date) as Entry[];
}

export function listEntriesBetween(deviceId: string, from: string, to: string): Entry[] {
  return getDb()
    .prepare('SELECT * FROM entries WHERE device_id = ? AND local_date >= ? AND local_date <= ? ORDER BY ts ASC')
    .all(deviceId, from, to) as Entry[];
}

export function deleteEntry(deviceId: string, id: string): boolean {
  return getDb().prepare('DELETE FROM entries WHERE device_id = ? AND id = ?').run(deviceId, id).changes > 0;
}

export function deleteEntries(deviceId: string, inputMode?: InputMode): number {
  if (inputMode) {
    return getDb().prepare('DELETE FROM entries WHERE device_id = ? AND input_mode = ?').run(deviceId, inputMode).changes;
  }
  return getDb().prepare('DELETE FROM entries WHERE device_id = ?').run(deviceId).changes;
}

/** Most recently created entry (by insert time, so demo backfill never counts as "last"). */
export function lastEntry(deviceId: string): Entry | null {
  return (
    (getDb()
      .prepare(
        `SELECT * FROM entries WHERE device_id = ? AND input_mode != 'demo' ORDER BY created_at DESC, rowid DESC LIMIT 1`,
      )
      .get(deviceId) as Entry | undefined) ?? null
  );
}

export function totalsForDates(deviceId: string, from: string, to: string): Totals {
  const row = getDb()
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount END), 0) AS income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount END), 0) AS expense
       FROM entries WHERE device_id = ? AND local_date >= ? AND local_date <= ?`,
    )
    .get(deviceId, from, to) as { income: number; expense: number };
  return { income: row.income, expense: row.expense, profit: row.income - row.expense };
}

export function countForDates(deviceId: string, from: string, to: string): number {
  const row = getDb()
    .prepare('SELECT COUNT(*) AS n FROM entries WHERE device_id = ? AND local_date >= ? AND local_date <= ?')
    .get(deviceId, from, to) as { n: number };
  return row.n;
}

export function platesForDate(deviceId: string, date: string): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(qty), 0) AS n FROM entries WHERE device_id = ? AND local_date = ? AND category = 'sale'`,
    )
    .get(deviceId, date) as { n: number };
  return row.n;
}

export function averageAmount(deviceId: string, type: 'income' | 'expense', category?: string): { avg: number; count: number } {
  const row = (
    category
      ? getDb()
          .prepare(
            'SELECT AVG(amount) AS avg, COUNT(*) AS n FROM entries WHERE device_id = ? AND type = ? AND category = ? AND amount > 0',
          )
          .get(deviceId, type, category)
      : getDb()
          .prepare('SELECT AVG(amount) AS avg, COUNT(*) AS n FROM entries WHERE device_id = ? AND type = ? AND amount > 0')
          .get(deviceId, type)
  ) as { avg: number | null; n: number };
  return { avg: row.avg ?? 0, count: row.n };
}

// ---------- voice log ----------

export interface VoiceLogRow {
  device_id: string;
  lang: string;
  stt_provider: string | null;
  stt_ms: number | null;
  nlu_source: string | null;
  nlu_ms: number | null;
  tts_ms: number | null;
  total_ms: number;
  intent: string;
  confidence: number | null;
  outcome: string;
}

export function logVoice(row: VoiceLogRow): void {
  try {
    getDb()
      .prepare(
        `INSERT INTO voice_log (device_id, ts, lang, stt_provider, stt_ms, nlu_source, nlu_ms, tts_ms, total_ms, intent, confidence, outcome)
         VALUES (@device_id, @ts, @lang, @stt_provider, @stt_ms, @nlu_source, @nlu_ms, @tts_ms, @total_ms, @intent, @confidence, @outcome)`,
      )
      .run({ ...row, ts: new Date().toISOString() });
  } catch (err) {
    console.warn('[voice_log] insert failed', err);
  }
}

export function today(): string {
  return localDate();
}
