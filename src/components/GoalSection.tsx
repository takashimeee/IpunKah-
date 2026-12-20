import { useId } from 'react';
import type { CalcResult, Goal } from '../lib/calc.ts';
import { formatCentavos, isValidLocalDateISO } from '../lib/money.ts';
import { DEFAULT_GOAL } from '../lib/storage.ts';
import { PlusIcon } from './Icons.tsx';
import { PesoField } from './PesoField.tsx';

type GoalSectionProps = {
  goal: Goal | null;
  calc: CalcResult;
  onChangeGoal: (goal: Goal | null) => void;
};

export function GoalSection({ goal, calc, onChangeGoal }: GoalSectionProps) {
  const nameId = useId();
  const dateId = useId();

  if (goal === null) {
    return (
      <section
        className="card animate-card animate-card-hover"
        style={{ '--stagger': 7 } as React.CSSProperties}
        aria-labelledby="goal-heading"
      >
        <div className="card-header">
          <div className="card-header-stack">
            <h2 id="goal-heading" className="card-title">
              Savings Goal
            </h2>
            <p className="card-subtitle">Set one target to guide your hulog</p>
          </div>
          <button
            type="button"
            className="btn btn-primary animate-interactive"
            onClick={() => onChangeGoal(DEFAULT_GOAL)}
          >
            <PlusIcon />
            Add goal
          </button>
        </div>
        <p className="empty-note">
          Set one goal to unlock your progress gauge, estimated date, and daily piggy-bank recommendation.
        </p>
      </section>
    );
  }

  return (
    <section
      className="card animate-card animate-card-hover"
      style={{ '--stagger': 7 } as React.CSSProperties}
      aria-labelledby="goal-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="goal-heading" className="card-title">
            Savings Goal
          </h2>
          <p className="card-subtitle tabular-nums">
            {formatCentavos(calc.saved)} of {formatCentavos(goal.target)} saved
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm animate-interactive"
          onClick={() => onChangeGoal(null)}
        >
          Remove
        </button>
      </div>

      <div className="progress-track" aria-hidden="true">
        <div
          className="progress-fill animate-progress-fill"
          style={{ width: `${calc.progressPct}%` }}
        />
      </div>

      <div className="field-grid">
        <div className="field">
          <label className="field-label" htmlFor={nameId}>
            Goal name
          </label>
          <input
            id={nameId}
            type="text"
            className="text-input"
            value={goal.name}
            placeholder="e.g. Emergency Fund"
            onChange={(e) => onChangeGoal({ ...goal, name: e.target.value })}
          />
        </div>

        <div className="field-grid field-grid-two">
          <PesoField
            label="Target amount"
            valueCentavos={goal.target}
            mustBePositive
            onValidCentavos={(target) => onChangeGoal({ ...goal, target })}
          />
          <PesoField
            label="Starting saved"
            valueCentavos={goal.startingSaved}
            onValidCentavos={(startingSaved) =>
              onChangeGoal({ ...goal, startingSaved })
            }
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor={dateId}>
            <span>Target date</span>
            <span className="field-hint">Optional</span>
          </label>
          <div className="date-row">
            <input
              id={dateId}
              type="date"
              className="text-input"
              value={goal.targetDate ?? ''}
              onChange={(e) => {
                const value = e.target.value;
                if (value === '') {
                  onChangeGoal({ ...goal, targetDate: null });
                  return;
                }
                if (isValidLocalDateISO(value)) {
                  onChangeGoal({ ...goal, targetDate: value });
                }
              }}
            />
            {goal.targetDate !== null ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm animate-interactive"
                onClick={() => onChangeGoal({ ...goal, targetDate: null })}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
