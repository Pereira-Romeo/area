# AREA

Table of contents:
1. **[Dependencies](#dependencies)**
2. **[Building the project](#building-the-project)**
    1. **[Cloning](#cloning-the-repository)**
    2. **[Setting up the .env](#the-envs)**
3. **[Starting the project](#starting-the-project)**
4. **[Once you started the project](#once-you-started-the-project)**
5. **[Additional information](#additional-information)**

## Dependencies

- Docker

## Building the project

### Cloning the repository

You may clone the repository either using the https:
```sh
git clone https://github.com/Pereira-Romeo/area.git
```

Or by using the ssh:
```sh
git clone git@github.com:Pereira-Romeo/area.git
```

In the event that neither of these work and you're from epitech, you may try the following:
```sh
git clone git@github.com:EpitechPGE3-2026/G-YEP-500-REN-5-1-area-4.git
```

### The .envs

> [!TIP]
> if you're just testing and want a really quick setup, you may run the following command:
> ```sh
> ./scripts/quick_env_setup.sh
> ```

- **[backend](./back/README.md#the-envexample)**
- **[database](./db/README.md#the-envexample)**


## Starting the project

for production:
```sh
docker compose up --build
```

for development (has hot reload)
```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

## Once you started the project

The frontend will be available at:\
**[localhost:8081](http://localhost:8081)**

The backend will be available at:\
**[localhost:8080](http://localhost:8080)**

the Rest API of the back sits at:\
**[localhost:8080/docs](http://localhost:8080/docs)**

> [!IMPORTANT]
> <details>
> <summary> If you started with the dev compose </summary>
>
> Drizzle studio will be available at:
> **[local.drizzle.studio](https://local.drizzle.studio/)**
> </details>


## Additional information

- **[License](./LICENSE.md)**
- **[Contributing](./CONTRIBUTING.md)**
- **[Additional features](./doc/Additional_features.md)**
- **[Planned services](./doc/planned_services.md)**
