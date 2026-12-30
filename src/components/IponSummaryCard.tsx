import type { CalcResult, Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { getStatusCopy } from '../lib/statusCopy.ts';
import { PlusIcon } from './Icons.tsx';

type IponSummaryCardProps = {
  calc: CalcResult;
  goal: Goal | null;
  hasConfirmed: boolean;
  isStale: boolean;
  onLogIpon: () => void;
  onAddGoal: () => void;
};

export function IponSummaryCard({
  calc,
  goal,
  hasConfirmed,
  isStale,
  onLogIpon,
  onAddGoal,
}: IponSummaryCardProps) {
  const showResults = hasConfirmed && !isStale && calc.dailyMoney > 0;

  if (!showResults) {
    return (
      <section
        className="card hero-summary is-waiting animate-card"
        aria-labelledby="ipon-summary-heading"
      >
        <div className="hero-summary-top">
          <div>
            <span id="ipon-summary-heading" className="hero-eyebrow">
              Recommended Hulog
            </span>
            <strong className="hero-amount hero-amount-idle tabular-nums">
              {isStale ? 'Pending' : '—'}
            </strong>
          </div>
          <span className="status-pill is-neutral">
            {isStale ? 'Outdated' : 'Ready'}
          </span>
        </div>

        <p className="hero-guidance">
          {isStale
            ? 'You edited your inputs. Press Confirm to update your breakdown.'
            : 'Enter your daily money, adjust your guilt-free treat percentage, then press Confirm to see your recommended ipon.'}
        </p>

        {goal === null ? (
          <div className="hero-meta-row">
            <span className="field-hint">No goals yet — add one anytime in Goal.</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm animate-interactive"
              onClick={onAddGoal}
            >
              <PlusIcon />
              Add goal
            </button>
          </div>
        ) : null}
      </section>
    );
  }

  const safeHulog = Math.max(0, calc.dailySavings);
  const { tone, pill, detail } = getStatusCopy(calc, goal);
  const totalOut = calc.commuteSpent + calc.foodSpent + calc.dailyNeeds;

  const segments = [
    { key: 'commute', label: 'Commute', value: calc.commuteSpent, color: 'var(--seg-commute)' },
    { key: 'food', label: 'Food', value: calc.foodSpent, color: 'var(--seg-food)' },
    { key: 'needs', label: 'Needs', value: calc.dailyNeeds, color: 'var(--seg-needs)' },
    { key: 'guilt', label: 'Guilt-free', value: calc.guiltFree, color: 'var(--seg-guilt)' },
    { key: 'hulog', label: 'Hulog', value: safeHulog, color: 'var(--seg-hulog)' },
  ];

  const barDenom = Math.max(
    calc.dailyMoney,
    segments.reduce((sum, seg) => sum + Math.max(0, seg.value), 0),
    1,
  );

  return (
    <section
      className="card hero-summary animate-card"
      aria-labelledby="ipon-summary-heading"
    >
      <div className="hero-summary-top">
        <div>
          <span id="ipon-summary-heading" className="hero-eyebrow">
            Recommended Hulog
          </span>
          <strong className="hero-amount tabular-nums">
            {formatCentavos(safeHulog)}
          </strong>
        </div>
        <span className={`status-pill is-${tone === 'good' ? 'lime' : tone}`}>
          {pill}
        </span>
      </div>

      <p className="hero-guidance">
        {detail}
        {totalOut > 0 && calc.available > 0 ? (
          <span className="hero-guidance-note">
            {' '}
            (Guilt-free is calculated from your {formatCentavos(calc.available)} leftover.)
          </span>
        ) : null}
      </p>

      <div className="stack-bar-wrap">
        <div
          className="stack-bar"
          role="img"
          aria-label="Daily budget allocation across commute, food, needs, guilt-free spending, and savings"
        >
          {segments.map((seg) => {
            if (seg.value <= 0) return null;
            const widthPct = (seg.value / barDenom) * 100;
            return (
              <span
                key={seg.key}
                className="stack-seg"
                style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                title={`${seg.label}: ${formatCentavos(seg.value)}`}
              />
            );
          })}
        </div>

        <div className="stack-legend">
          {segments.map((seg) => (
            <span key={seg.key} className="legend-item tabular-nums">
              <span className="legend-dot" style={{ backgroundColor: seg.color }} />
              {seg.label} {formatCentavos(seg.value)}
            </span>
          ))}
        </div>
      </div>

      <div className="hero-meta-row">
        <div className="hero-quick-stats">
          <div className="mini-stat">
            <span className="mini-stat-label">Budget</span>
            <span className="mini-stat-val tabular-nums">
              {formatCentavos(calc.dailyMoney)}
            </span>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-label">Spent</span>
            <span className="mini-stat-val tabular-nums">
              {formatCentavos(totalOut)}
            </span>
          </div>
          <div className="mini-stat">
            <span className="mini-stat-label">Leftover</span>
            <span className="mini-stat-val tabular-nums">
              {formatCentavos(calc.available)}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary animate-interactive"
          onClick={onLogIpon}
        >
          {safeHulog > 0 ? `Log ${formatCentavos(safeHulog)}` : 'Log ipon'}
        </button>
      </div>
    </section>
  );
}
