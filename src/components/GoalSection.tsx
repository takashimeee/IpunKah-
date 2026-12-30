import {
  GOAL_STATUS,
  GOAL_STATUS_META,
  getGoalLogTotal,
  type Goal,
  type LogEntry,
} from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { GoalCardMenu } from './GoalCardMenu.tsx';
import { CalendarIcon, PlusIcon, UndoIcon } from './Icons.tsx';

type GoalSectionProps = {
  goals: Goal[];
  log: LogEntry[];
  todayIso: string;
  onAddGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onRequestConfirmGoal: (goal: Goal) => void;
  onUndoGoal: (goal: Goal) => void;
  onSetBackGoal: (goal: Goal, newTargetDate: string) => void;
  onToggleHold: (goal: Goal) => void;
  onDeleteGoal: (goal: Goal) => void;
};

export function GoalSection({
  goals,
  log,
  todayIso,
  onAddGoal,
  onEditGoal,
  onRequestConfirmGoal,
  onUndoGoal,
  onSetBackGoal,
  onToggleHold,
  onDeleteGoal,
}: GoalSectionProps) {
  return (
    <section
      className="card animate-card"
      aria-labelledby="goals-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="goals-heading" className="card-title">
            Your Goals
          </h2>
          <p className="card-subtitle">
            {goals.length === 0
              ? 'Create as many savings goals as you need.'
              : `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'} — tap a card to edit.`}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm animate-interactive"
          onClick={onAddGoal}
        >
          <PlusIcon />
          Add goal
        </button>
      </div>

      {goals.length === 0 ? (
        <p className="empty-note">
          No goals yet. Tap <strong>Add goal</strong> to set a title, start date, target date, and note.
        </p>
      ) : (
        <div className="goal-card-list" role="list">
          {goals.map((goal) => {
            const meta = GOAL_STATUS_META[goal.status];
            const goalLogged = getGoalLogTotal(log, goal.id);
            const saved = goal.startingSaved + goalLogged;
            const hasTarget = goal.target > 0;
            const pct = hasTarget
              ? saved >= goal.target || goal.status === GOAL_STATUS.COMPLETED
                ? 100
                : Math.min(99, Math.floor((saved / goal.target) * 100))
              : goal.status === GOAL_STATUS.COMPLETED
                ? 100
                : 0;
            const isDueToday =
              goal.status === GOAL_STATUS.ACTIVE && goal.targetDate === todayIso;

            return (
              <article
                key={goal.id}
                role="listitem"
                className={`goal-item-card animate-row${
                  goal.status === GOAL_STATUS.ON_HOLD ? ' is-paused' : ''
                }${goal.status === GOAL_STATUS.COMPLETED ? ' is-done' : ''}`}
              >
                <div
                  className="goal-item-body"
                  role="button"
                  tabIndex={0}
                  aria-label={`Edit goal ${goal.name || 'Untitled goal'}`}
                  onClick={() => onEditGoal(goal)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEditGoal(goal);
                    }
                  }}
                >
                  <div className="goal-item-top">
                    <div className="goal-item-title-wrap">
                      <h3 className="goal-item-title">
                        {goal.name.trim() || 'Untitled Goal'}
                      </h3>
                      <div className="goal-item-badges">
                        <span className={`status-pill ${meta.pillClass}`}>
                          {meta.label}
                        </span>
                        {isDueToday ? (
                          <span className="status-pill is-orange">Due today</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="goal-item-dates tabular-nums">
                    <CalendarIcon />
                    <span>
                      {goal.startDate}
                      {goal.targetDate ? ` → ${goal.targetDate}` : ' · No target date'}
                    </span>
                  </div>

                  {goal.note.trim().length > 0 ? (
                    <p className="goal-item-note">{goal.note.trim()}</p>
                  ) : null}

                  {hasTarget ? (
                    <div className="goal-item-progress">
                      <div className="progress-track" aria-hidden="true">
                        <div
                          className="progress-fill animate-progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="goal-item-progress-text tabular-nums">
                        {formatCentavos(saved)} / {formatCentavos(goal.target)} ({pct}%)
                      </span>
                    </div>
                  ) : goalLogged > 0 ? (
                    <span className="goal-item-progress-text tabular-nums">
                      {formatCentavos(saved)} logged to this goal
                    </span>
                  ) : null}

                  {goal.status === GOAL_STATUS.COMPLETED ? (
                    <div className="goal-item-footer">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm animate-interactive"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUndoGoal(goal);
                        }}
                      >
                        <UndoIcon />
                        Undo
                      </button>
                    </div>
                  ) : null}
                </div>

                <GoalCardMenu
                  goal={goal}
                  todayIso={todayIso}
                  onConfirmGoal={onRequestConfirmGoal}
                  onSetBackGoal={onSetBackGoal}
                  onToggleHold={onToggleHold}
                  onDeleteGoal={onDeleteGoal}
                />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
