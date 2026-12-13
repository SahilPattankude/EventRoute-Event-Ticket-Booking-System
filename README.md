# Event Ticket Booking System (EventRoute)

Full-stack **Event Ticket Booking System** built using strict **Red → Green → Refactor** Test-Driven Development (TDD), layered Clean Architecture, TypeScript (strict mode), Express.js, PostgreSQL (Supabase Session Pooler), React 19, Vite, and Tailwind CSS v4.

## Live Deployment

- **Frontend SPA (Vercel):** https://event-route-event-ticket-booking-sy.vercel.app/
- **Backend API Health Check (Vercel):** https://backend-liart-nine-69.vercel.app/api/health

---

## Features

- **JWT & bcrypt Authentication**: User registration (locked to `user` role), secure password hashing, normalized email storage/lookup, login rate limiting, and token verification.
- **Role-Based Access Control**: Protected user endpoints, owner-scoped booking cancellation, and admin-only event management & inventory replenishment.
- **Upcoming Events & Multi-Filter Search**: Search by event name (`q`), venue (`venue`), category (`concert`, `conference`, `sports`, `theatre`), date window (`from` / `to`), and price range (`minPrice` / `maxPrice` in integer INR paise).
- **Atomic Ticket Booking & Cancellation**: PostgreSQL transactions with row-level `FOR UPDATE` locking and conditional seat/status updates prevent overselling and duplicate seat restoration under concurrent load.
- **Historical Price Preservation**: Confirmed and cancelled bookings retain the `totalPrice` calculated at booking time (`ticketPrice * tickets`) even if event prices are later updated, and events with existing bookings cannot be deleted (`409 EVENT_HAS_BOOKINGS`).
- **Responsive Accessible SPA**: Keyboard-accessible native `<dialog>` modals, live INR total calculation, rupee-to-paise input conversion, loading skeletons, and clear inline validation/API error feedback.

---

## Technology Stack

### Backend (`/backend`)
- **Runtime & Language:** Node.js 24 (`v24.14.1`), TypeScript (`strict: true`)
- **API & Security:** Express.js, Zod validation, `bcrypt`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit`
- **Database:** PostgreSQL via `pg` connection pooling (Supabase Session Pooler for application DB; local Docker `postgres:16-alpine` for test DB only)
- **Testing:** Jest, `ts-jest`, Supertest

### Frontend (`/frontend`)
- **UI & Routing:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router (`react-router-dom`), Lucide React
- **Testing:** Vitest, React Testing Library, `jsdom`

---

## Architecture

The backend enforces a strict one-way dependency flow:

```text
Routes → Controllers → Services → Repositories → PostgreSQL
```

- **Routes (`src/routes/`)**: Endpoint definitions, authentication/role middleware, and Zod validation middleware (`search` registered before `:id`).
- **Controllers (`src/controllers/`)**: HTTP request/response mapping only; zero SQL or domain rules.
- **Services (`src/services/`)**: Pure business rules independent of Express, coded against repository and clock interfaces (`Clock.now()`) for deterministic testing.
- **Repositories (`src/repositories/`)**: Parameterized `pg` queries, row mapping, and PostgreSQL error translation (`23505` -> `409`, `23503` -> `409`).
- **Interfaces (`src/interfaces/`)**: Contracts for repositories, transactions, password hashing, and tokens.
- **Middleware (`src/middleware/`)**: JWT bearer verification, `requireRole`, Zod `validateBody` / `validateParams` / `validateQuery`, and centralized `errorHandler`.
- **Database (`src/database/`, `migrations/`)**: Connection pooling, `PgTransactionManager`, forward-only SQL migrator, and idempotent seeders.

---

## Database Schema & Relationships

Defined in [`backend/migrations/001_initial_schema.sql`](backend/migrations/001_initial_schema.sql):

- **`users`**: `id` (UUID PK), `name`, `email` (UNIQUE, normalized lowercase), `password_hash`, `role` (`'user' | 'admin'`), `created_at` (`TIMESTAMPTZ`).
- **`events`**: `id` (UUID PK), `code` (UNIQUE), `name`, `venue`, `category` (`'concert' | 'conference' | 'sports' | 'theatre'`), `starts_at` (`TIMESTAMPTZ`), `ticket_price` (`INTEGER > 0` paise), `seats_available` (`INTEGER >= 0`), `created_at`, `updated_at`.
- **`bookings`**: `id` (UUID PK), `user_id` (`FK -> users.id ON DELETE RESTRICT`), `event_id` (`FK -> events.id ON DELETE RESTRICT`), `tickets` (`INTEGER > 0`), `total_price` (`INTEGER > 0` paise), `booked_at` (`TIMESTAMPTZ`), `status` (`'confirmed' | 'cancelled'`), `cancelled_at` (`TIMESTAMPTZ NULL`, enforced via `CHECK` constraint matching `status`).
- **Indexes**: `idx_events_starts_at`, `idx_events_category_starts_at`, `idx_events_ticket_price`, `idx_bookings_user_booked_at`, `idx_bookings_event_id`.
- **Row Level Security**: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` is enabled on `users`, `events`, and `bookings` with zero public policies so Supabase Data API clients have zero direct table access while the backend's `postgres` connection operates normally.

