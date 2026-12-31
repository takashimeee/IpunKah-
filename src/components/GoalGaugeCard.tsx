import { GOAL_STATUS, type CalcResult, type Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { PlusIcon } from './Icons.tsx';

type GoalGaugeCardProps = {
  calc: CalcResult;
  goal: Goal | null;
  onQuickAddGoal: () => void;
};

const SEGMENT_COUNT = 16;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function getGoalPillLabel(calc: CalcResult, goal: Goal, pct: number): string {
  if (
    goal.status === GOAL_STATUS.COMPLETED ||
    (goal.target > 0 && calc.remaining === 0)
  ) {
    return 'Done';
  }
  if (goal.status === GOAL_STATUS.ON_HOLD) return 'On hold';
  if (goal.targetDate !== null && calc.daysLeft !== null) {
    return calc.daysLeft <= 0 ? 'Past due' : `${calc.daysLeft}d to date`;
  }
  if (calc.daysNeeded !== null) {
    return `~${calc.daysNeeded}d est`;
  }
  return goal.target > 0 ? `${pct}%` : 'Active';
}

export function GoalGaugeCard({ calc, goal, onQuickAddGoal }: GoalGaugeCardProps) {
  const hasTarget = goal !== null && goal.target > 0;
  const pct = goal ? calc.progressPct : 0;
  const filledCount = goal ? Math.round((pct / 100) * SEGMENT_COUNT) : 0;

  const cx = 140;
  const cy = 142;
  const innerR = 78;
  const outerR = 114;
  const startAngle = 180;
  const sweepAngle = 180;
  const gapDeg = 3.2;
  const stepDeg = sweepAngle / SEGMENT_COUNT;

  const activeAngle = startAngle + (Math.min(100, Math.max(0, pct)) / 100) * sweepAngle;
  const markerPos = polarToCartesian(cx, cy, outerR + 12, activeAngle);

  return (
    <section
      className="card animate-card"
      aria-labelledby="gauge-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="gauge-heading" className="card-title">
            Goal Progress
          </h2>
          <p className="card-subtitle">
            {goal ? goal.name.trim() || 'Savings Goal' : 'No goal set yet'}
          </p>
        </div>
        {!goal ? (
          <button
            type="button"
            className="btn btn-primary btn-sm animate-interactive"
            onClick={onQuickAddGoal}
          >
            <PlusIcon />
            Add
          </button>
        ) : (
          <span
            className={`status-pill tabular-nums ${
              goal.status === GOAL_STATUS.ON_HOLD
                ? 'is-warn'
                : goal.targetDate !== null &&
                    calc.daysLeft !== null &&
                    calc.daysLeft <= 0 &&
                    goal.status !== GOAL_STATUS.COMPLETED &&
                    calc.remaining > 0
                  ? 'is-warn'
                  : 'is-lime'
            }`}
          >
            {getGoalPillLabel(calc, goal, pct)}
          </span>
        )}
      </div>

      <div
        className="gauge-wrap"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label="Goal savings progress"
      >
        <svg className="gauge-svg" viewBox="0 0 280 162" aria-hidden="true">
          {Array.from({ length: SEGMENT_COUNT }, (_, i) => {
            const a1 = startAngle + i * stepDeg + gapDeg / 2;
            const a2 = startAngle + (i + 1) * stepDeg - gapDeg / 2;

            const p1 = polarToCartesian(cx, cy, outerR, a1);
            const p2 = polarToCartesian(cx, cy, outerR, a2);
            const p3 = polarToCartesian(cx, cy, innerR, a2);
            const p4 = polarToCartesian(cx, cy, innerR, a1);

            const path = [
              `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
              `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
              `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
              `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
              'Z',
            ].join(' ');

            const isFilled = i < filledCount;
            const intensity = filledCount > 1 ? i / (filledCount - 1) : 1;
            const opacity = isFilled
              ? 0.62 + intensity * 0.38
              : 0.34 + (i / SEGMENT_COUNT) * 0.16;

            return (
              <path
                key={i}
                d={path}
                className="animate-gauge-seg"
                fill={isFilled ? 'var(--lime)' : 'var(--bg-track)'}
                opacity={opacity}
              />
            );
          })}

          {goal ? (
            <circle
              cx={markerPos.x}
              cy={markerPos.y}
              r="5.5"
              fill="var(--orange)"
              stroke="var(--bg-card)"
              strokeWidth="2.5"
            />
          ) : null}
        </svg>

        <div className="gauge-center">
          <strong className="gauge-pct tabular-nums">
            {hasTarget || goal?.status === GOAL_STATUS.COMPLETED ? `${pct}%` : '—'}
          </strong>
          <span className="gauge-caption">
            {goal
              ? goal.status === GOAL_STATUS.COMPLETED ||
                (hasTarget && calc.remaining === 0)
                ? 'Completed!'
                : hasTarget
                  ? 'Saved'
                  : goal.targetDate ?? 'No target amount'
              : 'Add a goal'}
          </span>
        </div>
      </div>

      <div className="gauge-subgrid">
        <div className="gauge-tile">
          <span className="gauge-tile-label">Saved So Far</span>
          <div className="gauge-tile-bottom">
            <strong className="gauge-tile-val tabular-nums">
              {formatCentavos(calc.saved)}
            </strong>
            <span className="status-pill is-lime">In</span>
          </div>
        </div>

        <div className="gauge-tile">
          <span className="gauge-tile-label">Remaining</span>
          <div className="gauge-tile-bottom">
            <strong className="gauge-tile-val tabular-nums">
              {formatCentavos(hasTarget ? calc.remaining : 0)}
            </strong>
            <span className="status-pill is-orange">Left</span>
          </div>
        </div>
      </div>
    </section>
  );
}
