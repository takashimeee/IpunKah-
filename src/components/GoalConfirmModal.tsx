import { useEffect, useId } from 'react';
import { getGoalLogEntries, type Goal, type LogEntry } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { CalendarIcon, CheckIcon, CloseIcon } from './Icons.tsx';

type GoalConfirmModalProps = {
  goal: Goal;
  log: LogEntry[];
  onConfirm: (goal: Goal) => void;
  onClose: () => void;
};

export function GoalConfirmModal({
  goal,
  log,
  onConfirm,
  onClose,
}: GoalConfirmModalProps) {
  const headingId = useId();
  const entries = getGoalLogEntries(log, goal.id);
  const loggedTotal = entries.reduce((sum, entry) => sum + entry.amount, 0);
  const totalSaved = goal.startingSaved + loggedTotal;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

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
              Confirm goal?
            </h2>
            <p className="card-subtitle">
              {goal.name.trim() || 'Untitled Goal'}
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

        <div className="confirm-goal-meta tabular-nums">
          <CalendarIcon />
          <span>
            {goal.targetDate ? `Target date: ${goal.targetDate}` : 'No target date'}
          </span>
        </div>

        <div className="confirm-log-summary">
          <div className="confirm-log-total-row">
            <span className="field-hint">Total saved</span>
            <strong className="confirm-log-total tabular-nums">
              {formatCentavos(totalSaved)}
            </strong>
          </div>
          {goal.startingSaved > 0 ? (
            <p className="field-hint tabular-nums">
              Includes {formatCentavos(goal.startingSaved)} starting saved +{' '}
              {formatCentavos(loggedTotal)} logged.
            </p>
          ) : null}
        </div>

        {entries.length === 0 ? (
          <p className="empty-note">
            No Goal Ipon has been logged to this goal yet. You can still confirm
            it as completed if you&apos;re done.
          </p>
        ) : (
          <div className="confirm-log-list" role="list" aria-label="Linked goal ipon logs">
            {entries.map((entry, idx) => (
              <div
                key={entry.id ?? `${entry.date}-${idx}`}
                className="confirm-log-row"
                role="listitem"
              >
                <span className="tabular-nums">{entry.date}</span>
                <strong className="tabular-nums">
                  {formatCentavos(entry.amount)}
                </strong>
              </div>
            ))}
          </div>
        )}

        <div className="modal-actions">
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
            onClick={() => onConfirm(goal)}
          >
            <CheckIcon />
            Confirm goal
          </button>
        </div>
      </div>
    </div>
  );
}
