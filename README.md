# Event Ticket Booking System

Assessment project for the Incubyte Software Craftsperson Apprenticeship. This repository is initialized with a React + TypeScript frontend and a NestJS + TypeScript backend. Application features will be added in later implementation phases.

## Prerequisites

- Node.js 20.19+ and npm
- A local PostgreSQL server, installed and running separately

## Project layout

```text
frontend/  React, Vite, Tailwind CSS, React Router, TanStack Query, Axios
backend/   NestJS, Prisma, PostgreSQL configuration, Jest
docs/      Project documentation
prompts/   Unedited AI conversation exports required by the assessment
```

## Local setup

1. Create a PostgreSQL database and user, then set the matching connection URL in `backend/.env` (copy `backend/.env.example` as a starting point). Replace the example JWT secret with a long random value.
2. Copy `frontend/.env.example` to `frontend/.env` if the API URL differs from `http://localhost:3000/api`.
3. In `backend/`, run `npm install`, `npm run db:generate`, `npm run db:migrate`, then `npm run start:dev`.
4. In `frontend/`, run `npm install` and `npm run dev`.

The backend uses Prisma 7 with PostgreSQL. Prisma CLI reads `DATABASE_URL` from `backend/.env` through `backend/prisma.config.ts`; the generated Prisma client is kept under `backend/src/generated/prisma` and is not committed. The current schema defines the assessment's `User`, `Event`, and `Booking` models.

## Development commands

Backend (run from `backend/`):

```sh
npm run start:dev
npm test
npm run test:e2e
npm run build
npm run lint
npm run db:generate
npm run db:migrate
```

Frontend (run from `frontend/`):

```sh
npm run dev
npm run build
npm run lint
```

The e2e suite and backend startup require PostgreSQL to be running. For e2e tests, copy `.env.test.example` to `.env.test` and prepare the test database before running the suite.

## Git workflow

The initial commit is created on `main`; `develop` is created immediately after it. Create feature branches from `develop` when their implementation phase begins. Merge tested work back into `develop` and merge `develop` into `main` only after final verification.

## Assessment deliverables

Add final application screenshots, a test report, and the required detailed `My AI Usage` section before submission. Keep each assessment AI chat in `prompts/` as a complete, unedited export or transcript; redact credentials and personal data as permitted by the assessment.
