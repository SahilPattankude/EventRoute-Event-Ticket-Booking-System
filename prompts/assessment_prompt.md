# TDD Kata: Event Ticket Booking System

## 1. Objective

Build a complete, production-quality, full-stack Event Ticket Booking System in the current empty folder, following the Incubyte TDD Kata assessment requirements.

Initialize a fresh Git repository. Follow strict Test-Driven Development (TDD), SOLID principles, clean architecture, security best practices, and meaningful documentation.

The Git history must clearly demonstrate genuine Red → Green → Refactor development. The development process is as important as the final application.

Do not reuse code or Git history from previous assessment projects or copy implementations from other repositories.

## 2. Technology Stack — Strictly Follow

### Project Structure
- Monorepo with `/backend` and `/frontend`.
- Each application has its own `package.json` and `package-lock.json`.
- Root README.md.

### Backend
- Node.js 24
- TypeScript with strict mode
- Express.js
- Supabase (PostgreSQL) as the persistent application database
- `pg` (node-postgres) with connection pooling
- Zod for request validation
- bcrypt for password hashing
- JWT for token-based authentication
- helmet (security headers), cors (restricted origin), express-rate-limit (login endpoint)
- Jest + ts-jest + Supertest for testing

### Frontend
- React
- TypeScript
- Vite
- HTML5 and CSS3
- Tailwind CSS v4
- React Router
- Lucide React for icons
- Vitest + React Testing Library

### Database Restrictions
- Do not use SQLite, MongoDB, or an in-memory database.
- Use Supabase exclusively as the hosted PostgreSQL provider for the application (dev and deployed) database.
- A local Docker PostgreSQL container (via `docker-compose.yml` in the repo) is permitted for the TEST database only. Never run tests against the Supabase application database.
- Do not use Supabase Auth or the supabase-js client. Implement authentication using JWT and bcrypt.
- The frontend must communicate exclusively with the Express REST API.
- Do not expose database credentials to the frontend.
- Do not change the technology stack without my approval.

## 3. Architecture and Clean Code

Follow a layered architecture:

`Routes → Controllers → Services → Repositories → PostgreSQL`

Responsibilities:
- Routes: Endpoint definitions and middleware.
- Controllers: HTTP request and response handling only.
- Services: Business logic, independent of Express.
- Repositories: Database queries and persistence.
- Interfaces: Repository contracts and dependency injection.
- Middleware: Authentication, authorization, validation and centralized error handling.
- Validators: Zod schemas.
- Configuration: Environment variables and database connection.
- Utilities: Shared reusable functions.

Requirements:
- Follow SOLID principles.
- Use dependency injection where appropriate.
- Repository interfaces must allow service-layer unit testing with fake repositories.
- Inject a `now()` clock dependency for deterministic date-related tests.
- Keep functions focused and maintainable.
- Add short, meaningful documentation comments to public functions.
- Use clear naming conventions.
- No `any` types, dead code, unnecessary abstractions or duplicated business logic.
- Keep application initialization (`app.ts`) separate from server startup (`server.ts`) so Supertest can test the application independently.

## 4. Database — Supabase PostgreSQL

Use version-controlled SQL migrations for all tables, constraints, indexes and relationships.

### Users Table
- id: UUID, primary key
- name
- email: unique
- password_hash
- role: user | admin
- created_at

### Events Table
- id: UUID, primary key
- code: unique
- name
- venue
- category: concert | conference | sports | theatre
- starts_at: TIMESTAMPTZ
- ticket_price: integer minor units (see Currency)
- seats_available: non-negative integer
- created_at
- updated_at

### Bookings Table
- id: UUID, primary key
- user_id: foreign key
- event_id: foreign key
- tickets: positive integer
- total_price: integer minor units
- booked_at
- status: confirmed | cancelled
- cancelled_at: nullable

### Currency
- Currency is INR. All monetary values are stored, transmitted by the API and accepted by the API as integer paise (1 INR = 100 paise). This includes `ticketPrice`, `totalPrice`, and the `minPrice` / `maxPrice` search filters.
- Only the frontend converts paise to rupees for display and rupees to paise for form input.

