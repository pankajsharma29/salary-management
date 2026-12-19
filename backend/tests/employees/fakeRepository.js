/**
 * In-memory stand-in for the employee repository.
 * Lets service tests run without a database.
 */
export function createFakeRepository(initial = []) {
  const employees = new Map(initial.map((e) => [e.id, { ...e }]));
  const calls = { list: [], create: [], update: [], setStatus: [] };
  let nextId = Math.max(0, ...employees.keys()) + 1;

  return {
    calls,

    list(options) {
      calls.list.push(options);
      return { rows: [...employees.values()], total: employees.size };
    },

    findById(id) {
      return employees.get(id);
    },

    emailExists(email, excludeId = null) {
      return [...employees.values()].some(
        (e) => e.email === email && e.id !== excludeId,
      );
    },

    create(employee, changedBy) {
      calls.create.push({ employee, changedBy });
      const created = { id: nextId, status: 'active', ...employee };
      employees.set(nextId, created);
      nextId += 1;
      return created;
    },

    update(id, changes) {
      calls.update.push({ id, changes });
      const updated = { ...employees.get(id), ...changes };
      employees.set(id, updated);
      return updated;
    },

    setStatus(id, status) {
      calls.setStatus.push({ id, status });
      const updated = { ...employees.get(id), status };
      employees.set(id, updated);
      return updated;
    },

    getFilterOptions() {
      return { countries: [], departments: [], jobTitles: [] };
    },
  };
}
