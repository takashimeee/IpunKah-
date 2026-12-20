import type { CalcResult } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { CommuteIcon, FoodIcon, NeedsIcon, PiggyIcon } from './Icons.tsx';

type ExpenseOverviewCardProps = {
  calc: CalcResult;
};

const TOTAL_PILLS = 28;

export function ExpenseOverviewCard({ calc }: ExpenseOverviewCardProps) {
  const commuteCount = Math.round((calc.commuteSharePct / 100) * TOTAL_PILLS);
  const foodCount = Math.round((calc.foodSharePct / 100) * TOTAL_PILLS);
  const needsCount = Math.round((calc.needsSharePct / 100) * TOTAL_PILLS);
  const hulogCount = Math.round((calc.hulogSharePct / 100) * TOTAL_PILLS);

  const pills = Array.from({ length: TOTAL_PILLS }, (_, idx) => {
    if (idx < commuteCount) return 'var(--seg-commute)';
    if (idx < commuteCount + foodCount) return 'var(--seg-food)';
    if (idx < commuteCount + foodCount + needsCount) return 'var(--seg-needs)';
    if (idx < commuteCount + foodCount + needsCount + hulogCount) return 'var(--seg-hulog)';
    return '#e9eeea';
  });

  const rows = [
    {
      label: 'Commute Spent',
      pct: calc.commuteSharePct,
      amount: calc.commuteSpent,
      bg: 'var(--seg-commute-soft)',
      color: '#5b4ad6',
      icon: <CommuteIcon />,
    },
    {
      label: 'Food Spent',
      pct: calc.foodSharePct,
      amount: calc.foodSpent,
      bg: 'var(--seg-food-soft)',
      color: '#c24b3a',
      icon: <FoodIcon />,
    },
    {
      label: 'Daily Needs',
      pct: calc.needsSharePct,
      amount: calc.dailyNeeds,
      bg: 'var(--seg-needs-soft)',
      color: '#9a7406',
      icon: <NeedsIcon />,
    },
    {
      label: 'Recommended Hulog',
      pct: calc.hulogSharePct,
      amount: Math.max(0, calc.dailySavings),
      bg: 'var(--seg-hulog-soft)',
      color: 'var(--lime-deep)',
      icon: <PiggyIcon />,
    },
  ];

  return (
    <section
      className="card animate-card animate-card-hover"
      style={{ '--stagger': 6 } as React.CSSProperties}
      aria-labelledby="expense-overview-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="expense-overview-heading" className="card-title">
            Daily Overview
          </h2>
          <p className="card-subtitle">Where your daily pesos are going</p>
        </div>
      </div>

      <div className="overview-stats">
        <div className="overview-stat">
          <span className="overview-stat-head">
            <span className="legend-dot" style={{ background: 'var(--seg-commute)' }} />
            Commute
          </span>
          <strong className="overview-stat-pct tabular-nums">
            {calc.commuteSharePct}%
          </strong>
        </div>

        <div className="overview-stat">
          <span className="overview-stat-head">
            <span className="legend-dot" style={{ background: 'var(--seg-food)' }} />
            Food
          </span>
          <strong className="overview-stat-pct tabular-nums">
            {calc.foodSharePct}%
          </strong>
        </div>

        <div className="overview-stat">
          <span className="overview-stat-head">
            <span className="legend-dot" style={{ background: 'var(--seg-needs)' }} />
            Needs
          </span>
          <strong className="overview-stat-pct tabular-nums">
            {calc.needsSharePct}%
          </strong>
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
