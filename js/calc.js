// Pure math for the startup runway model. No DOM access: unit-tested in Node.
import { clamp } from './fin.js';

export const MONTHS = 60;

const n = (x) => Number(x) || 0;

/**
 * Month-by-month cash path. Month 1 is the first month from today.
 * Revenue in month m = revenue x (1 + g)^(m-1). Base expenses compound the same way.
 * Each hire adds a flat monthly cost from its start month on (no raises).
 * Rates arrive as percents (3 means 3% a month) and are converted here.
 */
export function monthRows({ cash = 0, revenue = 0, revGrowth = 0, expenses = 0, expGrowth = 0, hires = [] } = {}) {
  const gr = clamp(n(revGrowth) / 100, -0.99, 1);
  const ge = clamp(n(expGrowth) / 100, -0.99, 1);
  const rev0 = Math.max(0, n(revenue));
  const exp0 = Math.max(0, n(expenses));
  const plan = (hires || []).map((h) => ({
    cost: Math.max(0, n(h.cost)),
    from: Math.max(1, Math.round(n(h.start)) || 1),
  }));
  let bal = Math.max(0, n(cash));
  const rows = [];
  for (let m = 1; m <= MONTHS; m++) {
    const rev = rev0 * (1 + gr) ** (m - 1);
    const hiring = plan.reduce((s, h) => (m >= h.from ? s + h.cost : s), 0);
    const exp = exp0 * (1 + ge) ** (m - 1) + hiring;
    const net = rev - exp;
    bal += net;
    rows.push({ month: m, revenue: rev, expenses: exp, net, cash: bal });
  }
  return rows;
}

/**
 * Runway summary.
 * runway: months the cash fully covers (Infinity if it never goes negative in 60 months).
 * zeroCashMonth: first month cash is short (null if never).
 * profitMonth: first month revenue covers expenses (null if never).
 * defaultAlive: profitable before the cash runs out.
 */
export function runway(input) {
  const rows = monthRows(input);
  const short = rows.findIndex((r) => r.cash < -0.005);
  const months = short === -1 ? Infinity : short;
  const profit = rows.findIndex((r) => r.net >= 0);
  const profitMonth = profit === -1 ? null : profit + 1;
  return {
    rows,
    runway: months,
    zeroCashMonth: short === -1 ? null : short + 1,
    profitMonth,
    defaultAlive: profitMonth !== null && profitMonth <= months,
    netBurnNow: 0 - rows[0].net, // positive = cash leaving each month
    endCash: rows[rows.length - 1].cash,
  };
}
