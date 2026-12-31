import { useState } from 'react';
import {
  GOAL_STATUS,
  GOAL_STATUS_META,
  getGoalLogTotal,
  type Goal,
  type LogEntry,
} from '../lib/calc.ts';
import { diffCalendarDays, formatCentavos } from '../lib/money.ts';
import { computeGoalStreak } from '../lib/streaks.ts';
import { AlkansyaCard } from './AlkansyaCard.tsx';
import { GoalCardMenu } from './GoalCardMenu.tsx';
import { CalendarIcon, PauseIcon, PlusIcon, UndoIcon } from './Icons.tsx';

type GoalSectionProps = {
  goals: Goal[];
  log: LogEntry[];
  todayIso: string;
  usualHulog: number;
  onAddGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onRequestConfirmGoal: (goal: Goal) => void;
  onUndoGoal: (goal: Goal) => void;
  onSetBackGoal: (goal: Goal, newTargetDate: string) => void;
  onHoldToday: (goal: Goal) => void;
  onDeleteGoal: (goal: Goal) => void;
};

export function GoalSection({
  goals,
  log,
  todayIso,
  usualHulog,
  onAddGoal,
  onEditGoal,
  onRequestConfirmGoal,
  onUndoGoal,
  onSetBackGoal,
  onHoldToday,
  onDeleteGoal,
}: GoalSectionProps) {
  const [openStreakGoalId, setOpenStreakGoalId] = useState<string | null>(null);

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
            const isHeldToday =
              (goal.heldDates?.includes(todayIso) ?? false) ||
              goal.status === GOAL_STATUS.ON_HOLD;
            const remaining = hasTarget ? Math.max(0, goal.target - saved) : 0;
            const daysLeft =
              goal.targetDate !== null
                ? diffCalendarDays(todayIso, goal.targetDate)
                : null;
            const needPerDay =
              hasTarget &&
              remaining > 0 &&
              daysLeft !== null &&
              daysLeft > 0 &&
              goal.status !== GOAL_STATUS.COMPLETED
                ? Math.ceil(remaining / daysLeft)
                : null;
            const isStretchPace = needPerDay !== null && needPerDay > usualHulog;
            const goalStreak = computeGoalStreak(
              goal,
              log,
              todayIso,
              needPerDay ?? 0,
            );
            const showStreakJar = openStreakGoalId === goal.id;

            return (
              <article
                key={goal.id}
                role="listitem"
                className={`goal-item-card animate-row${
                  isHeldToday ? ' is-paused' : ''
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
                        <span
                          className={`status-pill ${
                            isHeldToday && goal.status === GOAL_STATUS.ACTIVE
                              ? 'is-warn'
                              : meta.pillClass
                          }`}
                        >
                          {isHeldToday && goal.status === GOAL_STATUS.ACTIVE
                            ? 'On hold today'
                            : meta.label}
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

                  {isStretchPace && needPerDay !== null ? (
                    <p className="goal-stretch-note tabular-nums">
                      Medyo mahirap ito: you&apos;ll need {formatCentavos(needPerDay)} a day.
                    </p>
                  ) : needPerDay !== null ? (
                    <span className="field-hint tabular-nums">
                      Need {formatCentavos(needPerDay)}/day ({daysLeft} {daysLeft === 1 ? 'day' : 'days'} left)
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
                  ) : (
                    <div className="goal-item-quick-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm animate-interactive"
                        onClick={(e) => {
                          e.stopPropagation();
                          onHoldToday(goal);
                        }}
                      >
                        <PauseIcon />
                        {isHeldToday ? 'Resume' : 'Hold today'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm animate-interactive tabular-nums"
                        aria-expanded={showStreakJar}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenStreakGoalId((prev) =>
                            prev === goal.id ? null : goal.id,
                          );
                        }}
                      >
                        {goalStreak.streak}d streak
                        {goalStreak.pendingBawi > 0
                          ? ` · +${formatCentavos(goalStreak.pendingBawi)}`
                          : ''}
                      </button>
                    </div>
                  )}

                  {showStreakJar ? (
                    <div
                      className="goal-streak-inline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <AlkansyaCard
                        title={`${goal.name.trim() || 'Goal'} Streak`}
                        state={goalStreak}
                        compact
                      />
                    </div>
                  ) : null}
                </div>

                <GoalCardMenu
                  goal={goal}
                  todayIso={todayIso}
                  onConfirmGoal={onRequestConfirmGoal}
                  onSetBackGoal={onSetBackGoal}
                  onHoldToday={onHoldToday}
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
