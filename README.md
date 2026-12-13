# Event Ticket Booking System

A full-stack event discovery and ticket booking application built for the
Incubyte Event Ticket Booking assessment. Guests can browse and search upcoming
events; registered users can book tickets and manage cancellations; users with
the `ADMIN` role can manage events and seat inventory.

## Project Overview & Features
### Live link

[Open the deployed app](https://event-ticket-booking-system-incubyt.vercel.app)

The frontend uses client-side routes. Set the Vercel project’s Root Directory
to `frontend/` so [`frontend/vercel.json`](./frontend/vercel.json) is applied;
it rewrites direct requests and refreshes to `index.html`.

### User features

- Register and sign in with email and password.
- Browse upcoming events and search by name, venue, category, date range, and
  ticket-price range.
- View event details and choose a ticket quantity before booking.
- View booking history, including confirmed and cancelled bookings.
- Cancel a confirmed booking before its event starts. The API restores the
  booked seats as part of the cancellation transaction.

### Admin features

- Create and update events.
- Soft-delete events so they no longer appear in upcoming event listings.
- Add seats to an event.
- Enforce event-code uniqueness and validate event and inventory values.

### Screenshots

These are screenshots of the running local application and its demo event data.
They show the public event listing, event details and ticket selection, and
the registration and sign-in pages.

![Registration page](docs/screenshots/registration.png)

![Sign-in page](docs/screenshots/login.png)

![Upcoming events and event search](docs/screenshots/events.png)

![Event details and ticket selection](docs/screenshots/event-details.png)

![Event creation](docs/screenshots/create-event.png)

![Event booking](docs/screenshots/event-booking.png)

![Admin-workflow](docs/screenshots/admin-workflow.png)

## Technology Stack

| Area           | Technologies                                                       |
| -------------- | ------------------------------------------------------------------ |
| Frontend       | React 19, TypeScript, Vite, React Router, TanStack Query, Axios    |
| Styling        | HTML5, CSS3, Tailwind CSS 4                                        |
| Backend        | Node.js, TypeScript, NestJS 11                                     |
| Database       | PostgreSQL, Prisma 7, `pg` driver with Prisma's PostgreSQL adapter |
| Authentication | JWT bearer tokens, bcrypt password hashing, NestJS guards          |
| Validation     | `class-validator`, `class-transformer`, NestJS `ValidationPipe`    |
| Tests          | Jest, Supertest, Vitest, Testing Library                           |

## System Architecture

```mermaid
flowchart LR
    Browser["Browser"]
    subgraph SPA["React single-page application"]
        Routes["React Router pages"]
        Query["TanStack Query"]
        Axios["Axios API client"]
        Routes --> Query --> Axios
    end
    subgraph API["NestJS API — /api"]
        Guards["JWT and role guards"]
        Validation["ValidationPipe and DTOs"]
        Controllers["Auth, event, and booking controllers"]
        Services["Auth, event, and booking services"]
        Prisma["Prisma Client"]
        Guards --> Validation --> Controllers --> Services --> Prisma
    end
    DB[("PostgreSQL")]
    Browser --> SPA
    Axios <-->|"JSON over HTTP; Bearer token for protected routes"| Guards
    Prisma --> DB
```

Event listing and search are public. Booking and booking history require a
signed-in user. Event mutations and adding seats require an authenticated
`ADMIN` user. Passwords are stored as bcrypt hashes; the frontend keeps the
access token in memory and sends it in the `Authorization` header.

## Project Folder Structure

```text
event-ticket-booking/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.sql
│   ├── src/
│   │   ├── auth/       # registration, login, JWT and role guards
│   │   ├── bookings/   # booking, history and cancellation
│   │   ├── events/     # event search and admin mutations
│   │   └── prisma/     # PostgreSQL Prisma service
│   └── test/           # NestJS HTTP/API integration tests
├── frontend/
│   └── src/
│       ├── components/
│       ├── features/
│       │   ├── admin/
│       │   ├── auth/
│       │   ├── bookings/
│       │   └── events/
│       ├── lib/
│       └── test/
├── docs/
│   └── screenshots/
└── prompts/
```

## Database Design

PostgreSQL is the application's persistent store; the runtime database is not
in-memory. Prisma defines `User`, `Event`, and `Booking` models. IDs are UUIDs.
An event has a unique event code. A booking belongs to one user and one event,
and stores the price snapshot used to calculate its total.

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : makes}
    EVENTS ||--o{ BOOKINGS : receives}

    USERS {
        UUID id PK
        VARCHAR email UK
        VARCHAR password_hash
        user_role role
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    EVENTS {
        UUID id PK
        VARCHAR event_code UK
        VARCHAR name
        VARCHAR venue
        VARCHAR category
        TIMESTAMPTZ starts_at
        DECIMAL ticket_price
        INTEGER seats_available
        TIMESTAMPTZ deleted_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    BOOKINGS {
        UUID id PK
        UUID user_id FK
        UUID event_id FK
        INTEGER ticket_count
        DECIMAL ticket_price_at_booking
        DECIMAL total_price
        booking_status status
        TIMESTAMPTZ booked_at
        TIMESTAMPTZ cancelled_at
    }
```

`Event.deletedAt` is used for soft deletion. The schema also defines indexes for
event search/listing and booking history. Booking and cancellation update
inventory and booking state within Prisma transactions.

## API Documentation

The backend applies the global `/api` prefix. JSON request bodies are validated
and transformed by NestJS. IDs in event and booking paths must be UUIDs.

### Authentication

| Method and path           | Access | Request                                                          | Success                      |
| ------------------------- | ------ | ---------------------------------------------------------------- | ---------------------------- |
| `POST /api/auth/register` | Public | `{ "email": "user@example.com", "password": "ticket-pass-123" }` | `201`; public user record    |
| `POST /api/auth/login`    | Public | `{ "email": "user@example.com", "password": "ticket-pass-123" }` | `200`; access token and user |

Registration creates a `USER`; the request cannot assign a role. Passwords must
be 8–72 characters and email addresses must be valid. The login response
contains `accessToken`, `tokenType: "Bearer"`, and the public user fields.
Protected requests use:

```http
Authorization: Bearer <accessToken>
```

### Events and bookings

| Method and path                  | Access         | Request / behavior                  | Success                  |
| -------------------------------- | -------------- | ----------------------------------- | ------------------------ |
| `GET /api/events`                | Public         | Lists upcoming, non-deleted events  | `200`                    |
| `GET /api/events/search`         | Public         | Optional query filters listed below | `200`                    |
| `POST /api/events`               | `ADMIN`        | Event JSON body                     | `201`                    |
| `PUT /api/events/:id`            | `ADMIN`        | Full event JSON body                | `200`                    |
| `DELETE /api/events/:id`         | `ADMIN`        | Soft-deletes the event              | `204`                    |
| `POST /api/events/:id/add-seats` | `ADMIN`        | `{ "seats": 50 }`                   | `200`; updated event     |
| `POST /api/events/:id/book`      | Signed-in user | `{ "tickets": 2 }`                  | `201`; booking record    |
| `GET /api/bookings/me`           | Signed-in user | Returns only the caller's bookings  | `200`                    |
| `POST /api/bookings/:id/cancel`  | Booking owner  | No body; only before event start    | `200`; cancelled booking |

Search accepts any combination of `name`, `venue`, `category`, `startDate`,
`endDate`, `minPrice`, and `maxPrice`. The frontend expands date-only filter
values to UTC day boundaries before sending them. Search ranges with an end
before the start, or a minimum price above the maximum, are rejected.

The create and update body has this shape:

```json
{
  "eventCode": "DEMO-MUSIC-001",
  "name": "After Hours Jazz",
  "venue": "The Green Room",
  "category": "Music",
  "startsAt": "2027-01-23T20:00:00.000Z",
  "ticketPrice": 35.0,
  "seatsAvailable": 120
}
```

`startsAt` must be an ISO date-time with a timezone. Event code, name, venue,
and category must be non-empty and within their configured maximum lengths.
Prices allow up to two decimal places and cannot be negative. Seat counts are
whole numbers. Booking ticket counts must be at least one and cannot exceed
current availability. The API calculates booking totals from the event's price
at booking time.

Typical error statuses are `400` for invalid input, `401` for missing or
invalid authentication, `403` for insufficient permissions, `404` for missing
records, and `409` for conflicts such as duplicate event codes, insufficient
seats, or duplicate/late cancellation. Responses include a message describing
the error.

### Local admin access

The event seed adds demo events but does not create an admin account. Register a
user first, then promote that user manually in a local development database if
you need to exercise admin routes:

```sql
UPDATE users
SET role = 'ADMIN'::user_role
WHERE email = 'admin@example.com';
```

Sign in again after changing the role so the new token contains the updated
role. Do not expose production database credentials or promote users outside
the intended environment.

## Installation & Setup

### Prerequisites

- Node.js 20.19+ and npm.
- PostgreSQL running locally or reachable by the backend.

### Backend

Run these commands from `backend/`:

```sh
npm ci
```

Copy `.env.example` to `.env`, then set `DATABASE_URL` and replace the example
`JWT_SECRET` with a random secret of at least 32 bytes. Create the PostgreSQL
database and user described by that connection string. In PowerShell, copy the
template with `Copy-Item .env.example .env`. Then run:

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run start:dev
```

The API listens on port `3000` by default. `db:seed` inserts five demo events;
it does not create users.

### Frontend

In another terminal, run these commands from `frontend/`:

```sh
npm ci
npm run dev
```

Vite serves the frontend at `http://localhost:5173` by default. The default API
URL is `http://localhost:3000/api`; set `VITE_API_URL` in `frontend/.env` to
override it. The frontend and backend should be running together to use live
API data.

## Environment Variables

| Variable         | Location        | Purpose / default                                                               |
| ---------------- | --------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`   | `backend/.env`  | Required PostgreSQL connection string.                                          |
| `PORT`           | `backend/.env`  | API port; defaults to `3000`.                                                   |
| `NODE_ENV`       | `backend/.env`  | Runtime environment; example is `development`.                                  |
| `CORS_ORIGIN`    | `backend/.env`  | Optional additional allowed CORS origin; localhost Vite origin is also allowed. |
| `JWT_SECRET`     | `backend/.env`  | Required signing secret of at least 32 bytes; replace the sample value.         |
| `JWT_EXPIRES_IN` | `backend/.env`  | JWT lifetime; defaults to `1h`.                                                 |
| `BCRYPT_ROUNDS`  | `backend/.env`  | bcrypt work factor; defaults to `12` and must be at least `12` outside tests.   |
| `VITE_API_URL`   | `frontend/.env` | API base URL; defaults to `http://localhost:3000/api`.                          |

`backend/.env.example`, `backend/.env.test.example`, and
`frontend/.env.example` are templates. Do not commit populated `.env` files.
The test template uses a separate database URL and a lower bcrypt cost for
tests; the current automated tests replace Prisma with mocks and do not verify
real database concurrency.

## Testing Approach, TDD & Actual Test Results

Backend tests use Jest. Unit tests cover service, authentication, guard, and
configuration behavior. Supertest exercises NestJS HTTP routes, validation,
authentication, authorization, event management, booking, and cancellation.
Frontend tests use Vitest, jsdom, and Testing Library for forms, route access,
API contracts, loading/error states, and booking/admin workflows.

The latest verified results in this workspace were:

| Check                             | Result                                              |
| --------------------------------- | --------------------------------------------------- |
| Backend unit tests with coverage  | 9 suites, 49 tests passed                           |
| Backend HTTP/API tests            | 6 suites, 69 tests passed                           |
| Frontend tests                    | 7 files, 25 tests passed                            |
| Backend build and lint            | Passed                                              |
| Frontend typecheck/build and lint | Passed                                              |
| Backend Prettier check            | Passed                                              |
| Frontend Prettier check           | Fails; Prettier reports 50 files needing formatting |

Backend unit-test coverage was **59.65% lines**, **59.49% statements**,
**56.97% branches**, and **58.46% functions**. The API tests use a Prisma test
double, so they verify HTTP behavior and transaction intent but are not
PostgreSQL-backed integration or concurrency tests. Frontend coverage
collection is not configured.

Run the backend suites and checks from `backend/`:

```sh
npm test -- --runInBand
npm run test:cov -- --runInBand
npm run test:e2e -- --runInBand
npm run build
npm run lint
npm run format:check
```

Run the frontend suites and checks from `frontend/`:

```sh
npm test -- --run
npm run build
npm run lint
npm run format:check
```

The event-date validation fix in the latest review followed a focused
red-green cycle: a regression test first failed because the selectable minimum
included the current minute, then passed after the minimum moved to the next
minute. The full project history should be reviewed separately for a
commit-by-commit TDD audit.

## My AI Usage

I used AI tools as assistants and reviewed their output against the project
requirements, source code, and test results:

- **ChatGPT:** helped interpret the assessment requirements, identify edge
  cases during review, and prepare this README.
- **OpenAI Codex:** assisted with application implementation and test work;
  recent repository commits include Codex co-author trailers.

AI suggestions were not treated as authoritative. I checked API behavior and
environment setup against the code, ran the tests and builds, and retained
responsibility for deciding which changes to keep. AI accelerated exploration
and test drafting, while verification remained essential for catching
incorrect assumptions.

## Future Improvements

- Add PostgreSQL-backed integration tests for transaction rollback and real
  concurrent booking/cancellation behavior.
- Increase measured backend coverage and configure frontend coverage reporting.
- Add an explicit, secure admin provisioning workflow rather than requiring
  local database role promotion.
- Add automated responsive visual checks for mobile, tablet, and desktop.
- Add CI checks and deploy the application with managed PostgreSQL.

## Missing Information & Known Limitations

- The API test suites use Prisma mocks; they do not prove behavior against a
  live PostgreSQL database.
- No admin account is created by the seed script, and no admin provisioning
  endpoint exists.
- The screenshots show public event browsing, event details/booking selection,
  registration, and sign-in. They do not show authenticated user booking
  history or the admin dashboard.
- Frontend coverage is not configured, backend unit line coverage is 59.65%,
  and the current frontend formatting check fails in 50 files.
- The supplied Codex tool-history export contains local paths and personal
  application/process details, so it is not included pending review and
  redaction. The separate chat-history file is empty (0 bytes); add a reviewed,
  redacted export before assessment submission if required.
- The Vercel project’s Root Directory must be `frontend/` for the SPA rewrite
  in `frontend/vercel.json` to be applied. Redeploy after changing the setting
  or configuration.
