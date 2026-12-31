import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { GOAL_STATUS, type Goal } from '../lib/calc.ts';
import { addDaysLocalISO, isValidLocalDateISO } from '../lib/money.ts';
import {
  CalendarIcon,
  CheckIcon,
  CloseIcon,
  MoreVerticalIcon,
  PauseIcon,
  PlayIcon,
  TrashIcon,
} from './Icons.tsx';

type GoalCardMenuProps = {
  goal: Goal;
  todayIso: string;
  onConfirmGoal: (goal: Goal) => void;
  onSetBackGoal: (goal: Goal, newTargetDate: string) => void;
  onHoldToday: (goal: Goal) => void;
  onDeleteGoal: (goal: Goal) => void;
};

export function GoalCardMenu({
  goal,
  todayIso,
  onConfirmGoal,
  onSetBackGoal,
  onHoldToday,
  onDeleteGoal,
}: GoalCardMenuProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'none' | 'setback' | 'delete'>('none');
  const [newDate, setNewDate] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dateInputId = useId();
  const setbackHeadingId = useId();
  const deleteHeadingId = useId();

  useEffect(() => {
    if (!open) return;
    const handlePointer = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (mode === 'none') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMode('none');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode]);

  function openSetBack() {
    setOpen(false);
    const baseDate =
      goal.targetDate && goal.targetDate >= todayIso ? goal.targetDate : todayIso;
    setNewDate(addDaysLocalISO(baseDate, 7));
    setDateError(null);
    setMode('setback');
  }

  const isHeldToday =
    (goal.heldDates?.includes(todayIso) ?? false) ||
    goal.status === GOAL_STATUS.ON_HOLD;

  function submitSetBack(e: FormEvent) {
    e.preventDefault();
    if (!isValidLocalDateISO(newDate)) {
      setDateError('Pick a valid date.');
      return;
    }
    const minNext = addDaysLocalISO(todayIso, 1);
    if (newDate < minNext) {
      setDateError('Pick a target date of tomorrow or later.');
      return;
    }
    setMode('none');
    onSetBackGoal(goal, newDate);
  }

  return (
    <div className="goal-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn goal-action-trigger animate-interactive"
        aria-label={`Actions for ${goal.name || 'goal'}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
      >
        <MoreVerticalIcon />
      </button>

      {open ? (
        <div
          className="goal-menu-popover animate-tooltip"
          role="menu"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            className="goal-menu-item is-good"
            disabled={goal.status === GOAL_STATUS.COMPLETED}
            onClick={() => {
              setOpen(false);
              onConfirmGoal(goal);
            }}
          >
            <CheckIcon />
            <span>Confirm</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="goal-menu-item"
            onClick={openSetBack}
          >
            <CalendarIcon />
            <span>Set back</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="goal-menu-item"
            disabled={goal.status === GOAL_STATUS.COMPLETED}
            onClick={() => {
              setOpen(false);
              onHoldToday(goal);
            }}
          >
            {isHeldToday ? <PlayIcon /> : <PauseIcon />}
            <span>{isHeldToday ? 'Resume' : 'Hold today'}</span>
          </button>

          <div className="goal-menu-sep" aria-hidden="true" />

          <button
            type="button"
            role="menuitem"
            className="goal-menu-item is-danger"
            onClick={() => {
              setOpen(false);
              setMode('delete');
            }}
          >
            <TrashIcon />
            <span>Delete</span>
          </button>
        </div>
      ) : null}

      {mode === 'setback' ? (
        <div
          className="modal-backdrop animate-panel"
          role="presentation"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setMode('none');
          }}
        >
          <div
            className="modal-dialog modal-dialog-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={setbackHeadingId}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id={setbackHeadingId} className="modal-title">
                  Set back goal
                </h2>
                <p className="card-subtitle">
                  Pick a new target date for &ldquo;{goal.name}&rdquo;. It will stay Active.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn animate-interactive"
                aria-label="Close"
                onClick={() => setMode('none')}
              >
                <CloseIcon />
              </button>
            </div>

            <form className="modal-form" onSubmit={submitSetBack} noValidate>
              <div className="field">
                <label className="field-label" htmlFor={dateInputId}>
                  New target date
                </label>
                <input
                  id={dateInputId}
                  type="date"
                  className="text-input tabular-nums"
                  value={newDate}
                  autoFocus
                  onChange={(e) => {
                    setNewDate(e.target.value);
                    setDateError(null);
                  }}
                />
              </div>

              {dateError ? (
                <span className="field-error" role="alert">
                  {dateError}
                </span>
              ) : null}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost animate-interactive"
                  onClick={() => setMode('none')}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary animate-interactive"
                >
                  Save date
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {mode === 'delete' ? (
        <div
          className="modal-backdrop animate-panel"
          role="presentation"
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setMode('none');
          }}
        >
          <div
            className="modal-dialog modal-dialog-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={deleteHeadingId}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id={deleteHeadingId} className="modal-title">
                  Delete goal?
                </h2>
                <p className="card-subtitle">
                  Delete this goal? Its logged ipon entries will stay in your Log
                  tab labeled &ldquo;(deleted goal)&rdquo;.
                </p>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={() => setMode('none')}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger-solid animate-interactive"
                onClick={() => {
                  setMode('none');
                  onDeleteGoal(goal);
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
