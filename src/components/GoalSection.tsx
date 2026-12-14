import { useId } from 'react';
import type { Goal } from '../lib/calc.ts';
import { isValidLocalDateISO } from '../lib/money.ts';
import { PesoField } from './PesoField.tsx';

type GoalSectionProps = {
  goal: Goal | null;
  onChangeGoal: (goal: Goal | null) => void;
};

const DEFAULT_GOAL: Goal = {
  name: 'Savings Goal',
  target: 500_000,
  startingSaved: 0,
  targetDate: null,
};

export function GoalSection({ goal, onChangeGoal }: GoalSectionProps) {
  const nameId = useId();
  const dateId = useId();

  if (goal === null) {
    return (
      <section className="card animate-card" aria-labelledby="goal-heading">
        <div className="card-header">
          <h2 id="goal-heading" className="card-title">
            Savings Goal
          </h2>
          <button
            type="button"
            className="btn btn-primary animate-interactive"
            onClick={() => onChangeGoal(DEFAULT_GOAL)}
          >
            Add goal
          </button>
        </div>
        <p className="empty-note">
          Set one goal to get a daily savings recommendation and progress tracker.
        </p>
      </section>
    );
  }

  return (
    <section className="card animate-card" aria-labelledby="goal-heading">
      <div className="card-header">
        <h2 id="goal-heading" className="card-title">
          Savings Goal
        </h2>
        <button
          type="button"
          className="btn btn-ghost btn-sm animate-interactive"
          onClick={() => onChangeGoal(null)}
        >
          Remove goal
        </button>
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
