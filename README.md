# AREA

Table of contents:
1. **[Dependencies](#dependencies)**
2. **[Building the project](#building-the-project)**
    1. **[Cloning](#cloning-the-repository)**
    2. **[Setting up the .env](#the-envs)**
3. **[Starting the project](#starting-the-project)**
4. **[Additional information](#additional-information)**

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



## Starting the project

for production:
```sh
docker compose up --build
```

for development (has hot reload)
```sh
docker compose -f docker-compose.yml -f docker-compose.dev.yml up
```

## Additional information

- **[License](./LICENSE.md)**
- **[Contributing](./CONTRIBUTING.md)**

