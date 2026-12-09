# Backend

# Backend environment

## The .env.example:

```.env
################### database #######################################
DATABASE_URL=postgres://area_db:change-me@db:5432/area_db


################### authentication #################################
JWT_SECRET=change-me-change-me-change-me-change-me
JWT_EXPIRES_IN_SECONDS=86400
```

## The .env

Copy the .env.example to a .env in the same folder and change the values.\
Below is a description of each field:

- `DATABASE_URL`: is built following this pattern: `postgres://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{docker_service_name}:{db_port_in_compose_network}/{POSTGRES_DB}` (note the db port is 5432 for postgres unless you change it).
- `JWT_SECRET`: value to use when signing auth tokens, generate a safe one.
- `JWT_EXPIRES_IN_SECONDS`: for how long a token is valid in seconds (86400 is a day).


