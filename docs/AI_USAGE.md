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

## Entry template

```
## N. Title (commit)
**Intent:**
**What AI produced:**
**What went wrong / what I changed:**
**How I verified it:**
```
