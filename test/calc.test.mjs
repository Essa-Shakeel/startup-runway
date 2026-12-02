import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runway, monthRows, MONTHS } from '../js/calc.js';

const near = (a, b, tol = 0.5) => assert.ok(Math.abs(a - b) <= tol, `expected ${b}, got ${a}`);

test('spec: cash 120,000 burning 10,000 a month with no revenue lasts 12 months', () => {
  const r = runway({ cash: 120000, revenue: 0, expenses: 10000 });
  // Month 12 ends at exactly 0; month 13 is the first month short.
  near(r.rows[11].cash, 0, 0.01);
  assert.equal(r.runway, 12);
  assert.equal(r.zeroCashMonth, 13);
  assert.equal(r.profitMonth, null);
  assert.equal(r.defaultAlive, false);
  assert.equal(r.netBurnNow, 10000);
  assert.equal(r.rows.length, MONTHS);
});

test('revenue above expenses from month 1: never runs out, default alive', () => {
  const r = runway({ cash: 5000, revenue: 15000, expenses: 10000 });
  assert.equal(r.runway, Infinity);
  assert.equal(r.zeroCashMonth, null);
  assert.equal(r.profitMonth, 1);
  assert.equal(r.defaultAlive, true);
  assert.equal(r.netBurnNow, -5000); // negative burn means cash is coming in
  near(r.endCash, 5000 + 5000 * MONTHS, 0.01);
});

test('growth compounds: revenue 10,000 at 10% a month is 11,000 then 12,100', () => {
  const rows = monthRows({ cash: 0, revenue: 10000, revGrowth: 10, expenses: 12000 });
  near(rows[0].revenue, 10000, 0.01);
  near(rows[1].revenue, 11000, 0.01);
  near(rows[2].revenue, 12100, 0.01);
  near(rows[0].net, -2000, 0.01);
  near(rows[2].net, 100, 0.01);
});

test('profitable in month 3 but cash out in month 2 is default dead; with 3,000 it survives', () => {
  // Cash 2,500: month 1 ends 500, month 2 ends -500, so runway is 1 month.
  const short = runway({ cash: 2500, revenue: 10000, revGrowth: 10, expenses: 12000 });
  assert.equal(short.profitMonth, 3);
  assert.equal(short.runway, 1);
  assert.equal(short.defaultAlive, false);
  // Cash 3,000: month 1 ends 1,000, month 2 ends 0 (still funded), month 3 turns positive.
  const ok = runway({ cash: 3000, revenue: 10000, revGrowth: 10, expenses: 12000 });
  assert.equal(ok.runway, Infinity);
  assert.equal(ok.defaultAlive, true);
  near(ok.rows[1].cash, 0, 0.01);
  near(ok.rows[2].cash, 100, 0.01);
});

test('hire adds cost from its start month: 5,000 base plus 4,000 hire from month 3', () => {
  const r = runway({ cash: 50000, revenue: 0, expenses: 5000, hires: [{ role: 'Developer', cost: 4000, start: 3 }] });
  assert.equal(r.rows[1].expenses, 5000);
  assert.equal(r.rows[2].expenses, 9000);
  near(r.rows[2].cash, 31000, 0.01); // 50,000 - 5,000 - 5,000 - 9,000
  assert.equal(r.runway, 6); // month 6 ends at 4,000, month 7 ends at -5,000
  assert.equal(r.zeroCashMonth, 7);
});

test('zero and negative inputs give no NaN and no burn', () => {
  const zero = runway({});
  assert.equal(zero.runway, Infinity);
  assert.equal(zero.netBurnNow, 0);
  assert.equal(zero.profitMonth, 1);
  const neg = runway({ cash: -500, revenue: -10, expenses: -100, revGrowth: 'x', hires: [{ cost: -3, start: 0 }] });
  assert.ok(Number.isFinite(neg.endCash));
  assert.equal(neg.netBurnNow, 0);
});
