//Database backups: gzipped JSON files in a directory outside the database container.
//Rows are serialized and read back by PostgreSQL itself (json_agg / json_populate_recordset), so every column type survives.
//Third party tokens are copied as stored: already encrypted with OAUTH_TOKEN_ENCRYPTION_KEY, which is never part of a backup.
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import type { Pool, PoolClient } from "pg";

//short lived rows of a connection attempt in progress (and a clear text PKCE secret): useless in a backup
const EXCLUDED_TABLES = ["connection_states"];
const FILE_PATTERN = /^area-[0-9TZ-]+\.json\.gz$/;
const LOCK_KEY = 4_012_001; //any constant, shared by every process that reads or writes backups

type Row = Record<string, unknown>;
type ForeignKey = {
  table: string;
  column: string;
  refTable: string;
  refColumn: string;
};

export type Backup = {
  format: 1;
  createdAt: string;
  foreignKeys: ForeignKey[];
  sequences: { name: string; value: string }[];
  //ordered so that a table comes after the tables it references
  tables: { name: string; rows: Row[] }[];
};

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

//one backup operation at a time, across processes (the server and the command line)
export async function withBackupLock<T>(
  pool: Pool,
  work: () => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    try {
      return await work();
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]);
    }
  } finally {
    client.release();
  }
}

//newest first
export async function listBackups(dir: string): Promise<string[]> {
  await mkdir(dir, { recursive: true });
  const names = await readdir(dir);
  return names
    .filter((name) => FILE_PATTERN.test(name))
    .sort()
    .reverse();
}

function parseBackup(content: Buffer): Backup {
  const backup = JSON.parse(gunzipSync(content).toString("utf8")) as Backup;
  if (backup.format !== 1 || !Array.isArray(backup.tables))
    throw new Error("not a backup file");
  return backup;
}

export async function readBackup(dir: string, name: string): Promise<Backup> {
  return parseBackup(await readFile(join(dir, name)));
}

//write then rename: a crash never leaves a half written backup under a valid name
async function writeBackup(
  dir: string,
  name: string,
  backup: Backup
): Promise<void> {
  const tmp = join(dir, `${name}.tmp`);
  await writeFile(tmp, gzipSync(JSON.stringify(backup)), { mode: 0o600 });
  await rename(tmp, join(dir, name));
}

export const userCount = (backup: Backup) =>
  backup.tables.find((t) => t.name === "users")?.rows.length ?? 0;

async function foreignKeysOf(client: PoolClient): Promise<ForeignKey[]> {
  const { rows } = await client.query<ForeignKey>(`
    SELECT c.relname AS "table", a.attname AS "column", r.relname AS "refTable", ra.attname AS "refColumn"
    FROM pg_constraint k
    JOIN pg_class c ON c.oid = k.conrelid
    JOIN pg_class r ON r.oid = k.confrelid
    JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
    JOIN pg_attribute ra ON ra.attrelid = k.confrelid AND ra.attnum = k.confkey[1]
    WHERE k.contype = 'f' AND c.relnamespace = 'public'::regnamespace`);
  return rows;
}

function dependencyOrder(tables: string[], keys: ForeignKey[]): string[] {
  const ordered: string[] = [];
  const visit = (table: string, path: string[]) => {
    if (ordered.includes(table) || path.includes(table)) return;
    for (const key of keys) {
      if (key.table === table && tables.includes(key.refTable))
        visit(key.refTable, [...path, table]);
    }
    ordered.push(table);
  };
  tables.forEach((table) => visit(table, []));
  return ordered;
}

