# Backend

# Backend environment

## The .env.example:

```.env
DATABASE_URL=postgres://area_db:change-me@db:5432/area_db
```

## The .env

Copy the .env.example to a .env in the same folder and change the values.\
Below is a description of each field:

- `DATABASE_URL`: is built following this pattern: `postgres://{POSTGRES_USER}:{POSTGRES_PASSWORD}@{docker_service_name}:{db_port_in_compose_network}/{POSTGRES_DB}` (note the db port is 5432 for postgres unless you change it).

