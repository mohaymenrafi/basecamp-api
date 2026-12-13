# Project Camp API

[![CI](https://github.com/mohaymenrafi/basecamp-api/actions/workflows/ci.yml/badge.svg)](https://github.com/mohaymenrafi/basecamp-api/actions/workflows/ci.yml)

A REST API for small teams to run projects: projects with per-project roles, tasks on a board, subtasks, and notes. It has full account handling: register, email verification, login with a refresh token per device, password change and reset.

Built with Node 26 (runs TypeScript directly, no build step), Express 5, MongoDB with Mongoose, Redis with BullMQ, Zod, Pino and Vitest.

**Live:** [API docs](https://basecamp-api.mhrafi.dev/api/v1/docs) · [Health check](https://basecamp-api.mhrafi.dev/api/v1/health) · [Frontend app](https://camp.mhrafi.dev) ([source](https://github.com/mohaymenrafi/basecamp-ui)) · log in with the [demo account](#demo-account)

## Highlights

- **Sessions per device.** Each login gets its own refresh token, stored only as a hash and replaced on every refresh. Logout ends one device; logout-all, password change and password reset end them all.
- **Authorization checked against the database.** The project role is loaded for every request, never trusted from the token. Outsiders get `404`, so they can't tell a project exists, and every nested resource is looked up together with the project id in the URL.
- **Email through a queue.** Registration never waits on the mail server. BullMQ jobs are retried with exponential backoff by a separate worker process.
- **Production basics.** Security headers, per-route rate limits, structured logs with request ids, a health check that includes the database, and graceful shutdown.
- **Tested and shipped by CI.** 199 Vitest tests against an in-memory MongoDB, including role and cross-project isolation tests. Every push to `main` is typechecked, tested and published as a Docker image to GHCR.

## Contents

- [Quick start (Docker)](#quick-start-docker)
- [Demo account](#demo-account)
- [Run it on your machine](#run-it-on-your-machine)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Endpoints](#endpoints)
- [How auth works](#how-auth-works)
- [Roles and permissions](#roles-and-permissions)
- [Data model](#data-model)
- [Response format](#response-format)
- [Pagination](#pagination)
- [Emails and the queue](#emails-and-the-queue)
- [Troubleshooting](#troubleshooting)


## Quick start (Docker)

You need Docker only. No Node, no `.env`.

```bash
git clone https://github.com/mohaymenrafi/basecamp-api.git
cd basecamp-api
docker compose up --build --wait
pnpm seed:docker
```

No pnpm? Run the seed without it:

```bash
docker compose run --rm -e NODE_ENV=development api node scripts/seed.ts
```

`--wait` returns when every container is healthy. Check them with `docker compose ps`.

| Container | What it does | Where |
| ---- | ---- | ---- |
| `api` | The API | http://localhost:8000/api/v1/health |
| `worker` | Sends emails from the queue | no port |
| `mongo` | MongoDB 8 as a one-node replica set | `mongodb://localhost:27017/project-camp?directConnection=true` |
| `mongo-init` | Starts the replica set once, then exits | no port |
| `redis` | Holds the email queue | `localhost:6379` |
| `mailpit` | Catches every email the API sends | http://localhost:8025 |


Check that it works:

```bash
curl http://localhost:8000/api/v1/health
# {"statusCode":200,"data":{"message":"Server is running!","db":"up"},"message":"Success","success":true}
```

Stop everything with `docker compose down`. Add `-v` to also delete the database.

## Demo account

| Username | Email | Password |
| ---- | ---- | ---- |
| `alice` | `alice@seed.test` | `Password123!` |

This password is **public on purpose**. The frontend's "Try the demo" button logs in with it. The account only ever holds seed data.

These accounts can't change or reset their password (the API answers 403 to a change and never sends a reset link), so one visitor can't lock out the next.

The seed creates the users `alice`, `bob` and `carol` (verified) and `dave` (not verified, so he can't log in), plus projects with tasks, subtasks and notes. Every seeded user is `<username>@seed.test` with the same password.

```bash
curl -i -X POST http://localhost:8000/api/v1/users/login \
  -H 'content-type: application/json' \
  -d '{"username":"alice", "password":"Password123!"}'
```

The seed only deletes and recreates `@seed.test` users and what they own, so it's safe to run again. It refuses to run with `NODE_ENV=production`.

On a public demo server, run the seed every night so each day starts with clean data. Override `NODE_ENV` for that one command in the crontab (change the path to where your compose file is):

```cron
30 3 * * * cd ~/apps/project-camp && docker compose run --rm -T -e NODE_ENV=development api node scripts/seed.ts >> ~/project-camp-seed.log 2>&1
```

A reset ends every demo session and gives the projects new ids.


## Run it on your machine

Use this path when you want hot reload while you change the code.

**Prerequisites**

| Tool | Version | Why |
| --- | --- | --- |
| Node | 26 | Runs the `.ts` files directly |
| pnpm | 12 | Package manager (`corepack enable` installs it) |
| MongoDB | 8, as a replica set | Some writes use transactions, which need a replica set. Atlas is one. |
| Redis | 7 or newer | The email queue |

The easiest way to get MongoDB, Redis and Mailpit is from Docker, and run only the API and worker with Node:

```bash
pnpm install
cp .env.example .env
docker compose up -d mongo mongo-init redis mailpit
```

Edit `.env`:

- Generate both token secrets: `openssl rand -base64 48`, one line each.
- `MONGODB_URI=mongodb://localhost:27017/project-camp?directConnection=true`
- Mailpit: `MAILTRAP_SMTP_HOST=localhost`, `MAILTRAP_SMTP_PORT=1025`, any user and pass.

Then run the API and the worker, each in its own terminal:

```bash
pnpm dev          # terminal 1: API on http://localhost:8000
pnpm worker:dev   # terminal 2: sends the emails
```

Without the worker, the API still works, but emails wait in the queue and never arrive.

**Shortcut:** `pnpm dev:docker` stops the Docker `api` container and runs `pnpm dev` against the Docker MongoDB, without changes to `.env`.


## Environment variables

`src/env.ts` checks every variable at startup. If one is missing or wrong, the API prints the problem and exits.

| Variable | Required | Default | What it does |
| --- | --- | --- | --- |
| `NODE_ENV` | yes | | `development`, `production` or `test` |
| `PORT` | no | `8000` | Port the API listens on |
| `LOG_LEVEL` | no | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace` or `silent` |
| `CORS_ORIGIN` | no | `http://localhost:3000` | Allowed frontend origins, comma-separated. `*` is rejected, because cookies are sent. |
| `TRUST_PROXY` | no | `0` | Number of proxies in front of the API. Used to get the client IP for rate limits and logs. |
| `AUTH_RATE_LIMIT_MAX` | no | `5` | Requests allowed per IP per auth route, per window |
| `AUTH_RATE_LIMIT_WINDOW_MS` | no | `60000` | Length of that window, in ms |
| `MONGODB_URI` | yes | | MongoDB connection string. Must be a replica set. |
| `REDIS_URL` | no | `redis://localhost:6379` | Redis for the email queue |
| `ACCESS_TOKEN_SECRET` | yes | | Signs access tokens. At least 16 characters. **Secret.** |
| `ACCESS_TOKEN_EXPIRY` | yes | | For example `15m` |
| `REFRESH_TOKEN_SECRET` | yes | | Signs refresh tokens. At least 16 characters. **Secret.** |
| `REFRESH_TOKEN_EXPIRY` | yes | | For example `10d` |
| `MAILTRAP_SMTP_HOST` | yes | | SMTP host (Mailtrap, or `localhost` for Mailpit) |
| `MAILTRAP_SMTP_PORT` | yes | | SMTP port (`2525` for Mailtrap, `1025` for Mailpit) |
| `MAILTRAP_SMTP_USER` | yes | | SMTP user. **Secret.** |
| `MAILTRAP_SMTP_PASS` | yes | | SMTP password. **Secret.** |
| `FORGOT_PASS_REDIRECT_URL` | yes | | Frontend page for password reset. The token is added: `<url>/<token>` |
| `FRONTEND_URL` | yes | | The frontend's base URL |

Never set `TRUST_PROXY=true`. That trusts any `X-Forwarded-For` header, so a client could fake its IP and get around the rate limits.


## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | API with hot reload (nodemon), DB from `.env` |
| `pnpm dev:docker` | API with hot reload, DB in Docker |
| `pnpm start` | API without hot reload |
| `pnpm worker` | Email worker |
| `pnpm worker:dev` | Email worker, restarts on file changes |
| `pnpm seed` | Seed the DB in `.env` |
| `pnpm seed:docker` | Seed the DB in Docker |
| `pnpm test` | All tests once. Uses an in-memory MongoDB, so no Docker needed. |
| `pnpm test:watch` | Tests in watch mode |
| `pnpm openapi:generate` | Write the OpenAPI spec to `openapi/openapi.json` |


## Endpoints

Base path: `/api/v1`. The table shows the minimum project role. "Logged in" means any verified user with a valid access token.

For request and response bodies, see the docs UI at `/api/v1/docs`.

**Health**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/health` | Public. Also checks the database. |

**Auth** (`/users`)

| Method | Path | Access |
| --- | --- | --- |
| POST | `/users/register` | Public, rate limited |
| POST | `/users/login` | Public, rate limited |
| POST | `/users/refresh-token` | Refresh token (cookie or body) |
| GET | `/users/verify-email/:verificationToken` | Public |
| POST | `/users/resend-email-verification` | Public, rate limited |
| POST | `/users/forgot-password` | Public, rate limited |
| POST | `/users/reset-password/:resetToken` | Public |
| GET | `/users/me` | Logged in |
| POST | `/users/change-password` | Logged in |
| POST | `/users/logout` | Logged in. Ends this device's session. |
| POST | `/users/logout-all` | Logged in. Ends every session. |

**Projects**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/projects` | Logged in. Only your projects, paginated. |
| POST | `/projects` | Logged in. You become the owner. |
| GET | `/projects/:projectId` | member |
| PATCH | `/projects/:projectId` | owner |
| DELETE | `/projects/:projectId` | owner. Also deletes members, tasks, subtasks and notes. |

**Members**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/projects/:projectId/members` | member |
| POST | `/projects/:projectId/members` | admin |
| PUT | `/projects/:projectId/members/:userId` | admin |
| DELETE | `/projects/:projectId/members/:userId` | admin. Their tasks become unassigned. |

**Tasks**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/projects/:projectId/tasks` | member. Paginated. Filters: `status`, `assignedTo` (user id or `unassigned`), `sort`. |
| POST | `/projects/:projectId/tasks` | member |
| DELETE | `/projects/:projectId/tasks` | admin. Bulk delete. |
| GET | `/projects/:projectId/tasks/:taskId` | member |
| PATCH | `/projects/:projectId/tasks/:taskId` | member |
| DELETE | `/projects/:projectId/tasks/:taskId` | admin. Also deletes its subtasks. |

**Subtasks**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/projects/:projectId/tasks/:taskId/subtasks` | member |
| POST | `/projects/:projectId/tasks/:taskId/subtasks` | member |
| DELETE | `/projects/:projectId/tasks/:taskId/subtasks` | member. Bulk delete. |
| GET | `/projects/:projectId/tasks/:taskId/subtasks/:subtaskId` | member |
| PATCH | `/projects/:projectId/tasks/:taskId/subtasks/:subtaskId` | member |
| DELETE | `/projects/:projectId/tasks/:taskId/subtasks/:subtaskId` | member |

**Notes**

| Method | Path | Access |
| --- | --- | --- |
| GET | `/projects/:projectId/notes` | member. Paginated. |
| POST | `/projects/:projectId/notes` | member |
| DELETE | `/projects/:projectId/notes` | admin. Bulk delete. |
| GET | `/projects/:projectId/notes/:noteId` | member |
| PATCH | `/projects/:projectId/notes/:noteId` | member |
| DELETE | `/projects/:projectId/notes/:noteId` | admin |


## How auth works

Login sets two `httpOnly` cookies, `accessToken` and `refreshToken`, and also returns both tokens in the body. The API reads the access token from the cookie first, then from an `Authorization: Bearer <token>` header.

- The access token is short-lived (`ACCESS_TOKEN_EXPIRY`, 15 minutes by default).
- Each login creates one session per device. The refresh token is stored only as a hash.
- `POST /users/refresh-token` gives a new pair of tokens and replaces the old refresh token.
- Logout, logout-all, password change and password reset end sessions.
- Users who haven't verified their email can't log in. They get `403` with code `EMAIL_NOT_VERIFIED`.


## Roles and permissions

Every project member has one role: `owner`, `admin` or `member`. The user who creates a project becomes its owner.

| Action | owner | admin | member |
| --- | --- | --- | --- |
| View project, members, tasks, subtasks, notes | yes | yes | yes |
| Update or delete the project | yes | no | no |
| Add, change role of, or remove members | yes | yes | no |
| Create or update tasks | yes | yes | yes |
| Delete tasks (one or bulk) | yes | yes | no |
| Create, update or delete subtasks | yes | yes | yes |
| Create or update notes | yes | yes | yes |
| Delete notes (one or bulk) | yes | yes | no |

Rules that apply to every project route:

1. The role is always loaded from the database for each request. It's never taken from the token or the request body.
2. Not a member of the project: `404`, so outsiders can't tell the project exists. A member with too low a role: `403`.
3. Every nested resource is looked up by its own id **and** the `projectId` in the URL. You can't reach another project's task by guessing its id.
4. `assignedTo` must be a member of the same project.
5. Nobody can demote or remove the owner, and nobody can change their own role.
6. Admins can manage other admins and members.


## Data model

```mermaid
erDiagram
    USER ||--o{ SESSION : "has (one per device)"
    USER ||--o{ PROJECT_MEMBER : "joins as"
    PROJECT ||--o{ PROJECT_MEMBER : "has"
    USER ||--o{ PROJECT : "creates"
    PROJECT ||--o{ TASK : "has"
    PROJECT ||--o{ NOTE : "has"
    TASK ||--o{ SUBTASK : "has"
    USER |o--o{ TASK : "assigned to"

    USER {
        ObjectId id
        string username UK
        string email UK
        string fullname
        boolean isEmailVerified
    }
    SESSION {
        ObjectId id
        ObjectId userId FK
        string refreshTokenHash
        date expiresAt "TTL index deletes it"
    }
    PROJECT {
        ObjectId id
        string name "unique per creator"
        string description
        ObjectId createdBy FK
    }
    PROJECT_MEMBER {
        ObjectId id
        ObjectId projectId FK
        ObjectId userId FK
        string role "owner, admin, member"
    }
    TASK {
        ObjectId id
        ObjectId projectId FK
        string title
        string status "backlog, todo, in-progress, done"
        ObjectId assignedTo FK "null if unassigned"
        ObjectId createdBy FK
    }
    SUBTASK {
        ObjectId id
        ObjectId taskId FK
        ObjectId projectId FK
        string title
        boolean isCompleted
    }
    NOTE {
        ObjectId id
        ObjectId projectId FK
        string title
        string content
        ObjectId createdBy FK
    }
```


`PROJECT_MEMBER` is the link between users and projects. It has a unique index on `(projectId, userId)`, so a user can join a project only once. Subtasks also store `projectId`, so they can be checked against the project in the URL without loading the task first.


## Response format

Every response has the same envelope.

**Success**

```json
{
  "statusCode": 200,
  "data": { "note": { "id": "665f1c2e8b3a4d0012345678", "title": "Kickoff", "content": "..." } },
  "message": "Success",
  "success": true
}
```

**Error**

```json
{
  "statusCode": 422,
  "success": false,
  "code": "VALIDATION_FAILED",
  "message": "Received data is not valid",
  "errors": [{ "field": "title", "message": "Task title is required" }],
  "data": null
}
```


`code` is one of: `VALIDATION_FAILED`, `UNAUTHORIZED`, `EMAIL_NOT_VERIFIED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`. Check `code` in your client, not `message`. The message text may change.

Other things to know:

- Ids are always `id`, never `_id`.
- Every response has an `X-Request-Id` header. Include it in a bug report, so the matching log line can be found.
- In production, a `500` error that the API didn't expect only says `Internal server error`. The details stay in the logs.
- A `429` comes with a `Retry-After` header.


## Pagination

These list endpoints are paginated: `GET /projects`, `GET /projects/:projectId/tasks` and `GET /projects/:projectId/notes`.

| Query | Default | Limits |
| --- | --- | --- |
| `page` | `1` | 1 or more |
| `limit` | `20` | 1 to 100 |

Any other query parameter is rejected with `422`, except the task filters (`status`, `assignedTo`, `sort`).

The list comes with a `pagination` object:

```json
{
  "data": {
    "tasks": [],
    "pagination": {
      "total": 42,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false,
      "page": 1,
      "limit": 20
    }
  }
}
```

Members and subtasks are not paginated. A project has few members, and a task has few subtasks.


## Emails and the queue

The API sends two emails: email verification (on register and on resend) and password reset.

**Why a queue.** The API doesn't talk to the mail server during the request. It adds a job to a Redis queue (BullMQ) and answers right away. A separate process, the worker, sends the email. So a slow or broken mail server can't slow down or fail a registration.

```mermaid
flowchart LR
    C[Client] -->|POST /users/register| A[API]
    A -->|add job| R[(Redis queue)]
    A -->|201 right away| C
    R --> W[Worker]
    W -->|SMTP| M[Mail server]
```

**What happens when sending fails.**

- The worker tries each email up to **5 times**, waiting longer each time (exponential backoff from 5 seconds: 5s, 10s, 20s, 40s).
- After the 5th failure the job stays in Redis as "failed", so you can inspect it. Successful jobs are cleaned up after 1,000.
- If Redis itself is down, adding the job fails within 2 seconds. The request still succeeds, the error is logged, and the user can ask for a new email with `POST /users/resend-email-verification`.
- Every job carries the `requestId` of the request that created it, so you can follow one email from the request through the worker in the logs.

**Try it.** Register a user, then open Mailpit at http://localhost:8025. To see a retry, stop Mailpit (`docker compose stop mailpit`), register, watch the worker logs (`docker compose logs -f worker`), then start Mailpit again.



## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Invalid environment variables` at startup | The lines under it name the variable. Compare `.env` with `.env.example`. |
| `ENOTFOUND mongo` from your machine | Use `?directConnection=true` in `MONGODB_URI`, not `?replicaSet=rs0`. The name `mongo` only exists inside Docker. |
| Transaction errors from MongoDB | MongoDB isn't a replica set. Use the Docker `mongo` or Atlas. |
| `port is already allocated` | Something else uses 8000, 27017, 6379, 8025 or 1025. Stop it, or change the left side of the port in `docker-compose.yml`. |
| Registered, but no email in Mailpit | Is the worker running? `docker compose ps`, or `pnpm worker:dev` locally. |
| Login returns `403 EMAIL_NOT_VERIFIED` | Click the link in the verification email in Mailpit. |
| Login returns `429` | 5 tries per minute per IP. Wait a minute. |
| CORS error in the browser | Add the frontend's origin to `CORS_ORIGIN`. |
