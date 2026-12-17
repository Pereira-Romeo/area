import { Global, Logger, Module } from "@nestjs/common";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { restoreIfEmpty } from "../backup/store.js";

export const DRIZZLE = Symbol("DRIZZLE");
export type Database = ReturnType<typeof drizzle>;

@Global()
@Module({
  providers: [
    {
      provide: DRIZZLE,
      useFactory: async (): Promise<Database> => {
        const db = drizzle({
          client: new Pool({ connectionString: env.DATABASE_URL })
        });
        await migrate(db, { migrationsFolder: "./drizzle" });
        //an empty database (new volume, lost data) is filled from the latest backup
        const restored = await restoreIfEmpty(db.$client, env.BACKUP_DIR);
        if (restored) new Logger("DbModule").log(`restored backup ${restored}`);
        return db;
      }
    }
  ],
  exports: [DRIZZLE]
})
export class DbModule {}
