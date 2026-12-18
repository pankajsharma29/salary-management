# Design Notes

## 1. Architecture overview

Single deployable service: Express serves the JSON API and the built
React app. SQLite is the database.

```mermaid
flowchart LR
  Browser["React SPA (MUI)"] -->|JSON over HTTPS| API["Express API"]
  API --> MW["Middleware: auth, validation, errors"]
  MW --> Ctrl["Controllers"]
  Ctrl --> Svc["Services (business logic)"]
  Svc --> Repo["Repositories (SQL only)"]
  Repo --> DB[("SQLite, WAL mode")]
  Svc --> Cache["In-memory insights cache"]
```

Layer rules:

- **Controllers** translate HTTP to service calls. No business logic.
- **Services** hold business rules (outliers, salary changes). They never
  write SQL, so they can be unit tested with a fake repository.
- **Repositories** hold all SQL and return plain objects.

## 2. Project structure

```
backend/
  src/
    config/        env parsing and validation
    db/            connection, migrations/, seeds/
    modules/
      auth/
      employees/   routes, controller, service, repository, schema, tests
      salary/
      insights/
    middleware/    auth, error handler, validation, logging
    utils/         errors, money helpers
    app.js         builds the Express app (testable)
    server.js      starts listening
frontend/
  src/
    api/           fetch client and per-feature calls
    features/      employees/, insights/, auth/
    components/    shared UI
    theme/         MUI theme
docs/
```

Feature modules keep everything for one concept together, which scales
better than grouping by technical type.

## 3. Data model

| Table            | Key columns                                                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `countries`      | `code` (PK), `name`, `currency`, `locale`                                                                                               |
| `fx_rates`       | `currency` (PK), `rate_to_usd`, `effective_date`                                                                                        |
| `employees`      | `id`, `code` (unique), `name`, `email` (unique), `job_title`, `department`, `country_code`, `hire_date`, `status`, `salary`, `currency` |
| `salary_history` | `id`, `employee_id`, `old_salary`, `new_salary`, `currency`, `effective_date`, `reason`, `changed_by`, `created_at`                     |
| `users`          | `id`, `email`, `password_hash`                                                                                                          |

Indexes: `country_code`, `department`, `job_title`, `status`, plus a
composite `(job_title, country_code)` for insights, and an index to
support name search. Final choices are measured in the performance commit.

## 4. Architecture decision records

### ADR-1: Stack

**Decision:** Node, Express, plain JavaScript, `better-sqlite3`; React with
Vite and MUI.
**Why:** Mandated by the brief (JavaScript, SQLite). `better-sqlite3` is
synchronous, fast and has simple transactions.
**Alternatives:** Async `sqlite3` driver (slower, callback noise); an ORM
(extra weight, hides the SQL we want to reason about).

### ADR-2: Money as integers in whole currency units

**Decision:** Store annual gross salary as an integer in whole units
(rupees, dollars, pounds, euros).
**Why:** Floats cause rounding errors. Annual salaries do not need
minor units, so whole units avoid extra conversion code.
**Trade-off:** Cannot represent cents or paise. Acceptable for annual
figures; revisit if payroll is added.

### ADR-3: Current salary on `employees`, history append-only

**Decision:** Keep the current salary on `employees` and write every
change to `salary_history` in the same transaction.
**Why:** List views and insights read one table with no joins or "latest
row" subqueries. History stays a complete audit trail.
**Trade-off:** Two writes per change. The transaction keeps them
consistent.

### ADR-4: Local currency per employee, USD for org totals

**Decision:** Compare salaries within a country in local currency. Convert
to USD with a static `fx_rates` table only for org-wide totals, and show
the rate date in the UI.
**Why:** Mixing currencies gives wrong numbers. A static table keeps tests
deterministic.
**Trade-off:** Rates go stale. Mitigated by showing the date; a scheduled
fetch is future work.

### ADR-5: Outlier rule

**Decision:** Flag a salary more than 30% above or below the median of
the same job title in the same country. Skip groups smaller than 5 and
show "insufficient data".
**Why:** Simple to explain to a non-technical HR manager. Same country
avoids false flags from pay-scale differences. Small groups make a
median unreliable.
**Constants:** `OUTLIER_THRESHOLD = 0.3`, `MIN_GROUP_SIZE = 5`.

### ADR-6: Medians in the service layer

**Decision:** SQLite has no percentile function, so fetch grouped salaries
and compute medians in JavaScript.
**Why:** At 10,000 rows this takes milliseconds and the code is easy to
unit test.
**Trade-off:** Does not scale to millions of rows. At that point move to a
database with percentile support or a read model.

### ADR-7: Authentication

**Decision:** One HR user, password hashed with bcrypt, JWT in an
httpOnly cookie, middleware protecting every `/api` route except login.
**Why:** Salary data is highly sensitive. Single persona means roles and
user management would be over-building. The user id also fills
`changed_by` in the history.
**Alternatives:** No auth (unsafe); full RBAC (out of scope, documented as
future work).

### ADR-8: Frontend performance

**Decision:**

- Route-level code splitting with `React.lazy`
- MUI `Table` with server-side pagination instead of DataGrid
- No chart library; small SVG/CSS bar components
- Named imports for MUI and icons
- System font stack, TanStack Query, debounced search

**Why:** Keeps initial JavaScript under about 150 KB gzipped. DataGrid and
chart libraries are among the heaviest dependencies and we need only
simple tables and bars.
**Trade-off:** A little more custom UI code to maintain.

### ADR-9: Backend performance

**Decision:** WAL mode, prepared statements, indexes on filter and sort
columns, list queries select only needed columns, gzip compression,
long-lived cache headers on hashed assets, in-memory insights cache
invalidated on any salary change, seed in one transaction with batched
inserts.
**Why:** Meets the success criteria with minimal moving parts.

### ADR-10: Deployment

**Decision:** One Docker service on Render. Express serves the built
frontend. The database is seeded on first boot.
**Why:** Simplest deploy for a demo.
**Trade-off:** Free-tier disks are ephemeral, so data resets on restart.
Seeding on boot makes the demo self-healing. A persistent volume (for
example on Fly.io) is the upgrade path.

## 5. Code standards

- ESLint and Prettier enforced in CI; 80-character lines, one statement
  per line.
- Small single-purpose functions and named constants.
- JSDoc on public service functions; comments explain why, not what.
- CSS through the MUI theme and `sx` for one-off layout. Repeated styles
  become small named styled components.
- Tests: short, one behaviour each, descriptive names, no network or
  real clock.

## 6. Testing strategy

- **Unit:** services with fake repositories (salary change rules,
  outliers, median, FX conversion, validation).
- **API:** Supertest against an in-memory SQLite database.
- **Frontend:** Vitest and React Testing Library on login, employee table
  and salary change flow.
- Seed uses a fixed random seed so data and tests are reproducible.
