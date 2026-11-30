# Technical Choices: Database & ORM

Table of contents:
1. **[Database](#database)**
2. **[ORM](#orm)**


Scores range from **1** (bad) to **5** (very good), judged against the AREA's needs: \
relational user/OAuth data, workflows stored as JSON, stored third-party secrets, workflows running while users are offline, reliable backups, and an ESM-only TypeScript codebase.


## Database

**Choice: PostgreSQL.** It handles relational account data and JSON workflows equally well, and it can back the job queue.

| Technology     | Relational integrity | JSON storage & querying | Security features | Background job support | Backup & recovery | TS / ORM ecosystem | Additional features |
|----------------|:--------------------:|:-----------------------:|:-----------------:|:----------------------:|:-----------------:|:------------------:|:-------------------:|
| **PostgreSQL** | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| **MySQL**      | 5 | 3 | 4 | 3 | 4 | 4 | 3 |
| **MongoDB**    | 2 | 5 | 4 | 3 | 3 | 2 | 4 |

- **Relational integrity**: users, OAuth links, tokens and workflows are tightly related. PostgreSQL and MySQL enforce this
  with foreign keys and constraints, while MongoDB has no foreign keys and leaves integrity to application code.
- **JSON storage & querying**: PostgreSQL's `JSONB` is indexable (GIN) and has rich query operators. MySQL's `JSON` needs
  generated columns to be indexed and has fewer operators. MongoDB is document-native.
- **Security features**: PostgreSQL offers row-level security, fine-grained roles and `pgcrypto` to encrypt stored secrets.
  MySQL has no row-level security. MongoDB has field-level encryption, but its deployments are easier to misconfigure.
- **Background job support**: PostgreSQL can serve as the job queue for offline workflows (`SKIP LOCKED`, `LISTEN/NOTIFY`,
  pg-boss, Graphile Worker), so no extra service is needed. MySQL and MongoDB have fewer mature queue libraries.
- **Backup & recovery**: PostgreSQL takes a consistent hot backup in one command (`pg_dump`), and also offers point-in-time
  recovery, native incremental backups and tools like pgBackRest. MySQL relies on third-party tools for hot physical
  backups. MongoDB's point-in-time backups are mostly behind paid offerings (Atlas, Ops Manager).
- **TS / ORM ecosystem**: PostgreSQL is the primary target of TypeScript ORMs. Drizzle doesn't support MongoDB at all.
- **Additional features**: PostgreSQL has extensions (`pg_cron`, `pgcrypto`, full-text search), `LISTEN/NOTIFY` and
  plenty of free hosting options. MongoDB has change streams and an aggregation pipeline. MySQL adds little for AREA.


## ORM

**Choice: Drizzle ORM.** It is native ESM, type-safe at compile time, has typed `JSONB` and offers strong development tooling.

| Technology      | ESM compatibility | Type safety | JSON(B) support | Migrations | Performance | Maturity & community | Additional features |
|-----------------|:-----------------:|:-----------:|:---------------:|:----------:|:-----------:|:--------------------:|:-------------------:|
| **TypeORM**     | 2 | 3 | 3 | 4 | 3 | 4 | 3 |
| **Drizzle ORM** | 5 | 5 | 5 | 4 | 5 | 3 | 5 |

- **ESM compatibility**: TypeORM relies on legacy decorators and `reflect-metadata`, and its entity loading and CLI are
  known to cause trouble under ESM. Drizzle is plain TypeScript and works natively in ESM.
- **Type safety**: Drizzle derives its types from the schema, so mistakes in queries are caught at compile time.
  With TypeORM, types and decorators can disagree and query builder strings are unchecked, so errors show up at runtime.
- **JSON(B) support**: Drizzle's `jsonb().$type<T>()` gives typed workflow JSON. Querying inside JSON with TypeORM
  mostly means writing raw SQL.
- **Migrations**: both generate migrations from schema changes, TypeORM through its CLI and Drizzle through `drizzle-kit`.
- **Performance**: Drizzle is a thin layer over SQL. TypeORM's entity manager adds overhead and can produce inefficient queries.
- **Maturity & community**: TypeORM is older and has more resources, though its maintenance has been uneven. Drizzle is
  younger but growing fast.
- **Additional features**: Drizzle offers **Drizzle Studio** (a database GUI for development), `drizzle-kit push` for
  prototyping, and `drizzle-zod` for runtime validation of workflow payloads. TypeORM has Active Record support and
  subscribers, which are less useful for AREA.