---

## Prerequisites & Setup

- **Node.js:** 24.x (`v24.14.1` verified) and npm
- **Git:** With repository commit-msg hook enabled (see below)
- **Supabase Project:** Hosted PostgreSQL application database
- **Docker Desktop / Docker Engine:** Required only to run the local isolated test PostgreSQL container (`backend/docker-compose.yml`)

### 1. Enable Repository Git Hooks

Every commit in this repository enforces the `Co-authored-by:` trailer via `.githooks/commit-msg`:

```bash
git config core.hooksPath .githooks
```

### 2. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Obtain Supabase Session Pooler Connection String (`DATABASE_URL`)

1. Open your Supabase project dashboard -> **Connect** (or **Project Settings → Database → Connection string**).
2. Select **Method: Session pooler** (host format `aws-0-<region>.pooler.supabase.com`, **port `5432`**).
3. Do **not** use the Direct Connection string (IPv6-only on many networks) or the Transaction Pooler (port `6543`, which breaks multi-statement session transactions).
4. Keep SSL certificate verification enabled (`ssl: { rejectUnauthorized: true }` is automatically applied for non-local hosts in `src/database/pool.ts`).

### 4. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and populate all values (never commit `backend/.env`):

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/event_booking_test
JWT_SECRET=<minimum-32-character-random-secret>
JWT_EXPIRES_IN=24h
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=<strong-password-min-8-chars>
CORS_ORIGIN=http://localhost:3000
```

Startup validation (`src/config/env.ts`) rejects missing variables and any `JWT_SECRET` shorter than 32 characters.

### 5. Dedicated Local Test Database (`TEST_DATABASE_URL`)

Integration tests never touch Supabase. Start the dedicated local PostgreSQL container from `/backend`:

```bash
cd backend
docker compose up -d
```

This exposes `postgres:16-alpine` on `localhost:5433` with database `event_booking_test`. `validateTestDatabaseUrl` refuses to run integration tests if `TEST_DATABASE_URL` equals `DATABASE_URL` or points outside local test hosts.

### 6. Run Migrations and Seed Data

From `/backend`:

```bash
npm run migrate       # Applies pending SQL files in backend/migrations/
npm run seed:admin    # Idempotently creates admin account from ADMIN_EMAIL / ADMIN_PASSWORD
npm run seed:demo     # Idempotently creates sample upcoming events (refuses NODE_ENV=production)
```

### 7. Start Development Servers

- **Single command from repository root (runs both backend & frontend):**
  ```bash
  npm run dev
  ```
- **Or start separately:**
  - **Backend API (`http://localhost:5000`):**
    ```bash
    cd backend
    npm run dev
    ```
  - **Frontend SPA (`http://localhost:3000`, proxies `/api` to `:5000`):**
    ```bash
    cd frontend
    npm run dev
    ```

### 8. Deploying to Vercel (Monorepo: Backend + Frontend Projects)

Create two Vercel projects pointing to the same Git repository:

1. **Backend Project (`Root Directory: backend`)**
   - Uses [backend/api/index.ts](backend/api/index.ts) and [backend/vercel.json](backend/vercel.json) to serve Express endpoints serverlessly.
   - Set Environment Variables in Vercel: `NODE_ENV=production`, `DATABASE_URL` (Supabase Session Pooler port `5432`), `DATABASE_SSL_CA` (paste contents of `prod-ca-2021.crt` with `\n` or multiline PEM), `JWT_SECRET` (32+ chars), `JWT_EXPIRES_IN=24h`, and `CORS_ORIGIN` (comma-separated allowed origins, e.g. `https://<frontend>.vercel.app,http://localhost:3000`).
2. **Frontend Project (`Root Directory: frontend`)**
   - Uses [frontend/vercel.json](frontend/vercel.json) SPA rewrites so client routes (`/login`, `/bookings`, `/admin`) work on page refresh.
   - Set `VITE_API_BASE_URL=https://<your-backend-project>.vercel.app` before deploying.

---

## Testing & Verification Commands

