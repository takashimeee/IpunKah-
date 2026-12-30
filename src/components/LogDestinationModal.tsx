import { useEffect, useId, useState } from 'react';
import { GOAL_STATUS, GOAL_STATUS_META, type Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import {
  CheckIcon,
  CloseIcon,
  IponIcon,
  PlusIcon,
  TargetIcon,
} from './Icons.tsx';

type LogDestinationModalProps = {
  amount: number;
  todayIso: string;
  goals: Goal[];
  onSelectPersonal: () => void;
  onSelectGoal: (goal: Goal) => void;
  onCreateGoal: () => void;
  onClose: () => void;
};

export function LogDestinationModal({
  amount,
  todayIso,
  goals,
  onSelectPersonal,
  onSelectGoal,
  onCreateGoal,
  onClose,
}: LogDestinationModalProps) {
  const headingId = useId();
  const activeGoals = goals.filter((goal) => goal.status === GOAL_STATUS.ACTIVE);
  const inactiveGoals = goals.filter((goal) => goal.status !== GOAL_STATUS.ACTIVE);

  const [step, setStep] = useState<'choose' | 'pick-goal'>('choose');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(() =>
    activeGoals.length === 1 ? activeGoals[0].id : null,
  );

  // If a goal is created while the picker is open (or goals change), keep preselection sensible
  useEffect(() => {
    if (activeGoals.length === 1 && !selectedGoalId) {
      setSelectedGoalId(activeGoals[0].id);
    } else if (
      selectedGoalId &&
      !activeGoals.some((goal) => goal.id === selectedGoalId)
    ) {
      setSelectedGoalId(activeGoals.length === 1 ? activeGoals[0].id : null);
    }
  }, [activeGoals, selectedGoalId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const selectedGoal =
    activeGoals.find((goal) => goal.id === selectedGoalId) ?? null;

  return (
    <div
      className="modal-backdrop animate-panel"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog modal-dialog-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <div className="modal-header">
          <div>
            <h2 id={headingId} className="modal-title">
              {step === 'choose' ? 'Where does this go?' : 'Pick a goal'}
            </h2>
            <p className="card-subtitle tabular-nums">
              {formatCentavos(amount)} &middot; {todayIso}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn animate-interactive"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        {step === 'choose' ? (
          <>
            <div className="dest-choice-grid">
              <button
                type="button"
                className="dest-choice-card animate-interactive"
                onClick={onSelectPersonal}
              >
                <span className="dest-choice-icon is-personal" aria-hidden="true">
                  <IponIcon />
                </span>
                <span className="dest-choice-copy">
                  <strong>Personal Ipon</strong>
                  <span>Keep this in your personal savings stash.</span>
                </span>
              </button>

              <button
                type="button"
                className="dest-choice-card animate-interactive"
                onClick={() => setStep('pick-goal')}
              >
                <span className="dest-choice-icon is-goal" aria-hidden="true">
                  <TargetIcon />
                </span>
                <span className="dest-choice-copy">
                  <strong>Goal Ipon</strong>
                  <span>
                    {activeGoals.length === 0
                      ? 'No active goals yet'
                      : `${activeGoals.length} active ${
                          activeGoals.length === 1 ? 'goal' : 'goals'
                        } available`}
                  </span>
                </span>
              </button>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </>
        ) : activeGoals.length === 0 ? (
          <>
            <div className="empty-goal-picker">
              <p className="empty-goal-picker-title">
                You don&apos;t have an active goal yet.
              </p>
              <p className="field-hint">
                Create a new goal to start saving toward it, or log this as
                Personal Ipon instead.
              </p>
            </div>

            {inactiveGoals.length > 0 ? (
              <div className="goal-picker-list" aria-label="Unavailable goals">
                {inactiveGoals.map((goal) => {
                  const meta = GOAL_STATUS_META[goal.status];
                  return (
                    <div
                      key={goal.id}
                      className="goal-picker-row is-disabled"
                      aria-disabled="true"
                    >
                      <div className="goal-picker-row-copy">
                        <span className="goal-picker-row-title">
                          {goal.name.trim() || 'Untitled Goal'}
                        </span>
                        <span className="field-hint tabular-nums">
                          {goal.targetDate ? `Due ${goal.targetDate}` : 'No target date'}
                        </span>
                      </div>
                      <span className={`status-pill ${meta.pillClass}`}>
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="modal-actions modal-actions-stack">
              <button
                type="button"
                className="btn btn-primary animate-interactive"
                onClick={onCreateGoal}
              >
                <PlusIcon />
                Create a goal
              </button>
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={onSelectPersonal}
              >
                Log as Personal Ipon instead
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm animate-interactive"
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="goal-picker-list" role="radiogroup" aria-label="Active goals">
              {activeGoals.map((goal) => {
                const isSelected = selectedGoalId === goal.id;
                return (
                  <button
                    key={goal.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`goal-picker-row animate-interactive${
                      isSelected ? ' is-selected' : ''
                    }`}
                    onClick={() => setSelectedGoalId(goal.id)}
                  >
                    <div className="goal-picker-row-copy">
                      <span className="goal-picker-row-title">
                        {goal.name.trim() || 'Untitled Goal'}
                      </span>
                      <span className="field-hint tabular-nums">
                        {goal.targetDate ? `Due ${goal.targetDate}` : 'No target date'}
                      </span>
                    </div>
                    <span
                      className={`goal-picker-check${isSelected ? ' is-checked' : ''}`}
                      aria-hidden="true"
                    >
                      {isSelected ? <CheckIcon /> : null}
                    </span>
                  </button>
                );
              })}

              {inactiveGoals.map((goal) => {
                const meta = GOAL_STATUS_META[goal.status];
                return (
                  <div
                    key={goal.id}
                    className="goal-picker-row is-disabled"
                    aria-disabled="true"
                  >
                    <div className="goal-picker-row-copy">
                      <span className="goal-picker-row-title">
                        {goal.name.trim() || 'Untitled Goal'}
                      </span>
                      <span className="field-hint tabular-nums">
                        {goal.targetDate ? `Due ${goal.targetDate}` : 'No target date'}
                      </span>
                    </div>
                    <span className={`status-pill ${meta.pillClass}`}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={() => setStep('choose')}
              >
                Back
              </button>
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary animate-interactive"
                disabled={!selectedGoal}
                onClick={() => {
                  if (selectedGoal) onSelectGoal(selectedGoal);
                }}
              >
                Save to goal
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
