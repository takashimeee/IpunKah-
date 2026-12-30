import type { CalcResult } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import {
  CommuteIcon,
  FoodIcon,
  NeedsIcon,
  PiggyIcon,
  TreatIcon,
} from './Icons.tsx';

type ExpenseOverviewCardProps = {
  calc: CalcResult;
};

const TOTAL_PILLS = 28;

function allocatePillCounts(shares: number[], totalPills: number): number[] {
  const positiveSum = shares.reduce((sum, s) => sum + Math.max(0, s), 0);
  if (positiveSum <= 0) return shares.map(() => 0);

  const scale = positiveSum > 100 ? 100 / positiveSum : 1;
  const exact = shares.map((s) => (Math.max(0, s) * scale * totalPills) / 100);
  const floored = exact.map((v) => Math.floor(v));
  const targetFilled = Math.min(
    totalPills,
    Math.round((Math.min(100, positiveSum) * totalPills) / 100),
  );
  let remainder = targetFilled - floored.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < order.length && remainder > 0; i++) {
    floored[order[i].idx] += 1;
    remainder -= 1;
  }

  return floored;
}

export function ExpenseOverviewCard({ calc }: ExpenseOverviewCardProps) {
  const safeHulog = Math.max(0, calc.dailySavings);
  const rows = [
    {
      label: 'Commute',
      pct: calc.commuteSharePct,
      amount: calc.commuteSpent,
      segColor: 'var(--seg-commute)',
      bg: 'var(--seg-commute-soft)',
      color: 'var(--seg-commute-text)',
      icon: <CommuteIcon />,
    },
    {
      label: 'Food',
      pct: calc.foodSharePct,
      amount: calc.foodSpent,
      segColor: 'var(--seg-food)',
      bg: 'var(--seg-food-soft)',
      color: 'var(--seg-food-text)',
      icon: <FoodIcon />,
    },
    {
      label: 'Daily Needs',
      pct: calc.needsSharePct,
      amount: calc.dailyNeeds,
      segColor: 'var(--seg-needs)',
      bg: 'var(--seg-needs-soft)',
      color: 'var(--seg-needs-text)',
      icon: <NeedsIcon />,
    },
    {
      label: 'Guilt-free',
      pct: calc.guiltFreeSharePct,
      amount: calc.guiltFree,
      segColor: 'var(--seg-guilt)',
      bg: 'var(--seg-guilt-soft)',
      color: 'var(--seg-guilt-text)',
      icon: <TreatIcon />,
    },
    {
      label: 'Rec. Hulog',
      pct: calc.hulogSharePct,
      amount: safeHulog,
      segColor: 'var(--seg-hulog)',
      bg: 'var(--seg-hulog-soft)',
      color: 'var(--lime-deep)',
      icon: <PiggyIcon />,
    },
  ];

  const counts = allocatePillCounts(
    rows.map((r) => r.pct),
    TOTAL_PILLS,
  );

  const pills: string[] = [];
  rows.forEach((row, idx) => {
    for (let i = 0; i < counts[idx]; i++) {
      pills.push(row.segColor);
    }
  });
  while (pills.length < TOTAL_PILLS) {
    pills.push('var(--bg-track)');
  }

  return (
    <section
      className="card animate-card"
      aria-labelledby="expense-overview-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="expense-overview-heading" className="card-title">
            Daily Split Breakdown
          </h2>
          <p className="card-subtitle">
            Full allocation of your daily money, including guilt-free spending.
          </p>
        </div>
      </div>

      <div className="pill-strip" aria-hidden="true">
        {pills.map((color, idx) => (
          <span
            key={idx}
            className="seg-pill animate-seg-pill"
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      <div className="overview-table">
        <div className="overview-head">
          <span>Category</span>
          <span>Share</span>
          <span style={{ textAlign: 'right' }}>Amount</span>
        </div>

        {rows.map((row) => (
          <div key={row.label} className="overview-row animate-row">
            <span className="overview-item">
              <span
                className="overview-badge"
                style={{ backgroundColor: row.bg, color: row.color }}
              >
                {row.icon}
              </span>
              <span>{row.label}</span>
            </span>
            <span className="overview-pct tabular-nums">{row.pct}%</span>
            <span className="overview-amt tabular-nums">{formatCentavos(row.amount)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
