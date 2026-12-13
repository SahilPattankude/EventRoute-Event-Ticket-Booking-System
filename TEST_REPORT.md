# Test Report

## Summary

| Layer | Suite Command | Executed Status | Passed / Failed | Coverage (Stmts / Branch / Funcs / Lines) |
|---|---|---|---|---|
| Backend Unit & Supertest API | `npm run test:unit -- --runInBand --coverage` | Executed & Passed | 17 suites / 66 tests passed, 0 failed | 94.26% / 81.93% / 97.69% / 94.33% |
| Backend PostgreSQL Integration & Concurrency | `npm run test:integration` | **Pending Execution** | 0 executed (requires local PostgreSQL via `TEST_DATABASE_URL`) | — |
| Backend Typecheck | `npm run typecheck` | Executed & Passed | 0 errors | — |
| Backend Production Build | `npm run build` | Executed & Passed | Compiled cleanly | — |
| Frontend Component & Routing Tests | `npm run test:coverage` | Executed & Passed | 8 files / 24 tests passed, 0 failed | 93.42% / 83.04% / 83.50% / 93.42% |
| Frontend Typecheck | `npm run typecheck` | Executed & Passed | 0 errors | — |
| Frontend Production Build | `npm run build` | Executed & Passed | Built cleanly (`vite build`) | — |

---

## Executed Backend Unit & API Results

Command executed in `/backend`:

```bash
npm.cmd run test:unit -- --runInBand --coverage
```

- **Test Suites:** `17 passed, 17 total`
- **Tests:** `66 passed, 66 total`
- **Uncovered / Shortfall Notes:**
  - Overall statement coverage (`94.26%`), function coverage (`97.69%`), and line coverage (`94.33%`) exceed 90%.
  - Overall branch coverage (`81.93%`) is below 90%, primarily due to defensive edge branches in controllers (`bookingController.ts`, `eventController.ts`), `pool.ts`, `env.ts`, `jwtTokenService.ts` fallbacks, and live PostgreSQL transaction edge branches not executed without a running PostgreSQL instance.

