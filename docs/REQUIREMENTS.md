# Requirements: Employee Salary Management

## Goal

Give ACME's HR manager a web application to maintain salary data for
10,000 employees across multiple countries, replacing Excel, and to
answer "how do we pay people?" quickly and accurately.

## User

HR Manager (single persona).

## Scope and features

1. **Employee management:** create, view, edit and deactivate employees,
   with validated input.
2. **Find fast:** search by name, email or employee code. Filter by
   country, department, job title and status. Sort and paginate on the
   server, since the dataset has 10,000 rows.
3. **Salary changes with history:** every change records the old and new
   salary, effective date, reason (appraisal, promotion, correction) and
   who made it. The employee view shows a timeline with % change.
4. **Insights dashboard:**
   - Headcount and payroll by country and department (USD-normalised)
   - Min / median / max salary per job title and country (local currency)
   - Outliers: salaries more than 30% above or below the median of the
     same job title in the same country
5. **CSV export** of the filtered employee list.
6. **Secure access:** a single HR login protects all salary data.
7. **Seed script** that produces 10,000 deterministic employees.

## Multi-country approach (assumption)

The brief says ACME operates "across multiple countries" but does not name
them or say how currencies should be handled. We assume:

- Four countries: **India (INR), US (USD), UK (GBP), Germany (EUR)**.
  They give four currencies with very different pay scales.
- Each employee is paid in their country's currency.
- Comparisons within a country use local currency, so no FX is involved.
- Org-wide totals convert to USD using a static, dated FX table.
- Adding a country is a configuration change, not a code change.

## Deliberately left out

| Item                          | Reason                                                     | How we would add it later                  |
| ----------------------------- | ---------------------------------------------------------- | ------------------------------------------ |
| Payroll runs, tax, deductions | A different product that needs country-specific compliance | Separate payroll service reading this data |
| Bonuses, equity, benefits     | Adds modelling without testing core skills                 | `compensation_components` table            |
| Live FX rates                 | External dependency, non-deterministic tests               | Scheduled rate fetch into `fx_rates`       |
| Roles, RBAC, SSO              | One persona; a single login is enough                      | Roles table and permission middleware      |
| Approval workflows            | One user, nobody to approve                                | State machine on salary changes            |
| CSV import                    | Export covers reporting; import needs conflict handling    | Staged import with a validation report     |
| Multi-tenancy                 | One organisation                                           | Tenant id on every table                   |
| More than 4 countries         | Four currencies prove the design                           | Add a row to the country config            |

## Success criteria

- Any employee can be found in under 3 seconds among 10,000 records.
- Insights load in under 1 second.
- Every salary change is auditable.
- Initial JavaScript is under about 150 KB gzipped.
- Core logic is covered by fast, deterministic unit tests.
