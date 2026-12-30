import { GOAL_STATUS_META, type Goal } from '../lib/calc.ts';
import { ChevronRightIcon, PlusIcon, TargetIcon } from './Icons.tsx';

type MyGoalsStripProps = {
  goals: Goal[];
  onOpenGoalsTab: () => void;
  onAddGoal: () => void;
};

export function MyGoalsStrip({
  goals,
  onOpenGoalsTab,
  onAddGoal,
}: MyGoalsStripProps) {
  return (
    <section
      className="card my-goals-card animate-card"
      aria-labelledby="my-goals-heading"
    >
      <div className="my-goals-head">
        <span id="my-goals-heading" className="my-goals-title">
          <TargetIcon />
          <span>My goals</span>
        </span>
        {goals.length > 0 ? (
          <button
            type="button"
            className="btn-link-inline animate-interactive"
            onClick={onOpenGoalsTab}
          >
            Manage
            <ChevronRightIcon />
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost btn-sm animate-interactive"
            onClick={onAddGoal}
          >
            <PlusIcon />
            Add goal
          </button>
        )}
      </div>

      {goals.length === 0 ? (
        <p className="field-hint">
          No goals yet. Add one anytime to track its status and log Goal Ipon.
        </p>
      ) : (
        <div className="my-goals-strip" role="list">
          {goals.map((goal) => {
            const meta = GOAL_STATUS_META[goal.status];
            return (
              <button
                key={goal.id}
                type="button"
                role="listitem"
                className={`my-goal-chip animate-interactive${
                  goal.status === 'onHold' ? ' is-paused' : ''
                }${goal.status === 'completed' ? ' is-done' : ''}`}
                onClick={onOpenGoalsTab}
              >
                <div className="my-goal-chip-top">
                  <span className="my-goal-chip-name">
                    {goal.name.trim() || 'Untitled Goal'}
                  </span>
                  <span className={`status-pill ${meta.pillClass}`}>
                    {meta.label}
                  </span>
                </div>
                <span className="my-goal-chip-date tabular-nums">
                  {goal.targetDate ? `Due ${goal.targetDate}` : 'No target date'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