### Backend (`/backend`)
```bash
npm run test:unit           # Unit + Supertest fake-repository suites
npm run test:integration    # Real PostgreSQL integration & concurrency suite (requires Docker Postgres)
npm test                    # Runs all backend suites (--runInBand)
npm run test:coverage       # Runs suites with coverage report
npm run typecheck           # tsc --noEmit
npm run build               # Compiles TypeScript to dist/
```

### Frontend (`/frontend`)
```bash
npm test                    # Non-interactive Vitest run
npm run test:coverage       # Vitest with v8 coverage report
npm run typecheck           # tsc --noEmit
npm run build               # tsc -b && vite build
```

### Observed Coverage Summary (Latest Executed Run)
- **Backend Unit & API (`17 suites, 66 tests passed`):** `94.26%` Statements | `81.93%` Branches | `97.69%` Functions | `94.33%` Lines. *(Backend PostgreSQL integration suite execution is pending Docker/local Postgres setup; see [TEST_REPORT.md](TEST_REPORT.md).)*
- **Frontend Component & Routing (`8 files, 23 tests passed`):** `93.42%` Statements | `83.00%` Branches | `83.50%` Functions | `93.42%` Lines.

---

## API Reference

All errors return uniform JSON:

```json
{
  "error": {
    "code": "SNAKE_CASE_CODE",
    "message": "Human-readable error message"
  }
}
```

| Method | Endpoint | Access | Request / Query | Notes |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | — | Health check (`{ status: "ok" }`) |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` | Always creates `user` role; returns `{ token, user }` |
| `POST` | `/api/auth/login` | Public (rate-limited) | `{ email, password }` | Rate-limited via `express-rate-limit`; generic 401 on bad credentials |
| `GET` | `/api/events` | Authenticated | — | Upcoming events (`starts_at > now`) sorted ascending |
| `GET` | `/api/events/search` | Authenticated | `q`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` | Upcoming events only; inclusive bounds |
| `GET` | `/api/admin/events` | Admin | — | All events including past events (`starts_at DESC`) |
| `POST` | `/api/events` | Admin | `{ code, name, venue, category, startsAt, ticketPrice, seatsAvailable }` | `409 EVENT_CODE_TAKEN` on duplicate code |
| `PUT` | `/api/events/:id` | Admin | Non-empty partial update | Retains own code cleanly; validates UUID & fields |
| `DELETE` | `/api/events/:id` | Admin | `:id` UUID | `409 EVENT_HAS_BOOKINGS` if bookings reference event |
| `POST` | `/api/events/:id/book` | Authenticated | `{ tickets }` | Atomic booking transaction; returns `201` booking |
| `POST` | `/api/events/:id/add-seats` | Admin | `{ seats }` (`>= 1`) | Atomically adds seats to event |
| `GET` | `/api/bookings/me` | Authenticated | — | User's bookings (confirmed & cancelled), newest first |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | `:id` UUID | Restores seats atomically; `409 BOOKING_ALREADY_CANCELLED` if repeated |

### Example Booking Request & Response

**Request (`POST /api/events/<event-uuid>/book`):**
```json
{
  "tickets": 2
}
```

**Response (`201 Created`):**
```json
{
  "id": "booking-uuid",
  "userId": "user-uuid",
  "eventId": "event-uuid",
  "tickets": 2,
  "totalPrice": 240000,
  "bookedAt": "2026-12-12T10:00:00.000Z",
  "status": "confirmed",
  "cancelledAt": null
}
```

---

## Business Rules, Concurrency & Design Decisions

### Mandatory Precedence Rules
- **Booking (`POST /api/events/:id/book`):** `404 EVENT_NOT_FOUND` -> `400 EVENT_ALREADY_STARTED` -> `400 invalid ticket count` -> `400 INSUFFICIENT_SEATS`.
- **Cancellation (`POST /api/bookings/:id/cancel`):** `404 BOOKING_NOT_FOUND` -> `403 FORBIDDEN` -> `409 BOOKING_ALREADY_CANCELLED` -> `400 EVENT_ALREADY_STARTED`.
- **Add Seats (`POST /api/events/:id/add-seats`):** `401/403 auth` -> `404 EVENT_NOT_FOUND` -> `400 invalid seats`.

### Concurrency & Transaction Integrity
- Both booking creation and cancellation execute inside `PgTransactionManager.runInTransaction` using a single `PoolClient` across `BEGIN` / `COMMIT` / `ROLLBACK` (with guaranteed `client.release()`).
- Bookings lock the target event row (`SELECT ... FOR UPDATE`), verify `starts_at > now` and seats, then execute a guarded atomic decrement (`UPDATE events SET seats_available = seats_available - $2 ... WHERE id = $1 AND seats_available >= $2`).
- Cancellations execute a conditional atomic status flip (`UPDATE bookings SET status = 'cancelled', cancelled_at = $2 WHERE id = $1 AND status = 'confirmed'`) before restoring seats, preventing double-restoration under parallel requests.

