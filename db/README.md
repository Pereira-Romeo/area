# Database environment

## The .env.example

```.env
POSTGRES_USER=area_db
POSTGRES_PASSWORD=change-me
POSTGRES_DB=area_db
```

## The .env

Copy the .env.example to a .env in the same folder and change the values.\
Below is a description of each field:

- `POSTGRES_USER`: the user to use to reach the database. This field must be url safe.
- `POSTGRES_PASSWORD`: the password to get access to the database. this field must be url-safe.
- `POSTGRES_DB`: the name of the database. this field must be url safe.

