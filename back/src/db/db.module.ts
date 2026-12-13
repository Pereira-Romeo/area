import { Global, Module } from "@nestjs/common";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config/env.js";
import { migrate } from "drizzle-orm/node-postgres/migrator";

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
        return db;
      }
    }
  ],
  exports: [DRIZZLE]
})
export class DbModule {}
