import { Inject, Injectable, Logger } from "@nestjs/common";
import type { BeforeApplicationShutdown, OnApplicationBootstrap } from "@nestjs/common";
import { Cron } from "croner";
import { eq } from "drizzle-orm";
import { env } from "../config/env.js";
import { DRIZZLE, type Database } from "../db/db.module.js";
import { users } from "../db/schema.js";
import { createBackup, purgeUserFromBackups, withBackupLock } from "./store.js";

@Injectable()
export class BackupService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(BackupService.name);
  private job?: Cron;

  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async onApplicationBootstrap() {
    this.job = new Cron(
      env.BACKUP_SCHEDULE,
      { timezone: env.BACKUP_TIMEZONE, unref: true },
      () => this.backup("scheduled")
    );
    this.logger.log(
      `next scheduled backup: ${this.job.nextRun()?.toISOString() ?? "never"}`
    );
    await this.backup("startup");
  }

  //runs when the container is stopped (see enableShutdownHooks in main.ts)
  async beforeApplicationShutdown() {
    this.job?.stop();
    await this.backup("shutdown");
  }

  //deletes an account from the database and from every backup
  async deleteUser(userId: number): Promise<void> {
    await withBackupLock(this.db.$client, async () => {
      //backups first: if it fails the account still exists and the request can be retried
      await purgeUserFromBackups(env.BACKUP_DIR, userId);
      await this.db.delete(users).where(eq(users.id, userId));
    });
  }

  //a failed backup is reported, it never takes the server down
  private async backup(reason: string) {
    try {
      const name = await createBackup(
        this.db.$client,
        env.BACKUP_DIR,
        env.BACKUP_KEEP
      );
      if (name) this.logger.log(`${reason} backup written: ${name}`);
    } catch (error) {
      this.logger.error(
        `${reason} backup failed`,
        error instanceof Error ? error.stack : String(error)
      );
    }
  }
}
