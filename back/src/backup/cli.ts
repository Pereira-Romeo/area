//Backup commands, run inside the backend container:
//  node dist/backup/cli.js list
//  node dist/backup/cli.js backup
//  node dist/backup/cli.js restore [file]     (latest backup when no file is given)
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { createBackup, listBackups, loadBackup, readBackup, userCount, withBackupLock, type Backup } from "./store.js";

async function latestRestorable(): Promise<string> {
  for (const name of await listBackups(env.BACKUP_DIR)) {
    const backup = await readBackup(env.BACKUP_DIR, name).catch(() => null);
    if (backup && userCount(backup) > 0) return name;
  }
  throw new Error(`no usable backup in ${env.BACKUP_DIR}`);
}

async function restore(pool: Pool, file?: string) {
  await withBackupLock(pool, async () => {
    const name = file ?? (await latestRestorable());
    //read before touching the database: a bad file must not cost the current data
    const backup: Backup = await readBackup(env.BACKUP_DIR, name);

    //rebuild the schema from the migrations, so this also works when tables were dropped or altered
    await pool.query(
      "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS drizzle CASCADE"
    );
    await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
    await loadBackup(pool, backup);
    console.log(
      `restored ${name} (taken ${backup.createdAt}, ${userCount(backup)} account(s))`
    );
  });
}

const [command, file] = process.argv.slice(2);
const pool = new Pool({ connectionString: env.DATABASE_URL });
try {
  if (command === "list")
    console.log(
      (await listBackups(env.BACKUP_DIR)).join("\n") || "no backup yet"
    );
  else if (command === "backup")
    console.log(
      (await createBackup(pool, env.BACKUP_DIR, env.BACKUP_KEEP)) ??
        "nothing new to save"
    );
  else if (command === "restore") await restore(pool, file);
  else {
    console.error(
      "usage: node dist/backup/cli.js list | backup | restore [file]"
    );
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
