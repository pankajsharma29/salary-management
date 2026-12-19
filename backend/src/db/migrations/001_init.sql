-- Reference data ------------------------------------------------------------

CREATE TABLE countries (
  code     TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  currency TEXT NOT NULL,
  locale   TEXT NOT NULL
);

-- Static snapshot used only to express org-wide totals in USD.
CREATE TABLE fx_rates (
  currency       TEXT PRIMARY KEY,
  rate_to_usd    REAL NOT NULL CHECK (rate_to_usd > 0),
  effective_date TEXT NOT NULL
);

-- Employees -----------------------------------------------------------------

-- salary is the current annual gross salary in whole units of currency.
-- It is denormalised here on purpose (see ADR-3); salary_history is the
-- complete audit trail.
CREATE TABLE employees (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL UNIQUE,
  job_title    TEXT NOT NULL,
  department   TEXT NOT NULL,
  country_code TEXT NOT NULL REFERENCES countries (code),
  hire_date    TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'active'
               CHECK (status IN ('active', 'inactive')),
  salary       INTEGER NOT NULL CHECK (salary > 0),
  currency     TEXT NOT NULL,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_employees_country        ON employees (country_code);
CREATE INDEX idx_employees_department     ON employees (department);
CREATE INDEX idx_employees_status         ON employees (status);
CREATE INDEX idx_employees_title_country  ON employees (job_title, country_code);
CREATE INDEX idx_employees_name           ON employees (name COLLATE NOCASE);

-- Salary history (append-only) -----------------------------------------------

-- Rows are only ever inserted. old_salary is NULL for the joining salary.
CREATE TABLE salary_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id    INTEGER NOT NULL REFERENCES employees (id),
  old_salary     INTEGER CHECK (old_salary IS NULL OR old_salary > 0),
  new_salary     INTEGER NOT NULL CHECK (new_salary > 0),
  currency       TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  reason         TEXT NOT NULL
                 CHECK (reason IN
                   ('joining', 'appraisal', 'promotion', 'correction')),
  changed_by     TEXT NOT NULL,
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_salary_history_employee
  ON salary_history (employee_id, effective_date);
