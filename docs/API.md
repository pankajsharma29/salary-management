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

- **Salary:** changes go through the salary endpoint so every change is
  recorded in the history (next commit).
- **Country and currency:** changing country would change the currency.
- **Hire date:** it is the date of the joining salary in the history.
- **Status:** use the deactivate and reactivate endpoints.
