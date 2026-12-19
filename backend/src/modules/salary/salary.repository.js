const HISTORY_COLUMNS = `
  id,
  old_salary     AS oldSalary,
  new_salary     AS newSalary,
  currency,
  effective_date AS effectiveDate,
  reason,
  changed_by     AS changedBy,
  created_at     AS createdAt
`;

/**
 * SQL for salary changes and history.
 *
 * @param {import('better-sqlite3').Database} db
 */
export function createSalaryRepository(db) {
  const historyForEmployee = db.prepare(`
    SELECT ${HISTORY_COLUMNS} FROM salary_history
    WHERE employee_id = ?
    ORDER BY effective_date DESC, id DESC
  `);

  const latestEffectiveDate = db
    .prepare(
      'SELECT MAX(effective_date) FROM salary_history WHERE employee_id = ?',
    )
    .pluck();

  const historyRowById = db.prepare(
    `SELECT ${HISTORY_COLUMNS} FROM salary_history WHERE id = ?`,
  );

  // The old salary in the WHERE clause is a guard: if the salary changed
  // since it was read, nothing is updated and the change is refused.
  const updateCurrentSalary = db.prepare(`
    UPDATE employees
    SET salary = @newSalary, updated_at = datetime('now')
    WHERE id = @employeeId AND salary = @oldSalary
  `);

  const insertHistoryRow = db.prepare(`
    INSERT INTO salary_history
      (employee_id, old_salary, new_salary, currency, effective_date,
       reason, changed_by)
    VALUES
      (@employeeId, @oldSalary, @newSalary, @currency, @effectiveDate,
       @reason, @changedBy)
  `);

  // Both writes succeed together or neither is kept (ADR-3).
  const recordChangeTransaction = db.transaction((change) => {
    const update = updateCurrentSalary.run(change);

    if (update.changes !== 1) {
      return null;
    }

    const { lastInsertRowid } = insertHistoryRow.run(change);
    return historyRowById.get(lastInsertRowid);
  });

  return {
    /** Newest first. */
    getHistory(employeeId) {
      return historyForEmployee.all(employeeId);
    },

    /** @returns {string | null} ISO date of the most recent change */
    getLatestEffectiveDate(employeeId) {
      return latestEffectiveDate.get(employeeId);
    },

    /**
     * Updates the current salary and appends a history row atomically.
     *
     * @returns {object | null} the new history row, or null when the
     *   stored salary no longer equals oldSalary
     */
    recordChange(change) {
      return recordChangeTransaction(change);
    },
  };
}
