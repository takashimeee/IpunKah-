import type { CalcResult, Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';

type GoalProgressBarProps = {
  calc: CalcResult;
  goal: Goal | null;
};

export function GoalProgressBar({ calc, goal }: GoalProgressBarProps) {
  if (goal === null) {
    return null;
  }

  return (
    <section className="card animate-card" aria-labelledby="progress-heading">
      <div className="progress-header">
        <h2 id="progress-heading" className="card-title">
          {goal.name.trim() || 'Goal'} Progress
        </h2>
        <strong>{calc.progressPct}%</strong>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={calc.progressPct}
        aria-label="Goal savings progress"
      >
        <div
          className="progress-fill animate-progress-fill"
          style={{ width: `${calc.progressPct}%` }}
        />
      </div>

      <div className="progress-meta">
        <span>
          Saved: <strong>{formatCentavos(calc.saved)}</strong> / {formatCentavos(goal.target)}
        </span>
        <span>
          Remaining: <strong>{formatCentavos(calc.remaining)}</strong>
        </span>
      </div>
    </section>
  );
}
