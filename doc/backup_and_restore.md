# Database backup and restore

## What is backed up, and where

The backend writes timestamped, compressed backups of the database to the `backups/` folder at the root of the repository, **on the host**.

A file is named `area-<UTC date>.json.gz`. A backup is taken:

- when the backend starts,
- on the `BACKUP_SCHEDULE` (cron syntax, `0 3 * * *` by default: every day at 3:00, in `BACKUP_TIMEZONE`, Europe/Paris by default),
- when the backend is stopped (`docker compose stop`, `down`, `restart`),
- on demand, with `npm run backup:create`.

No file is written when nothing changed since the last one, or when the database has no account (an emptied database never becomes the latest backup). The last `BACKUP_KEEP` files (7 by default) are kept.

Every table is saved except `connection_states` (connection attempts in progress, valid a few minutes).

## Worst case data loss

| How the server stops | Data lost |
|----------------------|-----------|
| Clean stop (`docker compose stop` / `down` / `restart`) | none |
| Crash, power cut, `docker kill` | everything since the last backup: at most the time between two scheduled runs (**24 hours by default**) |

## Restore

One command restores the latest backup. It **replaces** the whole database:

```bash
docker compose exec back npm run backup:restore
```

It rebuilds the schema from the migrations first, so it also works after tables were dropped.

To restore a particular one, list them, then give its name:

```bash
docker compose exec back npm run backup:list
```

```bash
docker compose exec back npm run backup:restore -- area-2026-12-16T16-09-38-026Z.json.gz
```

If the backend can't start, replace `exec back` with `run --rm back`.

With the development stack, add `-f docker-compose.yml -f docker-compose.dev.yml` after `docker compose`.

### Automatic restore

At startup, right after the migrations, the latest backup is loaded **only if the database has no account** (new volume). A database holding data is never overwritten: use the command above for that.

## Demonstration: destroy and recover

1. Create an account and a workflow.
2. Destroy the data: `docker compose down -v` (deletes the database volume).
3. `docker compose up -d`: the account and the workflow are back.

Or, with the server running (`area_db` is the user and database name of `db/.env.example`):

1. `docker compose exec back npm run backup:create`
2. `docker compose exec db psql -U area_db -d area_db -c "DROP TABLE users CASCADE"`
3. `docker compose exec back npm run backup:restore`

A backup taken **after** a partial loss (some rows deleted, accounts remaining) contains that loss:
pick an earlier file with `npm run backup:list`.

## Account deletion

`DELETE /auth/me` removes the account from the database **and rewrites every file in `backups/`** without its rows,
following the same foreign keys as the database cascade. A corrupt backup file is deleted, as it can't be checked.
Copies you made outside of `backups/` are not updated: delete or refresh them yourself.

## What protects the content

- **Third party tokens** (access and refresh tokens) are stored in the backup as they are in the database:
  encrypted with AES-256-GCM. The key, `OAUTH_TOKEN_ENCRYPTION_KEY`, is in `back/.env` and never in a backup. Keep a copy of this key apart from the backups: without it, restored connections have to be made again.
- **Passwords** are argon2 hashes.
- **The rest** (names, emails, workflows, run results) is **not encrypted**. It is protected by file permissions only:
  the folder is readable by user id 1000 (and root), and `backups/` is ignored by git.
