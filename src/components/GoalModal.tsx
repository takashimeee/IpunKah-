import { useEffect, useId, useState, type FormEvent } from 'react';
import type { Goal } from '../lib/calc.ts';
import {
  addDaysLocalISO,
  centavosToInputString,
  isValidLocalDateISO,
  parsePesosToCentavos,
} from '../lib/money.ts';
import { createGoalId } from '../lib/storage.ts';
import { CloseIcon } from './Icons.tsx';

type GoalModalProps = {
  goal: Goal | null; // null = creating new goal
  todayIso: string;
  onSave: (goal: Goal) => void;
  onClose: () => void;
};

export function GoalModal({ goal, todayIso, onSave, onClose }: GoalModalProps) {
  const titleId = useId();
  const headingId = useId();
  const startId = useId();
  const targetDateId = useId();
  const noteId = useId();
  const targetAmtId = useId();
  const startingAmtId = useId();

  const [name, setName] = useState(goal?.name ?? '');
  const [startDate, setStartDate] = useState(goal?.startDate ?? todayIso);
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [note, setNote] = useState(goal?.note ?? '');
  const [targetRaw, setTargetRaw] = useState(
    goal && goal.target > 0 ? centavosToInputString(goal.target) : '',
  );
  const [startingRaw, setStartingRaw] = useState(
    goal && goal.startingSaved > 0 ? centavosToInputString(goal.startingSaved) : '',
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const tomorrowIso = addDaysLocalISO(todayIso, 1);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setError('Enter a goal title.');
      return;
    }
    if (!isValidLocalDateISO(startDate)) {
      setError('Pick a valid start date.');
      return;
    }
    const unchangedOldStart = goal !== null && startDate === goal.startDate;
    if (!unchangedOldStart && startDate < todayIso) {
      setError('Start date must be today or later.');
      return;
    }

    const cleanTargetDate = targetDate.trim() === '' ? null : targetDate.trim();
    if (cleanTargetDate !== null) {
      if (!isValidLocalDateISO(cleanTargetDate)) {
        setError('Pick a valid target date.');
        return;
      }
      const unchangedOldTarget = goal !== null && cleanTargetDate === goal.targetDate;
      if (!unchangedOldTarget && cleanTargetDate < tomorrowIso) {
        setError('Target date must be tomorrow or later.');
        return;
      }
      if (cleanTargetDate < startDate) {
        setError('Target date must be on or after the start date.');
        return;
      }
    }

    let target = 0;
    if (targetRaw.trim() !== '') {
      const parsedTarget = parsePesosToCentavos(targetRaw);
      if (!parsedTarget.ok) {
        setError(`Target amount: ${parsedTarget.error}`);
        return;
      }
      target = parsedTarget.centavos;
    }

    let startingSaved = 0;
    if (startingRaw.trim() !== '') {
      const parsedStarting = parsePesosToCentavos(startingRaw);
      if (!parsedStarting.ok) {
        setError(`Starting saved: ${parsedStarting.error}`);
        return;
      }
      startingSaved = parsedStarting.centavos;
    }

    setError(null);
    onSave({
      id: goal?.id ?? createGoalId(),
      name: trimmedName,
      startDate,
      targetDate: cleanTargetDate,
      note: note.trim(),
      target,
      startingSaved,
      status: goal?.status ?? 'active',
      ...(goal?.heldDates ? { heldDates: goal.heldDates } : {}),
    });
  }

  return (
    <div
      className="modal-backdrop animate-panel"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <div className="modal-header">
          <div>
            <h2 id={headingId} className="modal-title">
              {goal ? 'Edit Goal' : 'New Goal'}
            </h2>
            <p className="card-subtitle">
              {goal
                ? 'Update your goal details anytime.'
                : 'Add a title, dates, and a note for your goal.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn animate-interactive"
            aria-label="Close modal"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor={titleId}>
              Title
            </label>
            <input
              id={titleId}
              type="text"
              className="text-input"
              value={name}
              placeholder="e.g. New Headphones"
              autoFocus
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
          </div>

          <div className="field-grid field-grid-two">
            <div className="field">
              <label className="field-label" htmlFor={startId}>
                Start date
              </label>
              <input
                id={startId}
                type="date"
                className="text-input tabular-nums"
                min={goal && goal.startDate < todayIso ? undefined : todayIso}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setError(null);
                }}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor={targetDateId}>
                <span>Target date</span>
                <span className="field-hint">Optional</span>
              </label>
              <div className="date-row">
                <input
                  id={targetDateId}
                  type="date"
                  className="text-input tabular-nums"
                  min={
                    goal?.targetDate && goal.targetDate < tomorrowIso
                      ? undefined
                      : tomorrowIso
                  }
                  value={targetDate}
                  onChange={(e) => {
                    setTargetDate(e.target.value);
                    setError(null);
                  }}
                />
                {targetDate !== '' ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm animate-interactive"
                    onClick={() => setTargetDate('')}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor={noteId}>
              <span>Note</span>
              <span className="field-hint">Optional</span>
            </label>
            <textarea
              id={noteId}
              className="text-input textarea-input"
              rows={3}
              value={note}
              placeholder="Write anything about this goal..."
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="modal-divider">
            <span>Peso target (optional for progress gauge)</span>
          </div>

          <div className="field-grid field-grid-two">
            <div className="field">
              <label className="field-label" htmlFor={targetAmtId}>
                Target amount
              </label>
              <div className="peso-input-wrap">
                <span className="peso-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  id={targetAmtId}
                  type="text"
                  inputMode="decimal"
                  className="peso-input tabular-nums"
                  value={targetRaw}
                  placeholder="0.00"
                  onChange={(e) => {
                    setTargetRaw(e.target.value);
                    setError(null);
                  }}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor={startingAmtId}>
                Starting saved
              </label>
              <div className="peso-input-wrap">
                <span className="peso-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  id={startingAmtId}
                  type="text"
                  inputMode="decimal"
                  className="peso-input tabular-nums"
                  value={startingRaw}
                  placeholder="0.00"
                  onChange={(e) => {
                    setStartingRaw(e.target.value);
                    setError(null);
                  }}
                />
              </div>
            </div>
          </div>

          {error ? (
            <span className="field-error" role="alert">
              {error}
            </span>
          ) : null}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost animate-interactive"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary animate-interactive"
            >
              {goal ? 'Save changes' : 'Create goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
