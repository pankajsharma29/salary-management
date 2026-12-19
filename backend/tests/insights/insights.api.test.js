import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createDatabaseWith,
  createSeededTestDatabase,
  createTestApp,
  peopleWith,
} from '../helpers.js';

const TODAY = new Date('2026-12-19T10:00:00Z');

const ukEngineer = {
  jobTitle: 'Software Engineer',
  department: 'Engineering',
  countryCode: 'GB',
};
const ukSalesManager = {
  jobTitle: 'Sales Manager',
  department: 'Sales',
  countryCode: 'GB',
};
const indiaEngineer = {
  jobTitle: 'Software Engineer',
  department: 'Engineering',
  countryCode: 'IN',
};

// Hand-picked so every expected number below can be checked by eye.
//   UK engineers : median 100,000; 200,000 and 40,000 are far outliers
//   UK sales mgrs: only 4 people, too few to judge
//   India eng.   : 5 people, median 2,200,000, nobody is an outlier
//   one inactive UK engineer, who must never be counted
const people = [
  ...peopleWith(
    7,
    ukEngineer,
    [40000, 95000, 98000, 100000, 102000, 105000, 200000],
  ),
  ...peopleWith(4, ukSalesManager, [100000, 110000, 120000, 130000]),
  ...peopleWith(
    5,
    indiaEngineer,
    [2000000, 2100000, 2200000, 2300000, 2400000],
  ),
  { ...ukEngineer, salary: 999999, status: 'inactive' },
];

let db;
let api;

beforeEach(() => {
  db = createDatabaseWith(people);
  api = request(createTestApp({ db, clock: () => TODAY }));
});

describe('GET /api/insights/summary', () => {
  it('totals headcount and payroll in USD, ignoring inactive staff', async () => {
    const { body } = await api.get('/api/insights/summary');

    // UK 1,200,000 GBP x 1.27 + India 11,000,000 INR x 0.012
    expect(body.data.totals).toEqual({ headcount: 16, payrollUsd: 1656000 });
  });

  it('breaks payroll down by country', async () => {
    const { body } = await api.get('/api/insights/summary');

    expect(body.data.byCountry).toEqual([
      expect.objectContaining({
        countryCode: 'GB',
        headcount: 11,
        payrollLocal: 1200000,
        payrollUsd: 1524000,
      }),
      expect.objectContaining({
        countryCode: 'IN',
        headcount: 5,
        payrollLocal: 11000000,
        payrollUsd: 132000,
      }),
    ]);
  });

  it('breaks payroll down by department', async () => {
    const { body } = await api.get('/api/insights/summary');

    expect(body.data.byDepartment.map((d) => d.department)).toEqual([
      'Engineering',
      'Sales',
    ]);
  });

  it('states which FX rates and date were used', async () => {
    const { body } = await api.get('/api/insights/summary');

    expect(body.data.fx).toMatchObject({
      base: 'USD',
      effectiveDate: '2026-12-01',
      rateToUsd: { GBP: 1.27, INR: 0.012, USD: 1, EUR: 1.08 },
    });
  });
});

describe('GET /api/insights/salary-stats', () => {
  it('returns min, median and max per job title and country', async () => {
    const { body } = await api.get('/api/insights/salary-stats');
    const ukEngineers = body.data.find(
      (g) => g.jobTitle === 'Software Engineer' && g.countryCode === 'GB',
    );

    expect(ukEngineers).toMatchObject({
      department: 'Engineering',
      currency: 'GBP',
      headcount: 7,
      min: 40000,
      median: 100000,
      max: 200000,
      hasEnoughData: true,
    });
  });

  it('does not count the inactive employee', async () => {
    const { body } = await api.get('/api/insights/salary-stats?country=GB');
    const engineers = body.data.find((g) => g.jobTitle === 'Software Engineer');

    expect(engineers.max).toBe(200000);
  });

  it('filters by country', async () => {
    const { body } = await api.get('/api/insights/salary-stats?country=IN');

    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ median: 2200000, currency: 'INR' });
  });

  it('flags groups that are too small', async () => {
    const { body } = await api.get(
      '/api/insights/salary-stats?department=Sales',
    );

    expect(body.data[0]).toMatchObject({ headcount: 4, hasEnoughData: false });
  });

  it('rejects an unknown country', async () => {
    const response = await api.get('/api/insights/salary-stats?country=ZZ');

    expect(response.status).toBe(400);
  });
});

