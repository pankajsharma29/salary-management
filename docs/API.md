# API Reference

All endpoints are under `/api`. Request and response bodies are JSON.
Authentication is added in a later commit; it will protect every route
except login and health.

## Conventions

- Success: `{ "data": ... }`, and lists also include `pagination`.
- Errors: `{ "error": { "code", "message", "details?" } }`.
- Salaries are integers in whole currency units (see ADR-2). The currency
  is always the one of the employee's country.

| Status | Code               | Meaning                            |
| ------ | ------------------ | ---------------------------------- |
| 400    | `VALIDATION_ERROR` | Invalid input; `details` per field |
| 400    | `INVALID_JSON`     | Body is not valid JSON             |
| 404    | `NOT_FOUND`        | Unknown employee or route          |
| 409    | `CONFLICT`         | Email already in use               |
| 500    | `INTERNAL_ERROR`   | Unexpected; details only in logs   |

## Employees

| Method | Path                            | Purpose                             |
| ------ | ------------------------------- | ----------------------------------- |
| GET    | `/api/employees`                | Search, filter, sort, page          |
| GET    | `/api/employees/filter-options` | Values for filter dropdowns         |
| GET    | `/api/employees/:id`            | One employee                        |
| POST   | `/api/employees`                | Create (records joining pay)        |
| PATCH  | `/api/employees/:id`            | Edit name, email, title, department |
| POST   | `/api/employees/:id/deactivate` | Mark inactive (kept for audit)      |
| POST   | `/api/employees/:id/reactivate` | Mark active again                   |

### List query parameters

| Parameter    | Values                                                                              | Default |
| ------------ | ----------------------------------------------------------------------------------- | ------- |
| `search`     | Text matched against name, email and code (case-insensitive)                        | none    |
| `country`    | `IN`, `US`, `GB`, `DE`                                                              | none    |
| `department` | Exact department                                                                    | none    |
| `jobTitle`   | Exact job title                                                                     | none    |
| `status`     | `active`, `inactive`                                                                | none    |
| `sortBy`     | `name`, `code`, `jobTitle`, `department`, `country`, `hireDate`, `salary`, `status` | `name`  |
| `sortOrder`  | `asc`, `desc`                                                                       | `asc`   |
| `page`       | 1 or more                                                                           | `1`     |
| `pageSize`   | 1 to 100                                                                            | `25`    |

Sorting by `salary` compares raw numbers, so it is only meaningful inside
one country (one currency). Filter by country first.

### Create body

```json
{
  "name": "Asha Rao",
  "email": "asha.rao@acme.example",
  "jobTitle": "Software Engineer",
  "department": "Engineering",
  "countryCode": "IN",
  "hireDate": "2026-01-15",
  "salary": 2400000
}
```

### Deliberately not editable through PATCH

- **Salary:** changes go through the salary endpoint below so every change
  is recorded in the history.
- **Country and currency:** changing country would change the currency.
- **Hire date:** it is the date of the joining salary in the history.
- **Status:** use the deactivate and reactivate endpoints.

## Salary changes and history

| Method | Path                                | Purpose                      |
| ------ | ----------------------------------- | ---------------------------- |
| POST   | `/api/employees/:id/salary-changes` | Change the salary (recorded) |
| GET    | `/api/employees/:id/salary-history` | Timeline, newest first       |

### Change body

```json
{
  "newSalary": 2640000,
  "effectiveDate": "2026-12-10",
  "reason": "appraisal"
}
```

`reason` is `appraisal`, `promotion` or `correction`. The currency is not
sent: it is the employee's own currency. The response is
`{ "data": { "employee": {...}, "change": {...} } }`, where `change`
includes `changePercent`.

### Rules

- The employee must be active (409 otherwise).
- The new salary must differ from the current one.
- The effective date cannot be in the future. One day of tolerance covers
  users in time zones ahead of the server.
- The effective date cannot be before the previous change, so the history
  stays in order. The same date is allowed, for example a correction.
- The salary update and the history row are written in one transaction.
  If either fails, neither is kept.

### History rows

Each row has `oldSalary` (null for the joining salary), `newSalary`,
`currency`, `effectiveDate`, `reason`, `changedBy` and `changePercent`
(one decimal place, null for the joining salary). History is append-only:
there is no endpoint to edit or delete a row. A mistake is fixed with a new
change whose reason is `correction`.

## Insights

All insights count **active employees only**. Results are cached in memory
and cleared automatically whenever an employee or salary changes, so they
are always current.

| Method | Path                         | Purpose                                      |
| ------ | ---------------------------- | -------------------------------------------- |
| GET    | `/api/insights/summary`      | Headcount and payroll by country, department |
| GET    | `/api/insights/salary-stats` | Min, median, max per job title and country   |
| GET    | `/api/insights/outliers`     | Salaries far from their group's median       |

### Summary

Returns `totals`, `byCountry`, `byDepartment` and `byCountryDepartment`.
Payroll is shown in the local currency (`payrollLocal`, per country only)
and in USD (`payrollUsd`). USD uses the static FX snapshot, and the
response includes `fx` with the base currency, rate date and the rates
used, so the UI can show them. `sharePercent` is the share of total USD
payroll. Amounts are summed unrounded and rounded once, so rounding errors
do not add up.

### Salary stats

Query: `country` (`IN`, `US`, `GB`, `DE`), `department`. One row per job
title and country, in that country's **local currency**: `headcount`,
`min`, `median`, `max` and `hasEnoughData`. Currencies are never mixed.
The median is the middle salary, so a few very high salaries do not
distort it. Groups with fewer than 5 people are returned with
`hasEnoughData: false`.

### Outliers

Query: `country`, `department`, `thresholdPercent` (whole number from 5 to
100, default 30).

An employee is an outlier when their salary is **more than
`thresholdPercent` away from the median of the same job title in the same
country**. A salary exactly on the threshold is not flagged. Each row has
the employee, `salary`, `groupMedian`, `groupSize`, signed
`deviationPercent` and `direction` (`above` or `below`), largest deviation
first.

Groups with fewer than 5 people are not judged. They are listed in
`meta.insufficientData`, and `meta.groupsEvaluated` says how many groups
were checked. The `country` and `department` filters choose which results
are shown; medians are always calculated on the whole group.
