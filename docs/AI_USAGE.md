# AI Usage Log

How AI tools were used on this project, what they got wrong, and what was
checked or corrected by hand. Entries are in the order the work happened.

**Tool:** Claude (chat), used for planning, scaffolding and code generation.
**Working rule:** AI proposes, I review the diff, run lint, tests and the
app, and only then commit. Nothing is committed that I cannot explain.

## 1. Planning and scope (commit 1)

**Intent:** turn the assessment brief and job description into a plan,
a one-page requirements document and design notes.

**What AI produced:** product framing, scope table, architecture, commit
roadmap, requirements draft, ADRs.

**What I changed:**

- The first plan was India-only. I re-read the brief, saw "multiple
  countries", and had the plan redone around local currency per employee
  with a static FX table for USD totals.
- Proposed six countries; I cut it to four (India, US, UK, Germany). Four
  currencies prove the design and adding a country is a config change.
- Asked for plain-language explanations of median, outliers and history
  before agreeing to the outlier rule (30% from the median of the same
  title and country).
- Kept the "deliberately left out" section because the brief asks for it.
- Asked for clean multi-line code and a performance focus, which led to
  the no-DataGrid, no-chart-library and code-splitting decisions (ADR-8).

## 2. Scaffold (commit 2)

**Intent:** monorepo with lint, formatting, tests, CI and app skeletons.

**What went wrong, and the fix:**

- `eslint-plugin-react` does not support ESLint 10. The install failed
  with a peer dependency error. Fix: pinned ESLint 9 instead of forcing
  the install.
- The first CI run failed at `prettier --check`. The docs written earlier
  were not in the AI's local check, so they were never formatted. Fix:
  ran `npm run format` and committed separately.
- The empty frontend already measured 139.5 KB gzipped against a 150 KB
  target. The target was an estimate. Decision: measure properly in the
  performance commit and report the real number.

## 3. Database and seed (commit 3)

**Intent:** schema, migrations, country and FX config, deterministic seed
of 10,000 employees with salary history.

**Decisions where I departed from the first plan:**

- The plan said "seeded faker". The seed also runs on first boot in
  production, so a large dependency would ship to production. A 40-line
  seeded generator (mulberry32) and small name pools do the job with no
  dependency.
- The generator is a pure function (options in, rows out) and the database
  code only inserts. That made it unit-testable without a database.
- Salary history is built backwards from the current salary, so the last
  history row always equals the current salary.
- Added a `joining` reason to the history so every employee has a starting
  row. Salary changes made through the app use appraisal, promotion or
  correction.
- About 1.5% of employees are placed far outside their pay band on purpose,
  so outlier detection has real cases to find.

**How I verified it:**

- 36 backend tests pass; the full 10,000-employee seed runs inside a test.
- Same seed in two separate processes gives an identical SHA-1 of all rows.
- Seed takes about 470 ms for 10,000 employees and about 39,900 history
  rows (three runs, local machine).
- No job title and country group has fewer than 5 people (92 groups, the
  smallest has 17), so the outlier rule applies everywhere.
- About 1.4% of employees fall outside the 30% outlier rule.

## 4. Install and packaging problems after commit 3

**Intent:** get commit 3 running on my Windows machine with Node 24.

**What went wrong, and the fix:**

- `npm ci` failed with a node-gyp error asking for Visual Studio. AI had
  said better-sqlite3 needs no compiler because it ships prebuilt
  binaries, but had only tested `npm install`. `npm ci` installs from the
  lockfile, which does not record `gypfile: false`, so npm ran
  `node-gyp rebuild` anyway. AI reproduced the failure from a clean copy.
  Fix: a root `.npmrc` with `ignore-scripts=true`, then a clean `npm ci`,
  lint, tests, build and seed all passed. This also means CI and Docker
  need no C++ toolchain.
- Tests then failed with "Cannot find module ./data/countryProfiles.js".
  The zip AI gave me excluded `*/data/*` to keep a local database folder
  out, but the pattern also matched `backend/src/db/seeds/data/`. Fix: the
  three files were sent separately. From then on every package is applied
  over the previous state in a clean folder and the whole suite is run
  before I receive it.

**How I verified it:** `npm run seed -w backend` on my machine wrote 10,000
employees and 39,874 history rows, the same counts as AI's environment, so
the seed is deterministic across machines.

## 5. Employees API (commit 4)

**Intent:** list with search, filters, sorting and server-side pagination,
plus create, read, update and deactivate.

**What AI produced:** the layered design (schema, repository, service,
controller, routes), zod validation, central error handling and the tests.

**Decisions I reviewed:**

- Salary, country, hire date and status are not editable through PATCH.
  Salary needs history, country would change the currency, hire date is
  the date of the joining salary, and status has its own endpoints. This
  keeps the audit trail from being bypassed.
- Job title and department are free text, because a fixed list would block
  new titles. Trade-off: typos can split a title into two groups. The UI
  will suggest existing values.
- Sorting accepts only a fixed list of fields, and a search for `%` is
  treated as plain text.

**What went wrong / what was fixed:**

- Malformed JSON would have produced a 500 error. It now returns a clear
  400, with a test.
- While smoke-testing, the error for a rejected field had an empty field
  name. Fixed so the response names the field.

**How I verified it:**

- 97 backend tests: schema tests, service tests with a fake repository,
  and API tests against an in-memory database.
- On the real 10,000-row database every endpoint answered in under 10 ms
  (list, last page, search, filter and sort).
- Checked the query plans for the main queries.

## 6. Salary changes (commit 5)

**Intent:** change a salary and keep a complete, ordered history.

**What AI produced:** the endpoints, the rules, the transactional
repository method and the tests.

**Decisions I reviewed:**

- The salary update and the history row are written in one transaction,
  guarded so a stale read cannot overwrite a newer salary.
- A change cannot be dated before the previous one or in the future, so
  history stays ordered. One day of tolerance covers my time zone being
  ahead of the UTC server.
- History has no edit or delete endpoint. A mistake is fixed with a new
  change whose reason is `correction`.
- Inactive employees cannot receive salary changes.

**What went wrong / what was fixed:**

- Nine of the AI's API tests failed with a 409. They assumed employee 1
  was active, but the seed makes about 5% of employees inactive on
  purpose. I confirmed the service was right and the tests were wrong, and
  made the tests choose an active employee from the data.

**How I verified it:**

- 133 backend tests pass.
- Mutation check: I temporarily removed the transaction and the rollback
  test failed (salary left at 42,900 instead of 39,000), then restored it.
  This proves the test guards the behaviour.
- On the real 10,000-row database a history request took about 7 ms and a
  salary change about 11 ms, and repeating the same change was refused.

## 7. Insights (commit 6)

AI designed the pure calculation functions, the cache and the endpoints. One of its tests used a threshold of 4, below the API's minimum of 5, and failed; I fixed the test, not the rule, and added exact-boundary cases. I verified correctness three ways: hand-checked expected numbers on a small dataset, a cross-check of payroll against independent SQL on the full seed, and two mutation checks (cache never cleared, > changed to >=) that both made tests fail.

## Entry template

```
## N. Title (commit)
**Intent:**
**What AI produced:**
**What went wrong / what I changed:**
**How I verified it:**
```