describe('GET /api/insights/outliers', () => {
  it('finds salaries more than 30% from their group median', async () => {
    const { body } = await api.get('/api/insights/outliers');

    expect(body.data.map((o) => o.salary)).toEqual([200000, 40000]);
    expect(body.data[0]).toMatchObject({
      jobTitle: 'Software Engineer',
      countryCode: 'GB',
      groupMedian: 100000,
      deviationPercent: 100,
      direction: 'above',
    });
  });

  it('says what it checked and what it skipped', async () => {
    const { body } = await api.get('/api/insights/outliers');

    expect(body.meta).toMatchObject({
      thresholdPercent: 30,
      minGroupSize: 5,
      groupsEvaluated: 2,
      insufficientData: [
        { jobTitle: 'Sales Manager', countryCode: 'GB', headcount: 4 },
      ],
    });
  });

  it('flags fewer people when the threshold is raised', async () => {
    const { body } = await api.get(
      '/api/insights/outliers?thresholdPercent=90&country=GB',
    );

    expect(body.data.map((o) => o.salary)).toEqual([200000]);
  });

  it('does not flag salaries exactly on the threshold', async () => {
    // 95,000 and 105,000 are exactly 5% from the 100,000 median.
    const { body } = await api.get(
      '/api/insights/outliers?thresholdPercent=5&country=GB',
    );

    expect(body.data.map((o) => o.salary)).toEqual([200000, 40000]);
  });

  it('filters by country without changing the medians', async () => {
    const { body } = await api.get('/api/insights/outliers?country=IN');

    expect(body.data).toEqual([]);
  });

  it('rejects a threshold outside the allowed range', async () => {
    const tooLow = await api.get('/api/insights/outliers?thresholdPercent=2');
    const tooHigh = await api.get(
      '/api/insights/outliers?thresholdPercent=500',
    );

    expect(tooLow.status).toBe(400);
    expect(tooHigh.status).toBe(400);
  });
});

describe('results stay correct after data changes', () => {
  async function headcount() {
    const { body } = await api.get('/api/insights/summary');
    return body.data.totals.headcount;
  }

  it('reflects a new employee straight away', async () => {
    expect(await headcount()).toBe(16);

    await api.post('/api/employees').send({
      name: 'New Joiner',
      email: 'new.joiner@acme.example',
      jobTitle: 'Support Associate',
      department: 'Customer Support',
      countryCode: 'DE',
      hireDate: '2026-12-01',
      salary: 40000,
    });

    expect(await headcount()).toBe(17);
  });

  it('reflects a deactivated employee straight away', async () => {
    expect(await headcount()).toBe(16);

    await api.post('/api/employees/1/deactivate');

    expect(await headcount()).toBe(15);
  });

  it('reflects a salary change in stats and outliers', async () => {
    const before = await api.get('/api/insights/outliers');
    expect(before.body.data).toHaveLength(2);

    const change = await api.post('/api/employees/7/salary-changes').send({
      newSalary: 101000,
      effectiveDate: '2026-12-10',
      reason: 'correction',
    });
    expect(change.status).toBe(201);

    const after = await api.get('/api/insights/outliers');
    expect(after.body.data.map((o) => o.salary)).toEqual([40000]);
  });
});

describe('cross-check against independent SQL on the full seed', () => {
  it('matches payroll computed directly in SQL', async () => {
    const seeded = createSeededTestDatabase(10000);
    const seededApi = request(createTestApp({ db: seeded }));

    const { body } = await seededApi.get('/api/insights/summary');

    const expected = seeded
      .prepare(
        `SELECT COUNT(*) AS headcount, SUM(e.salary * f.rate_to_usd) AS usd
         FROM employees e JOIN fx_rates f ON f.currency = e.currency
         WHERE e.status = 'active'`,
      )
      .get();

    expect(body.data.totals.headcount).toBe(expected.headcount);
    expect(body.data.totals.payrollUsd).toBe(Math.round(expected.usd));
  });

  it('reports headcounts per country that match the database', async () => {
    const seeded = createSeededTestDatabase(10000);
    const seededApi = request(createTestApp({ db: seeded }));

    const { body } = await seededApi.get('/api/insights/summary');

    body.data.byCountry.forEach((country) => {
      const expected = seeded
        .prepare(
          "SELECT COUNT(*) FROM employees WHERE status = 'active' AND country_code = ?",
        )
        .pluck()
        .get(country.countryCode);

      expect(country.headcount).toBe(expected);
    });
  });
});
