# Project Camp API

Express 5 + MongoDB API for projects, tasks, subtasks and notes, with team roles and cookie-based auth. Node 26 runs the TypeScript directly (no build step).

## Run it with Docker

Needs Docker only. No Node, no `.env`.

```bash
docker compose up --build --wait   # api, mongo (replica set), mailpit
pnpm seed:docker                   # demo data (or: docker compose run --rm -e NODE_ENV=development api node scripts/seed.ts)
```

| What    | Where                                  |
| ------- | -------------------------------------- |
| API     | http://localhost:8000/api/v1/health    |
| Mailpit | http://localhost:8025 (every email the API sends) |
| MongoDB | `mongodb://localhost:27017/project-camp?directConnection=true` |

## Demo account

| Username | Email             | Password       |
| -------- | ----------------- | -------------- |
| `alice`  | `alice@seed.test` | `Password123!` |

This password is **public on purpose**. The frontend's "Try the demo" button logs in with it. The account only ever holds seed data. Every seeded user is `<username>@seed.test` with the same password.

```bash
curl -X POST http://localhost:8000/api/v1/users/login \
  -H 'content-type: application/json' \
  -d '{"username":"alice","password":"Password123!"}'
```

The seed only deletes and recreates `@seed.test` users and what they own, so it is safe to run again. It refuses to run with `NODE_ENV=production`.

## Run it on your machine

```bash
pnpm install
cp .env.example .env   # fill in the values; src/env.ts validates them at startup
pnpm dev
```

MongoDB must be a replica set (transactions). Atlas is one. To use the Docker Mongo instead, without editing `.env`:

```bash
pnpm dev:docker   # stops the Docker api, then runs pnpm dev against the Docker Mongo
```

## Scripts

| Script                  | What it does                                   |
| ----------------------- | ---------------------------------------------- |
| `pnpm dev`              | API with hot reload, DB from `.env`            |
| `pnpm dev:docker`       | API with hot reload, DB in Docker              |
| `pnpm seed`             | Seed the DB in `.env`                          |
| `pnpm seed:docker`      | Seed the DB in Docker                          |
| `pnpm test`             | Vitest with in-memory MongoDB (no Docker)      |
| `pnpm openapi:generate` | Generate the OpenAPI spec                      |

## Docs

Step-by-step guides per day are in [`docs/`](docs/).
