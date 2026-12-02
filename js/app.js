// UI wiring for the startup runway model.
import { $, money, months, kpis, table, rowEditor, readForm, writeForm, onInput, store, ready } from './ui.js';
import { lineChart } from './chart.js';
import { runway, MONTHS } from './calc.js';

const saved = store('startup-runway');
const DEFAULTS = {
  form: { cash: 486215.4, revenue: 38640, revGrowth: 4.2, expenses: 57910, expGrowth: 1.1 },
  hires: [
    { role: 'Senior backend developer', cost: 9850, start: 3 },
    { role: 'Customer success lead', cost: 5600, start: 6 },
    { role: 'Account executive', cost: 8200, start: 9 },
  ],
};

const editor = rowEditor($('#hires'), {
  columns: [
    { key: 'role', label: 'Role', type: 'text', placeholder: 'e.g. Account executive' },
    { key: 'cost', label: 'Monthly cost ($)', type: 'number', min: 0 },
    { key: 'start', label: 'Starts in month', type: 'number', min: 1 },
  ],
  rows: saved.get(DEFAULTS).hires,
  blank: { role: '', cost: 0, start: 1 },
  addLabel: '+ Add hire',
  onChange: () => render(),
});

writeForm($('#inputs'), saved.get(DEFAULTS).form);

const YEAR_ENDS = [12, 24, 36, 48, 60];

function verdict(r) {
  const z = r.zeroCashMonth, p = r.profitMonth;
  if (r.defaultAlive) return `Default alive. Revenue covers expenses from month ${p}, and the cash holds until then.`;
  if (z && p) return `Default dead. Cash runs out in month ${z}, but revenue covers expenses only from month ${p}. The gap in month ${z} is ${money(0 - r.rows[z - 1].net)} a month.`;
  if (z) return `Default dead. Revenue never covers expenses, and cash runs out in month ${z}.`;
  return `Revenue never covers expenses in ${MONTHS} months, but the cash lasts past month ${MONTHS}. Watch the burn.`;
}

function render() {
  const form = readForm($('#inputs'));
  const hires = editor.get();
  saved.set({ form, hires });
  const r = runway({ ...form, hires });
  const longRun = !Number.isFinite(r.runway);

  kpis($('#kpis'), [
    { label: 'Runway', value: longRun ? `Beyond ${MONTHS} months` : months(r.runway), tone: 'main' },
    { label: 'Zero-cash month', value: r.zeroCashMonth ? `Month ${r.zeroCashMonth}` : 'None in 5 years' },
    { label: 'Cash-flow positive', value: r.profitMonth ? `Month ${r.profitMonth}` : 'Not in 5 years' },
    { label: 'Net burn now (per month)', value: money(r.netBurnNow) },
    { label: 'Default', value: r.defaultAlive ? 'Alive' : 'Dead', tone: r.defaultAlive ? 'good' : 'bad' },
  ]);

  $('#verdict').textContent = verdict(r);

  table($('#table'), ['Point in time', 'Revenue per month', 'Expenses per month', 'Net per month', 'Cash in the bank'],
    YEAR_ENDS.map((m) => {
      const x = r.rows[m - 1];
      return [`Month ${m}`, money(x.revenue), money(x.expenses), money(x.net), money(x.cash)];
    }),
    { num: [1, 2, 3, 4], highlight: YEAR_ENDS.filter((m) => r.rows[m - 1].cash < 0).map((m) => YEAR_ENDS.indexOf(m)) });

  const labels = r.rows.map((x) => String(x.month));
  lineChart($('#chart'), {
    labels,
    series: [
      { name: 'Cash in the bank', data: r.rows.map((x) => x.cash) },
      { name: 'Zero', data: labels.map(() => 0), color: '#ef4444' },
    ],
    y: (v) => money(v, 0),
  });
}

onInput($('#inputs'), render);

render();
ready();