### Covered Test Suites (`backend/tests/unit`)
- `app.test.ts` — Express health endpoint, `helmet` security headers, multi-origin `CORS_ORIGIN` parsing, and JSON `404 NOT_FOUND` catch-all
- `env.test.ts` — Environment schema validation (`JWT_SECRET >= 32 chars`, URL/host validation, `validateTestDatabaseUrl` safeguards)
- `database.test.ts` — `PgTransactionManager` (`BEGIN`/`COMMIT`/`ROLLBACK` and client release), `runMigrations` ordering/idempotency, `ENABLE ROW LEVEL SECURITY` check on `001_initial_schema.sql`, and `buildPoolConfig` strict TLS / `DATABASE_SSL_CA` & `.crt` loading
- `repositories.test.ts` — Parameterized SQL generation, `ILIKE` wildcard escaping (`%`, `_`, `\`), email normalization, Postgres `23505` / `23503` error mapping, locking, and atomic seat updates
- `authService.test.ts` — Normal user registration, case-insensitive duplicate email checks, bcrypt verification, generic invalid login response, and JWT expiry/verification
- `authRoutes.test.ts` — Public `/api/auth/register` & `/api/auth/login` Supertest routes, passwordHash omission, and login rate limiting (`429`)
- `authMiddleware.test.ts` — Missing/malformed/expired Bearer tokens (`401`) and `requireRole('admin')` (`403`)
- `eventService.test.ts` — Event CRUD, partial updates, own-code retention, unique code conflicts (`409`), admin past-event listing, and booking-safe delete rejection (`409 EVENT_HAS_BOOKINGS`)
- `eventRoutes.test.ts` — Admin authorization enforcement on every admin endpoint, UUID validation, and CRUD HTTP responses
- `eventSearch.test.ts` — Upcoming-only event listing ordering and combined search filter validation (`from > to`, `minPrice > maxPrice`)
- `bookingValidation.test.ts` — Exact booking precedence (`404 EVENT_NOT_FOUND` -> `400 EVENT_ALREADY_STARTED` -> `400 invalid ticket count` -> `400 INSUFFICIENT_SEATS`), start-time equality boundary, and non-mutation on failure
- `bookingAtomic.test.ts` — Transactional booking (`ticketPrice * tickets`), row locking, and rollback when persistence fails
- `addSeats.test.ts` — Admin `add-seats` precedence (`401/403 -> 404 -> 400`), atomic seat increments, and non-mutation on invalid counts
- `myBookings.test.ts` — User isolation, newest-first sorting, confirmed & cancelled inclusion, and historical `totalPrice` preservation
- `cancelBooking.test.ts` — Exact cancellation precedence (`404 -> 403 -> 409 BOOKING_ALREADY_CANCELLED -> 400 EVENT_ALREADY_STARTED`), atomic seat restoration, and start-time boundary
- `seeder.test.ts` — Idempotent admin seeder and non-production guard on `seedDemoEvents`
- `errorHandler.test.ts` — Standardized error JSON structure, `INVALID_JSON` (`400`), `PAYLOAD_TOO_LARGE` (`413`), and opaque `INTERNAL_SERVER_ERROR` (`500`)

---

## Executed Frontend Results

Command executed in `/frontend`:

```bash
npm.cmd run test:coverage
```

- **Test Files:** `8 passed (8)`
- **Tests:** `24 passed (24)`
- **Coverage:** `93.42%` Statements / `83.04%` Branches / `83.50%` Functions / `93.42%` Lines
- **Build (`npm run build`):** `dist/index.html` (`0.95 kB`), CSS (`23.66 kB`), JS (`336.42 kB`) via `tsc -b && vite build`.

### Covered Frontend Suites (`frontend/src/tests`)
- `apiClient.test.ts` — Optional hosted `VITE_API_BASE_URL` prefixing and relative `/api` fallback
- `currency.test.ts` — INR paise formatting (`formatInrFromPaise`), rupee-to-paise conversion, and validation
- `authPages.test.tsx` — Login/Register client-side validation (including empty confirm password), API error banners, password visibility toggle, and redirect on success
- `eventsDashboard.test.tsx` — Event card rendering in INR, sold-out/started disabled Book buttons with reasons, rupee-to-paise search filters, clear filters, live `BookingDialog` availability sync on refresh, mobile `Navbar` flex-wrap responsiveness, and admin nav hiding
- `bookingDialog.test.tsx` — Min/max/non-integer validation, live INR calculation, single booking submission, concurrent availability error handling, and availability refresh
- `myBookingsPage.test.tsx` — Confirmed/cancelled badges, Cancel visibility rules (hidden for cancelled and started bookings), confirmation modal, refresh on cancel, and empty state
- `adminDashboard.test.tsx` — Admin create validation & `EVENT_CODE_TAKEN` inline error, edit flow (omitting unchanged `seatsAvailable`), add-seats validation (`>= 1`), delete confirmation `<dialog>`, and `EVENT_HAS_BOOKINGS` error display
- `App.test.tsx` — Unauthenticated redirect to `/login`, normal user blocked from `/admin`, admin user allowed on `/admin`, and SVG favicon link in `index.html`

---

## Verified Live Database & End-to-End Application Flows

- **Supabase Session Pooler (`backend/src/database/pool.ts`):** Connected with strict TLS verification (`rejectUnauthorized: true` + `backend/certs/prod-ca-2021.crt`) and applied `001_initial_schema.sql` (`npm run migrate`), seeded admin (`npm run seed:admin`), and seeded demo events (`npm run seed:demo`).
- **Live Browser End-to-End Walkthrough (`http://localhost:5173` → `http://localhost:5000`):** Verified user registration (normal role, Admin nav hidden), event listing & multi-filter search, ticket booking dialog with live INR total and seat decrement, `My Bookings` cancellation with seat restoration, Admin login, and Admin Dashboard event edit form; all 9 screenshots saved in `/screenshots`.

## Pending / Unexecuted Verification

1. **PostgreSQL Integration & Concurrency Suite (`backend/tests/integration/bookingSystem.integration.test.ts`)**:
   - Implemented and TypeScript-checked (`npm run typecheck` and `npm run build` pass), covering RLS enforcement on all tables, Postgres unique/FK constraints (`23505`/`23503`), transaction rollback, **10 parallel bookings on competing connections for 5 seats (exact 5/5 split)**, and **5 parallel cancellations on competing connections (seats restored once)**.
   - **Pending execution:** Requires Docker Desktop (`docker compose up -d` in `/backend`) or a dedicated local PostgreSQL test database configured via `TEST_DATABASE_URL` in `backend/.env` (never run against Supabase).
