# Backend

# Backend environment

## The .env.example:

```.env
################### database #######################################
DATABASE_URL=postgres://area_db:change-me@db:5432/area_db


################### authentication #################################
JWT_SECRET=change-me-change-me-change-me-change-me
JWT_EXPIRES_IN_SECONDS=86400


################### Backups ########################################
#when backups are taken (cron: minute hour day month weekday), here every day at 3 in the morning
BACKUP_SCHEDULE="0 3 * * *"
#time zone of the schedule, ex: Europe/Paris or UTC
BACKUP_TIMEZONE=Europe/Paris
#number of backup files kept
BACKUP_KEEP=7


####################################################################
################### Providers ######################################
####################################################################

################### OAuth setup ####################################
#encrypts third party tokens in the db, 64 hex characters (32 bytes)
OAUTH_TOKEN_ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000
#this the backend
OAUTH_REDIRECT_BASE_URL=http://localhost:8080
#this points to the frontend
OAUTH_RESULT_REDIRECT_URL=http://localhost:8081/connections


################### Github #########################################
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

################### Google #########################################
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

################### Outlook ########################################
OUTLOOK_CLIENT_ID=
OUTLOOK_CLIENT_SECRET=
#tenant is optional, by default it sets to "common"
OUTLOOK_TENANT=
```

## The .env

Copy the .env.example to a .env in the same folder and change the values (`scripts/quick_env_setup.sh` does it and generates `JWT_SECRET`, `OAUTH_TOKEN_ENCRYPTION_KEY` and the database password for you).\
The backend validates the .env when it starts and refuses to start if a required value is missing or malformed, the error names the field.\
Below is a description of each field:

### Database

- `DATABASE_URL`: is built following this pattern: `postgres://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{docker_service_name}:{db_port_in_compose_network}/{POSTGRES_DB}` (note the db port is 5432 for postgres unless you change it).

### Authentication

- `JWT_SECRET`: value to use when signing auth tokens, generate a safe one (at least 32 characters, ex: `openssl rand -hex 32`).
- `JWT_EXPIRES_IN_SECONDS`: for how long a token is valid in seconds (86400 is a day).

### Backups

All optional, see [backup and restore](../doc/backup_and_restore.md).

- `BACKUP_SCHEDULE`: when backups are taken, in cron syntax `minute hour day month weekday` (default `0 3 * * *`, every day at 3:00).
- `BACKUP_TIMEZONE`: time zone the schedule is read in (default `Europe/Paris`), ex: `UTC`.
- `BACKUP_KEEP`: number of backup files kept (default 7).
- `BACKUP_DIR`: folder the backups are written to (default `./backups`)


### OAuth setup

These are shared by every third party service users can connect (the "providers" below).

- `OAUTH_TOKEN_ENCRYPTION_KEY`: key that encrypts the third party tokens stored in the database. Exactly 64 hexadecimal characters (32 bytes), generate one with `openssl rand -hex 32`. **Required**, and the all-zero value of the example must not be used outside local tests. Keep it secret and don't change it afterwards: tokens encrypted with the old key can't be read anymore and every user would have to connect their services again.
- `OAUTH_REDIRECT_BASE_URL`: public address of **the backend**, as reachable by the user's browser (default `http://localhost:8080`). The callback each provider must be given is this address followed by `/oauth/<provider>/callback`, for example `http://localhost:8080/oauth/github/callback`. It must match what is registered at the provider character for character (`localhost` is not `127.0.0.1`).
- `OAUTH_RESULT_REDIRECT_URL`: address of **the frontend** page where the user is sent after a connection attempt (default `http://localhost:5173/connections`, the example uses the front container's `http://localhost:8081/connections`). The backend adds `?provider=<id>&status=ok|error` and, on an error, `&reason=<reason>`.

### Providers

A provider is a third party account that workflows can act on (GitHub, Google, Outlook). Each one needs an application registered on its developer portal, which gives a client id and a client secret.\
A provider is **enabled only when both of its values are set**. Leave them empty to disable it: it stays listed in `GET /oauth/providers` with `"enabled": false` and connecting it answers `503`.\
Step by step guides are in `doc/third_party_connections/`.

| Provider | Variables | Guide |
|---|---|---|
| GitHub | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | [github_provider_setup.md](../doc/third_party_connections/github_provider_setup.md) |
| Google (Gmail, Google Calendar) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | [google_provider_setup.md](../doc/third_party_connections/google_provider_setup.md) |
| Outlook | `OUTLOOK_CLIENT_ID`, `OUTLOOK_CLIENT_SECRET`, `OUTLOOK_TENANT` | [outlook_provider_setup.md](../doc/third_party_connections/outlook_provider_setup.md) |

- `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: the Client ID and a generated Client secret of a GitHub **OAuth App** (not a GitHub App).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: the Client ID and Client secret of a Google Cloud "Web application" OAuth client. One client serves every Google service (Gmail, Google Calendar).
- `OUTLOOK_CLIENT_ID` / `OUTLOOK_CLIENT_SECRET`: the Application (client) ID of the app registered in the Microsoft Entra admin center, and the **Value** of a client secret (not its Secret ID). Client secrets expire: put the new one here before the date passes.
- `OUTLOOK_TENANT` (optional): who can sign in with Outlook. `common` (the default) accepts work, school and personal accounts, `organizations` only work or school accounts, `consumers` only personal accounts, or give a directory (tenant) id to restrict it to one organization. It must match the "Supported account types" chosen when registering the app.

Adding a new provider means adding its two variables here, in `src/config/env.ts` and in the `.env.example`, see [adding_an_oauth_or_oidc_provider.md](../doc/third_party_connections/adding_an_oauth_or_oidc_provider.md).