### Key Design Decisions & Known Limitations
1. **INR Integer Minor Units (Paise):** All prices (`ticketPrice`, `totalPrice`, `minPrice`, `maxPrice`) are stored and validated in integer paise (`1 INR = 100 paise`). Only the frontend UI converts rupees <-> paise.
2. **Upcoming-Only Search & Date Boundaries:** Consistent with `GET /api/events`, `GET /api/events/search` filters `starts_at > now`, so past-only `from`/`to` windows return `[]`. `from` (`>=`), `to` (`<=`), `minPrice` (`>=`), and `maxPrice` (`<=`) are inclusive.
3. **Preserving Booking History on Delete (`409 EVENT_HAS_BOOKINGS`):** Events with confirmed or cancelled bookings cannot be deleted (`ON DELETE RESTRICT` + explicit service check), preserving financial and user history.
4. **Admin Past-Event Visibility:** Added protected `GET /api/admin/events` so admins can inspect past and upcoming events without altering `GET /api/events` upcoming-only behavior.
5. **JWT Storage Trade-off (`localStorage`):** Tokens are stored in React state and `localStorage` for refresh persistence (XSS-sensitive if third-party scripts existed; no `dangerouslySetInnerHTML` is used, `helmet` is enabled, and backend JWT signature + role checks enforce all authorization). Production hardening could migrate tokens to `HttpOnly; Secure; SameSite=Strict` cookies with CSRF protection.
6. **Integration Suite Status:** Supabase Session Pooler connection, `001_initial_schema.sql` migration, admin/demo seeds, and full live browser workflows (including all 9 screenshots) are verified. Automated execution of [backend/tests/integration/bookingSystem.integration.test.ts](backend/tests/integration/bookingSystem.integration.test.ts) remains pending local Docker Desktop / local PostgreSQL installation (see [TEST_REPORT.md](TEST_REPORT.md)).

---

## Screenshots

All screenshots below were captured from the live running application connected to Express (`http://localhost:5000`) and Supabase PostgreSQL with `npm run seed:demo` (captured when the local Vite dev server ran on `:5173`, before configuring `:3000`).

### Authentication (`Login` & `Register`)
![Login page](screenshots/01-login.png)
![Registration page](screenshots/02-register.png)

### Events Dashboard & Search Filtering
![Upcoming Events dashboard](screenshots/03-events-dashboard.png)
![Filtered event search](screenshots/04-search-and-filters.png)

### Booking Dialog & My Bookings
![Booking confirmation dialog with live INR total](screenshots/05-booking-dialog.png)
![My Bookings with confirmed and cancelled status badges](screenshots/06-my-bookings.png)

### Admin Dashboard & Event Editing
![Admin Dashboard](screenshots/07-admin-dashboard.png)
![Admin Create and Edit Event](screenshots/08-admin-create-edit-event.png)

### Mobile Responsive Layout (`390px` viewport)
![Mobile layout](screenshots/09-mobile-layout.png)

---

## Submission Instructions (Git Bundle)

If submitting as a Git bundle instead of a public GitHub repository (after committing any optional items such as a local Docker PostgreSQL integration run or additional `/prompts` session logs):

```bash
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

---

## My AI Usage

### Tools used
- **Antigravity** (AI coding assistant)

### How I used them
- **Architecture & Monorepo Setup:** Used Antigravity to scaffold the TypeScript monorepo (`/backend` and `/frontend`), SQL migrations, `.githooks/commit-msg` co-author trailer enforcement, and single-command local dev runner (`npm run dev`).
- **Strict Test-First Development (Red → Green):** Collaborated test-first across every backend domain rule and React page — writing failing Jest/Supertest and Vitest/RTL suites before implementing `AuthService`, `EventService`, transactional `BookingService`, Zod validation, and SPA views.
- **Debugging & Environment Integration:** Used AI to diagnose and resolve Supabase Session Pooler TLS verification (`prod-ca-2021.crt` / `DATABASE_SSL_CA`), local port/CORS configuration (`localhost:3000` → `localhost:5000`), and Vercel deployment configs.
- **Quality Audit & Hardening:** Ran a read-only audit against the kata requirements and applied test-first fixes for SQL `ILIKE` wildcard escaping, `413` payload / `404` JSON error handling, live `BookingDialog` seat synchronization, admin edit partial-update safety, and focus-visible outlines.

### Reflection
Using AI during this assessment helped me speed up development while following the Red-Green-Refactor approach. It helped me understand how writing tests before implementation can improve code quality, reliability, and maintainability.