//a consistent picture of the database
async function snapshot(pool: Pool): Promise<Backup> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const found = await client.query<{ name: string }>(
      `SELECT table_name AS name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`
    );
    const names = found.rows
      .map((r) => r.name)
      .filter((name) => !EXCLUDED_TABLES.includes(name));
    const foreignKeys = await foreignKeysOf(client);

    const tables: Backup["tables"] = [];
    for (const name of dependencyOrder(names, foreignKeys)) {
      const result = await client.query<{ rows: string }>(
        `SELECT coalesce(json_agg(t ORDER BY t::text), '[]'::json)::text AS rows FROM public.${quote(name)} t`
      );
      tables.push({ name, rows: JSON.parse(result.rows[0].rows) as Row[] });
    }
    const sequences = await client.query<{ name: string; value: string }>(
      `SELECT sequencename AS name, last_value::text AS value FROM pg_sequences
       WHERE schemaname = 'public' AND last_value IS NOT NULL ORDER BY sequencename`
    );
    await client.query("COMMIT");
    return {
      format: 1,
      createdAt: new Date().toISOString(),
      foreignKeys,
      sequences: sequences.rows,
      tables
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

//returns the name of the new file, or null when there is nothing new to save:
//- no account: an emptied database must never become the "latest backup"
//- same content as the latest one: restarts don't push older states out of the retention
export async function createBackup(
  pool: Pool,
  dir: string,
  keep: number
): Promise<string | null> {
  return withBackupLock(pool, async () => {
    const backup = await snapshot(pool);
    if (userCount(backup) === 0) return null;

    const existing = await listBackups(dir);
    if (existing[0]) {
      const latest = await readBackup(dir, existing[0]).catch(() => null);
      const content = (b: Backup) => JSON.stringify([b.tables, b.sequences]);
      if (latest && content(latest) === content(backup)) return null;
    }

    const name = `area-${backup.createdAt.replace(/[:.]/g, "-")}.json.gz`;
    await writeBackup(dir, name, backup);
    for (const old of (await listBackups(dir)).slice(keep))
      await rm(join(dir, old), { force: true });
    return name;
  });
}

//replaces the whole content of the database with the backup, all or nothing. The tables must exist.
export async function loadBackup(pool: Pool, backup: Backup): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query<{ table: string; column: string }>(
      `SELECT table_name AS "table", column_name AS "column" FROM information_schema.columns WHERE table_schema = 'public'`
    );
    const current = new Set(found.rows.map((r) => r.table));
    const tables = backup.tables.filter((t) => current.has(t.name));
    await client.query(
      `TRUNCATE ${[...current].map((t) => `public.${quote(t)}`).join(", ")} CASCADE`
    );

    for (const { name, rows } of tables) {
      if (rows.length === 0) continue;
      //only the columns known on both sides: a column added since the backup takes its default value
      const columns = found.rows
        .filter((c) => c.table === name && c.column in rows[0])
        .map((c) => quote(c.column))
        .join(", ");
      await client.query(
        `INSERT INTO public.${quote(name)} (${columns}) OVERRIDING SYSTEM VALUE
         SELECT ${columns} FROM json_populate_recordset(NULL::public.${quote(name)}, $1::json)`,
        [JSON.stringify(rows)]
      );
    }
    for (const sequence of backup.sequences) {
      await client.query(
        "SELECT setval(to_regclass($1), $2::bigint) WHERE to_regclass($1) IS NOT NULL",
        [`public.${quote(sequence.name)}`, sequence.value]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

//used at startup, after the migrations: only fills a database that has no account, never overwrites data
export async function restoreIfEmpty(
  pool: Pool,
  dir: string
): Promise<string | null> {
  return withBackupLock(pool, async () => {
    const { rows } = await pool.query("SELECT 1 FROM public.users LIMIT 1");
    if (rows.length > 0) return null;

    for (const name of await listBackups(dir)) {
      let backup: Backup;
      try {
        backup = await readBackup(dir, name);
      } catch (error) {
        console.warn(`Skipping unreadable backup ${name}: ${String(error)}`);
        continue;
      }
      if (userCount(backup) === 0) continue;
      await loadBackup(pool, backup);
      return name;
    }
    return null;
  });
}

//removes the user's row and, following the foreign keys, every row that depends on it (what the database cascade does)
function removeUser(backup: Backup, userId: number): boolean {
  const removed = new Map<string, Row[]>();
  for (const table of backup.tables) {
    const keys = backup.foreignKeys.filter((k) => k.table === table.name);
    const gone: Row[] = [];
    table.rows = table.rows.filter((row) => {
      const drop =
        (table.name === "users" && row.id === userId) ||
        keys.some((k) =>
          removed
            .get(k.refTable)
            ?.some((parent) => parent[k.refColumn] === row[k.column])
        );
      if (drop) gone.push(row);
      return !drop;
    });
    removed.set(table.name, gone);
  }
  return [...removed.values()].some((rows) => rows.length > 0);
}

//rewrites every backup without this user. Call it under withBackupLock.
export async function purgeUserFromBackups(
  dir: string,
  userId: number
): Promise<void> {
  //leftovers of an interrupted write may hold the user too
  for (const name of await readdir(dir).catch(() => [])) {
    if (name.endsWith(".json.gz.tmp"))
      await rm(join(dir, name), { force: true });
  }
  for (const name of await listBackups(dir)) {
    //a failure to read the file (permissions, disk) is thrown: the deletion must not go on
    const content = await readFile(join(dir, name));
    let backup: Backup;
    try {
      backup = parseBackup(content);
    } catch {
      //corrupt: it can't be restored, and we can't prove the user isn't in it
      await rm(join(dir, name), { force: true });
      continue;
    }
    if (removeUser(backup, userId)) await writeBackup(dir, name, backup);
  }
}