### Database Requirements
- Use UNIQUE, NOT NULL, CHECK and foreign key constraints where appropriate.
- Normalize email addresses before storage and lookup.
- Use parameterized SQL queries.
- Store timestamps consistently in UTC.
- Preserve historical booking prices even when event prices change.
- Add appropriate indexes for upcoming events, event search and user bookings.
- Use PostgreSQL transactions for operations involving multiple database changes.
- Use the same database client throughout each transaction.
- Use row-level locking or conditional UPDATE statements to prevent concurrent bookings from overselling seats.
- Ensure cancellation and seat restoration are atomic.
- Roll back failed transactions and release database clients correctly.
- Preserve booking history by rejecting deletion of events that have bookings with `409 EVENT_HAS_BOOKINGS`. Document this additional design decision.
- Migrations must `ENABLE ROW LEVEL SECURITY` on every table with no policies, so tables are inaccessible to public Supabase API clients. The backend's `pg` connection uses the postgres role and is unaffected.

## 5. Environment Configuration

Provide a `.env.example` with safe placeholders:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL=
TEST_DATABASE_URL=
JWT_SECRET=
JWT_EXPIRES_IN=24h
ADMIN_EMAIL=
ADMIN_PASSWORD=
CORS_ORIGIN=http://localhost:5173
```

Requirements:
- Validate required environment variables at startup. `JWT_SECRET` must be at least 32 characters.
- `DATABASE_URL` must be the Supabase SESSION POOLER connection string (pooler host, port 5432). Do not use the direct connection string (IPv6-only on many networks) or the transaction pooler (port 6543), which does not preserve session state.
- Document in the README how to obtain the Supabase session pooler connection string.
- Use a connection configuration compatible with Supabase and PostgreSQL transactions.
- Do not disable TLS certificate verification as a workaround.
- `TEST_DATABASE_URL` points to the local Docker Postgres from `docker-compose.yml`.
- Never hardcode credentials.
- Never commit actual `.env` files, passwords, database credentials or JWT secrets.
- Add appropriate `.gitignore` entries.
- Provide migration, admin seed and demo seed scripts.
- The admin seed script must be idempotent.
- Provide `npm run seed:demo` (idempotent, development only, refuses to run when NODE_ENV=production) that creates sample upcoming events so screenshots look realistic.
- Ask me for the required database configuration when necessary. Do not invent credentials or create external resources without permission.

## 6. Authentication, Authorization and Security

Implement:
- User registration and login.
- bcrypt password hashing.
- JWT Bearer token authentication.
- Role-based authorization.
- helmet, CORS restricted to `CORS_ORIGIN`, and a rate limit on `POST /api/auth/login`.

Roles: user, admin.

Rules:
- Registration always creates a normal user. Users cannot assign themselves the admin role.
- Seed an admin using ADMIN_EMAIL and ADMIN_PASSWORD.
- Reject duplicate email registration.
- Reject incorrect login credentials with a generic message.
- Reject missing, malformed, invalid or expired JWT tokens.
- Never return password hashes in API responses.
- Only admins can manage events and add seats.
- Only booking owners can cancel their bookings.

Authentication responses:

```json
{
  "token": "jwt-token",
  "user": { "id": "uuid", "name": "User Name", "email": "user@example.com", "role": "user" }
}
```

## 7. REST API Endpoints

### Authentication — Public

| Method | Endpoint | Description |
|---|---|---|
| POST | /api/auth/register | Register a user |
| POST | /api/auth/login | Authenticate a user |

### Events — Protected

| Method | Endpoint | Access |
|---|---|---|
| GET | /api/events | Authenticated user |
| GET | /api/events/search | Authenticated user |
| POST | /api/events | Admin |
| PUT | /api/events/:id | Admin |
| DELETE | /api/events/:id | Admin |

### Bookings — Protected

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/events/:id/book | Authenticated user |
| POST | /api/events/:id/add-seats | Admin |
| GET | /api/bookings/me | Authenticated user |
| POST | /api/bookings/:id/cancel | Booking owner |

### Event Listing and Search

GET /api/events:
- Return upcoming events only (starts_at > now), sorted by event date ascending.

GET /api/events/search supports any combination of:
- q: case-insensitive partial event name
- venue: case-insensitive partial venue name
- category
- from: start date/time
- to: end date/time
- minPrice, maxPrice (integer paise)

Search returns upcoming events only, consistent with the dashboard (so a date range entirely in the past returns an empty list). Document this decision, the date boundary behavior (inclusive/exclusive) and the price units.

Validate filter values and reject invalid date or price ranges (e.g. from > to, minPrice > maxPrice).

Register `/api/events/search` before `/api/events/:id` routes.

PUT /api/events/:id supports partial updates.

### Booking Request
```json
{ "tickets": 2 }
```

### Add Seats Request
```json
{ "seats": 50 }
```

## 8. Validation and Error Handling

Use Zod for all request validation: bodies, route parameters and search parameters.

Use centralized error handling. Every API error must follow:

```json
{ "error": { "code": "SNAKE_CASE_CODE", "message": "Human-readable error message" } }
```

HTTP status codes:
- 400: Invalid input or business rule violation
- 401: Missing or invalid authentication
- 403: Insufficient permissions or booking ownership violation
- 404: Resource not found
- 409: Duplicate or conflicting resource
- 500: Unexpected server error

Never expose database errors, credentials or stack traces to clients.

Error precedence (when several errors could apply, return the first that matches):
- Book: 404 EVENT_NOT_FOUND → 400 EVENT_ALREADY_STARTED → 400 invalid ticket count → 400 INSUFFICIENT_SEATS
- Cancel: 404 BOOKING_NOT_FOUND → 403 forbidden → 409 BOOKING_ALREADY_CANCELLED → 400 EVENT_ALREADY_STARTED
- Add seats: 401/403 → 404 EVENT_NOT_FOUND → 400 invalid seats

Validate:
- Required fields, email format, password requirements (min 8 characters)
- Positive ticket prices, valid categories, valid ISO datetime values
- Non-negative integer seat availability
- Positive integer ticket counts and seats to add
- Valid identifiers (UUIDs)
- Non-empty partial updates
- Invalid search filters

## 9. Mandatory Business Rules

Every business rule must have a genuine failing test before implementation.

### Rule 1: Unique Event Code
- No two events can share an event code.
- Creating or updating an event to an existing code returns `409 EVENT_CODE_TAKEN`.
- Updating an event to its own existing code is allowed.
- Enforce uniqueness at both application and database levels (map the Postgres unique violation to the 409).

### Rule 2: Valid Ticket Count
- Tickets must be whole numbers, minimum 1, maximum current seats_available.
- Invalid requests return 400 with a clear message.
- Assert that seats_available remains unchanged and no booking record is created after every invalid attempt.

### Rule 3: No Past Events
- Events with starts_at <= now cannot be booked. Return `400 EVENT_ALREADY_STARTED`.
- Test both past events and the exact start-time boundary.

### Rule 4: Successful Booking
A successful booking stores: user ID, event ID, number of tickets, total price at booking time (price at that moment × tickets), booking timestamp, status confirmed.

Booking decrements available seats atomically using PostgreSQL transactions and row-level locking or conditional updates.

Add a concurrency integration test using competing database connections (e.g. 10 parallel bookings of 1 ticket on an event with 5 seats → exactly 5 succeed) to prove seats cannot be oversold.

Test transaction rollback when booking persistence fails.

### Rule 5: Cancellation
- Only the booking owner can cancel. Non-owners receive 403.
- Cancellation is allowed only before the event starts; at or after start returns 400.
- Cancelling twice returns `409 BOOKING_ALREADY_CANCELLED`.
- Cancellation sets status to cancelled and records cancelled_at.
- Restore the booked tickets to available seats in the same transaction.
- Concurrent cancellation attempts must not restore seats twice.
- Cancelled bookings remain visible in booking history.

### Rule 6: Add Seats
- Admin only. Seats must be a whole number of at least 1.
- Increase seats_available atomically.
- Invalid requests do not change availability. Unknown events return 404.

### Rule 7: My Bookings
- Return only the authenticated user's bookings, including relevant event details.
- Sort newest first. Include confirmed and cancelled bookings.
- Preserve the original total price.

### Additional Required Tests
- Duplicate email registration; incorrect login password; password hash never returned.
- User cannot register as admin.
- Missing, invalid and expired JWT.
- Non-admin access to every admin endpoint.
- Unknown event and booking IDs.
- Event field validation and CRUD.
- Combined search filters.
- Upcoming event ordering.
- Booking history isolation between users.
- Event deletion with existing bookings.
- Login rate limiting.

## 10. Strict TDD Workflow — Critical

The assessment grades the development history, not just the completed application.

For every new behavior:

### RED
1. Write the failing test before implementing the behavior.
2. Execute the test.
3. Confirm it fails for the intended behavioral reason (not a compile error or broken configuration).
4. Commit the failing test, e.g. `test: reject booking when tickets exceed available seats`

### GREEN
1. Implement the minimum production code required to pass.
2. Run the new test, then the full relevant test suite. All must pass.
3. Commit, e.g. `feat: validate booking ticket count`

### REFACTOR
1. Improve structure, naming, duplication or maintainability where useful, keeping behavior unchanged.
2. Run the full test suite.
3. Commit meaningful refactoring, e.g. `refactor: extract booking validation logic`

### TDD Integrity Rules
- Never implement functionality before writing its failing test.
- Do not implement multiple future business rules in advance.
- Never fabricate test execution, coverage or Git history.
- Never weaken valid tests just to make them pass.
- Do not generate the complete application first and create artificial TDD commits afterward.
- Only deliberate `test:` Red commits may contain failing tests.
- Every Green and Refactor commit must have a passing test suite.
- Do not squash, backdate or rewrite commits.
- Use small, descriptive Conventional Commits.
- Do not create unnecessary refactor commits just to increase commit count.

### Implementation Order
1. Project scaffolding, test infrastructure, docker-compose test DB, commit-msg hook
2. Database migrations and repository foundations
3. Authentication
4. Authorization
5. Event CRUD and unique event code
6. Event listing and search
7. Booking validation
8. Atomic booking and concurrency
9. Add seats
10. My bookings
11. Cancellation
12. Frontend authentication
13. Events dashboard and filters
14. Booking dialog
15. My Bookings page
16. Admin dashboard
17. Integration verification
18. Documentation and submission preparation

Apply test-first development to frontend behavior as well. Pause after each numbered phase so I can review.

## 11. Git and AI Co-authorship

Initialize a fresh Git repository in the current folder. The first commit must be created after the assessment was received.

Use Conventional Commit prefixes: test, feat, refactor, fix, chore, docs.

Every AI-assisted commit must contain two blank lines followed by the co-author trailer:

```text
Co-authored-by: <Actual AI Tool Name> <AI@users.noreply.github.com>
```

Replace the placeholder with the actual AI tool used. If multiple AI tools contributed to a commit, include a trailer for each.

Enforce this mechanically: add a committed `.githooks/commit-msg` script that rejects any commit message lacking a `Co-authored-by:` trailer, and enable it with `git config core.hooksPath .githooks` (document this in the README). Also verify trailers are present in actual commit messages with `git log`.

Do not invent human contributions or claim that I manually implemented code when I did not.

Do not push to any remote repository without my explicit approval.

## 12. Backend Testing

Use Jest, ts-jest and Supertest.

### Unit Tests
- Test services independently with fake repositories implementing the repository interfaces.
- Inject a deterministic clock.
- Cover successful operations, failure paths and boundary conditions.

### Integration Tests
- Use a real PostgreSQL test database: the local Docker container configured via `TEST_DATABASE_URL`.
- Never run destructive tests against the application (Supabase) database. Refuse to run if `TEST_DATABASE_URL` equals `DATABASE_URL`, or if it does not point to a local/dedicated test database.
- Apply migrations to the test database before the suite.
- Run integration tests in band (`--runInBand`) and TRUNCATE all tables (RESTART IDENTITY CASCADE) between tests.
- Concurrency tests open multiple pool connections to the same test database.
- Close all connections after tests.
- Do not silently fall back to an in-memory database.

Test actual database constraints, transaction rollback, concurrent booking and concurrent cancellation.

### Scripts and Coverage
Provide `npm test`, `npm run test:coverage`, `npm run typecheck`, `npm run build`.

Aim for at least 90% backend coverage across statements, branches, functions and lines. Do not inflate coverage by excluding meaningful logic. Report actual numbers and disclose any shortfall.

## 13. Frontend Application

Build a modern, polished, responsive SPA using React, TypeScript, Vite and Tailwind CSS v4.

### Pages

#### Login
Email and password, form validation, loading state, clear API errors, redirect after success.

#### Register
Name, email, password, confirm password; client-side and server-side validation; password visibility toggle; loading and error states.

#### Events Dashboard
- Responsive event cards: name, code, venue, category, date, time, price (INR) and available seats.
- Search bar, category filter, venue filter, date range filter, price range filter (entered in rupees, sent as paise), clear filters.
- Loading skeletons, empty and error states, distinct category colors.
- Each card has a Book button, disabled when the event is sold out or has already started, with a visible reason.

#### Booking Dialog
- Event details, ticket-count input (min 1, max available seats), live total price, validation, confirm button.
- Prevent duplicate submissions; success and error feedback.
- Refresh availability after booking; handle availability changes caused by other users.

#### My Bookings
- All bookings of the authenticated user with event details, booking date, tickets and total price.
- Confirmed and cancelled status badges.
- Cancel shown only for confirmed bookings whose event has not started, with a confirmation step.
- Refresh booking status and availability after cancellation.

#### Admin Dashboard
- Create, edit, delete (with confirmation) events; add seats; view availability.
- Validate all forms; show clear API success and error messages (e.g. duplicate event code inline).
- Hide admin navigation and routes from normal users.

If admins need to manage past events, provide a documented, protected admin-only listing endpoint without changing the public upcoming-events behavior. Write its tests first.

### Authentication
- React Auth Context; JWT stored in memory and localStorage; restore auth on refresh.
- Attach Bearer tokens to protected API requests.
- Protected routes and admin-only routes.
- Handle expired or invalid sessions; clear state on logout.
- Backend authorization is the security boundary.
- Avoid unsafe HTML rendering and document the localStorage token trade-offs.

### Design Requirements
- Original, professional event-booking interface; mobile-first responsive design.
- Consistent typography, spacing and color system; Lucide icons, no decorative emojis.
- Accessible labels, visible keyboard focus, keyboard-accessible dialogs with focus management, sufficient contrast.
- Loading, empty, success and error states; no broken navigation or placeholder functionality.
- Display money consistently as INR, converting paise correctly.

Use the Vite dev proxy for `/api` requests to the backend.

## 14. Frontend Testing

Use Vitest and React Testing Library. Write failing tests before implementing the behavior.

Cover: login and registration validation; protected and admin route behavior; event card rendering; Book disabled when sold out; Book disabled when started; ticket count below minimum, above available seats, non-integer; live total calculation; booking submission; API error display; Cancel visible for eligible bookings, hidden for cancelled bookings, hidden for started events; admin form validation; loading and empty states; paise/rupee conversion.

Use mocked API responses for component tests.

Provide `npm test` (non-interactive), `npm run test:coverage`, `npm run typecheck`, `npm run build`.

## 15. Recommended Project Structure

```text
event-ticket-booking-system/
├── .githooks/
│   └── commit-msg
├── backend/
│   ├── src/
│   │   ├── config/ database/ routes/ controllers/ services/
│   │   ├── repositories/ interfaces/ middleware/ validators/
│   │   ├── types/ utils/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── migrations/
│   ├── scripts/            (migrate, seed:admin, seed:demo)
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   ├── docker-compose.yml  (test database)
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   │   ├── components/ pages/ context/ hooks/ services/ types/ utils/ tests/
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── prompts/
├── screenshots/
├── README.md
├── TEST_REPORT.md
└── .gitignore
```

Adjust internal structure only when it improves maintainability without violating the required architecture.

## 16. README Documentation

Create a comprehensive root README.md containing: project overview; features; technology stack; architecture explanation; database schema and relationships; prerequisites; backend and frontend setup; Supabase project configuration (session pooler string); dedicated test database setup (`docker compose up -d`); environment variables; migration, admin seed and demo seed commands; dev server commands and ports; testing commands; actual coverage summary; API reference table with auth and request requirements; example requests and responses; business rules; concurrency and transaction handling; design decisions and known limitations (including INR/paise, upcoming-only search, delete-with-bookings → 409, RLS on, localStorage token trade-offs); commit-msg hook setup; actual screenshots; Git bundle submission instructions.

Include a section titled exactly:

## My AI Usage

With these headings:

### Tools used
List the AI tools actually used during this assessment.

### How I used them
Describe actual AI contributions to planning, implementation, testing, debugging, documentation and refactoring. Do not invent activities.

### Reflection
TODO: To be completed by me personally in my own words before submission. Do not generate or fabricate my reflection.

## 17. AI Chat History — Mandatory Submission Requirement

Create a `/prompts` directory at the repository root.

- Preserve AI conversations exactly as exported or saved by the original tool.
- Include every session used for planning, coding, testing, debugging and documentation, including the original ChatGPT/Claude planning conversations and a copy of this prompt.
- Accept original formats (.md, .json, .jsonl, .txt) or public share links.
- Do not summarize, rewrite, convert, edit or fabricate history. Only redact credentials, personal information and local file paths.
- If a tool cannot export its history, instruct me to paste the complete conversation into a file named after the tool.
- If you cannot access or export a conversation, identify it as a manual task for me.
- Do not claim the history is complete unless it has been verified.

Summarized or edited history may result in immediate rejection.

## 18. Test Report

Create a root `TEST_REPORT.md` containing actual executed results: backend and frontend suites, passed and failed counts, statement/branch/function/line coverage, concurrency test results, type-check and production build results, commands executed, known limitations, and any failed or unexecuted checks. Do not fabricate results.

## 19. Application Screenshots

Create a `/screenshots` directory with actual screenshots of: login, registration, events dashboard, search and filtering, booking dialog, My Bookings, admin dashboard, event create/edit, mobile layout (use the demo seed for realistic data). Embed them in README.md. Do not use generated mockups. If screenshot capability is unavailable, ask me to capture them manually and mark them pending.

## 20. Submission Requirements

### Option 1: Public GitHub Repository
Fresh public repo with complete source, genuine TDD history, README, test report, screenshots and complete AI history.

### Option 2: Git Bundle
```bash
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```
Ensure everything is committed first.

Do not push, create the final bundle or deploy without my approval. Deployment is optional (brownie points); keep the app deployment-ready.

## 21. Final Verification and Definition of Done

Before declaring completion, verify: all endpoints implemented; Supabase connected via session pooler; data persists after restart; migrations and admin seed work; registration, login, admin event CRUD, search and filters work; booking decrements seats; invalid bookings change nothing; concurrent bookings cannot oversell; booking history correct; cancellation restores seats exactly once; unauthorized operations rejected; password hashes never exposed; RLS enabled on all tables; helmet, CORS and login rate limit active; backend and frontend `npm test` pass; coverage measured and reported; type checks and production builds pass; both dev servers run; app is responsive and accessible; real end-to-end flows verified; Git history shows genuine Red → Green → Refactor; every commit has the co-author trailer; no secrets committed; README and TEST_REPORT are complete except for explicitly identified manual tasks; screenshots and AI history included or marked pending; working tree clean.

Provide a final report: completed features, test results, actual coverage, build results, commit count, TDD history summary, known limitations, remaining manual tasks. Do not declare the assessment submission-ready while mandatory deliverables are missing.

## 22. Execution Restrictions

- Work only inside the current project folder; use project-local dependencies.
- Do not install global packages or modify system configuration.
- Ask before: operations outside the project folder; connecting to or modifying external database resources; running migrations against Supabase; starting Docker containers for the first time; pushing to a remote; deploying; deviating from the stack.
- Do not fabricate implementation progress, test results or Git commits.

Start by inspecting the current folder, confirming it is empty, checking the Node.js version, initializing Git, enabling the commit-msg hook, and establishing the test infrastructure. Then proceed incrementally using strict Red → Green → Refactor.

Stop and request the required Supabase and test database configuration before performing database-dependent operations.