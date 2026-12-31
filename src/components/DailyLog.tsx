import { useId, useMemo, useState, type FormEvent } from 'react';
import {
  GOAL_STATUS,
  getGoalLabel,
  getLogTotals,
  sortLogEntries,
  type CalcResult,
  type Goal,
  type LogEntry,
  type LogEntryType,
} from '../lib/calc.ts';
import {
  centavosToInputString,
  formatCentavos,
  isValidLocalDateISO,
  parsePesosToCentavos,
  today,
} from '../lib/money.ts';
import { createLogEntryId } from '../lib/storage.ts';
import {
  CATEGORIES,
  LEGACY_OTHER_CATEGORY,
  getCategoryDisplay,
  type AnyCategoryId,
} from '../lib/categories.ts';

type LogSection = 'all' | 'personal' | 'goal';

type DailyLogProps = {
  log: LogEntry[];
  goals: Goal[];
  todayIso: string;
  confirmedCalc: CalcResult | null;
  onSaveEntry: (entry: LogEntry) => void;
  onDeleteEntry: (idOrDate: string) => void;
};

import { ChevronDownIcon, SearchIcon } from './Icons.tsx';

function hasBreakdown(entry: LogEntry): boolean {
  return (
    entry.dailyMoney !== undefined ||
    entry.commuteSpent !== undefined ||
    entry.foodSpent !== undefined ||
    entry.dailyNeeds !== undefined ||
    (entry.categoryAmounts !== undefined &&
      Object.keys(entry.categoryAmounts).length > 0) ||
    entry.guiltFreePct !== undefined ||
    entry.guiltFree !== undefined ||
    entry.recommendedHulog !== undefined
  );
}

function getEntryKey(entry: LogEntry, fallbackIdx = 0): string {
  return entry.id && entry.id.trim().length > 0
    ? entry.id
    : `${entry.date}-${fallbackIdx}`;
}

export function DailyLog({
  log,
  goals,
  todayIso,
  confirmedCalc,
  onSaveEntry,
  onDeleteEntry,
}: DailyLogProps) {
  const dateId = useId();
  const amountId = useId();
  const destId = useId();
  const errorId = useId();
  const searchId = useId();

  const [section, setSection] = useState<LogSection>('all');
  const [date, setDate] = useState(() => today());
  const [amountRaw, setAmountRaw] = useState('');
  const [destValue, setDestValue] = useState<string>('personal');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [attachedCalc, setAttachedCalc] = useState<CalcResult | null>(null);
  const [editingEntry, setEditingEntry] = useState<LogEntry | null>(null);

  const activeGoals = useMemo(
    () => goals.filter((goal) => goal.status === GOAL_STATUS.ACTIVE),
    [goals],
  );

  const recommendedHulog = confirmedCalc
    ? Math.max(0, confirmedCalc.dailySavings)
    : 0;

  const { allTotal, personalTotal, goalTotal } = useMemo(
    () => getLogTotals(log),
    [log],
  );

  const sectionTotal =
    section === 'personal'
      ? personalTotal
      : section === 'goal'
        ? goalTotal
        : allTotal;

  const sectionCount = useMemo(() => {
    if (section === 'personal') {
      return log.filter((entry) => entry.type !== 'goal').length;
    }
    if (section === 'goal') {
      return log.filter((entry) => entry.type === 'goal').length;
    }
    return log.length;
  }, [log, section]);

  const query = search.trim().toLowerCase();
  const matchesQuery = (entry: LogEntry) => {
    if (!query) return true;
    const label = getGoalLabel(entry, goals);
    const dateMatch = entry.date.toLowerCase().includes(query);
    const amountMatch = formatCentavos(entry.amount)
      .toLowerCase()
      .includes(query);
    const dailyMatch =
      entry.dailyMoney !== undefined &&
      formatCentavos(entry.dailyMoney).toLowerCase().includes(query);
    const labelMatch = label.title.toLowerCase().includes(query);
    const deletedMatch = label.isDeleted && 'deleted goal'.includes(query);
    return dateMatch || amountMatch || dailyMatch || labelMatch || deletedMatch;
  };

  const filteredLog = useMemo(() => {
    const base =
      section === 'personal'
        ? log.filter((entry) => entry.type !== 'goal')
        : section === 'goal'
          ? log.filter((entry) => entry.type === 'goal')
          : log;
    return sortLogEntries(base.filter(matchesQuery));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log, section, query, goals]);

  const goalGroups = useMemo(() => {
    if (section !== 'goal') return [];
    const groups = new Map<
      string,
      {
        goalId: string;
        title: string;
        isDeleted: boolean;
        subtotal: number;
        entries: LogEntry[];
      }
    >();

    for (const entry of filteredLog) {
      const key = entry.goalId ?? 'unknown-goal';
      const label = getGoalLabel(entry, goals);
      const existing = groups.get(key);
      if (existing) {
        existing.entries.push(entry);
        existing.subtotal += entry.amount;
      } else {
        groups.set(key, {
          goalId: key,
          title: label.title,
          isDeleted: label.isDeleted,
          subtotal: entry.amount,
          entries: [entry],
        });
      }
    }

    return Array.from(groups.values());
  }, [section, filteredLog, goals]);

  function buildSnapshotFields(): Omit<
    LogEntry,
    'id' | 'date' | 'amount' | 'type' | 'goalId' | 'goalTitle'
  > {
    const source = attachedCalc ?? (editingEntry ? null : confirmedCalc);
    if (source && source.dailyMoney > 0) {
      return {
        dailyMoney: source.dailyMoney,
        commuteSpent: source.commuteSpent,
        foodSpent: source.foodSpent,
        dailyNeeds: source.dailyNeeds,
        available: source.available,
        guiltFreePct:
          source.available > 0
            ? Math.round((source.guiltFree * 100) / source.available)
            : 0,
        guiltFree: source.guiltFree,
        recommendedHulog: Math.max(0, source.dailySavings),
        savedAt: new Date().toISOString(),
      };
    }
    if (editingEntry && hasBreakdown(editingEntry)) {
      return {
        dailyMoney: editingEntry.dailyMoney,
        commuteSpent: editingEntry.commuteSpent,
        foodSpent: editingEntry.foodSpent,
        dailyNeeds: editingEntry.dailyNeeds,
        available: editingEntry.available,
        guiltFreePct: editingEntry.guiltFreePct,
        guiltFree: editingEntry.guiltFree,
        recommendedHulog: editingEntry.recommendedHulog,
        savedAt: new Date().toISOString(),
      };
    }
    return { savedAt: new Date().toISOString() };
  }

  function resolveDestination(): {
    type: LogEntryType;
    goalId: string | null;
    goalTitle: string | null;
  } {
    if (destValue === 'personal') {
      return { type: 'personal', goalId: null, goalTitle: null };
    }
    const targetGoal = goals.find((goal) => goal.id === destValue);
    if (targetGoal) {
      return {
        type: 'goal',
        goalId: targetGoal.id,
        goalTitle: targetGoal.name.trim() || 'Untitled Goal',
      };
    }
    // Preserving a deleted goal when editing an entry originally linked to it
    if (
      editingEntry &&
      editingEntry.type === 'goal' &&
      editingEntry.goalId === destValue
    ) {
      return {
        type: 'goal',
        goalId: editingEntry.goalId,
        goalTitle: editingEntry.goalTitle ?? 'Untitled Goal',
      };
    }
    return { type: 'personal', goalId: null, goalTitle: null };
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidLocalDateISO(date)) {
      setError('Pick a valid calendar date.');
      return;
    }
    const parsed = parsePesosToCentavos(amountRaw);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    const id = editingEntry?.id ?? createLogEntryId();
    const snapshot = buildSnapshotFields();
    const destination = resolveDestination();
    onSaveEntry({
      id,
      date,
      amount: parsed.centavos,
      type: destination.type,
      goalId: destination.goalId,
      goalTitle: destination.goalTitle,
      ...snapshot,
    });
    setExpandedKey(id);
    setAmountRaw('');
    setAttachedCalc(null);
    setEditingEntry(null);
    setDestValue('personal');
  }

  function handleEdit(entry: LogEntry) {
    setDate(entry.date);
    setAmountRaw(centavosToInputString(entry.amount));
    setDestValue(
      entry.type === 'goal' && entry.goalId ? entry.goalId : 'personal',
    );
    setEditingEntry(entry);
    setAttachedCalc(null);
    setError(null);
  }

  function handleCancelEdit() {
    setEditingEntry(null);
    setAmountRaw('');
    setDestValue('personal');
    setError(null);
  }

  function handleUseRecommended() {
    if (!confirmedCalc) return;
    setDate(todayIso);
    setAmountRaw(centavosToInputString(recommendedHulog));
    setAttachedCalc(confirmedCalc);
    setEditingEntry(null);
    setError(null);
  }

  const activePreview = attachedCalc ?? (editingEntry ? null : confirmedCalc);

  const editingDeletedGoal =
    editingEntry &&
    editingEntry.type === 'goal' &&
    editingEntry.goalId &&
    !activeGoals.some((goal) => goal.id === editingEntry.goalId)
      ? getGoalLabel(editingEntry, goals)
      : null;

  function renderEntryCard(entry: LogEntry, idx: number, showLabel: boolean) {
    const key = getEntryKey(entry, idx);
    const isToday = entry.date === todayIso;
    const isExpanded = expandedKey === key;
    const detailed = hasBreakdown(entry);
    const label = getGoalLabel(entry, goals);

    return (
      <article
        key={key}
        role="listitem"
        className={`log-entry-card${isExpanded ? ' is-expanded' : ''}`}
      >
        <div className="log-entry-head">
          <button
            type="button"
            className="log-entry-toggle"
            aria-expanded={isExpanded}
            onClick={() =>
              setExpandedKey((prev) => (prev === key ? null : key))
            }
          >
            <div className="log-entry-main">
              <span className="log-entry-date tabular-nums">{entry.date}</span>
              <span
                className={`status-pill ${isToday ? 'is-lime' : 'is-good'}`}
              >
                {isToday ? 'Today' : 'Saved'}
              </span>
              {showLabel ? (
                <span
                  className={`status-pill ${
                    entry.type === 'goal'
                      ? label.isDeleted
                        ? 'is-neutral'
                        : 'is-orange'
                      : 'is-neutral'
                  }`}
                >
                  {entry.type === 'goal'
                    ? label.isDeleted
                      ? `${label.title} (deleted goal)`
                      : label.title
                    : 'Personal'}
                </span>
              ) : null}
              {entry.dailyMoney !== undefined ? (
                <span className="log-entry-meta tabular-nums">
                  Daily {formatCentavos(entry.dailyMoney)}
                </span>
              ) : null}
            </div>

            <div className="log-entry-right">
              <strong className="log-entry-total tabular-nums">
                {formatCentavos(entry.amount)}
              </strong>
              <span
                className={`log-entry-chevron${isExpanded ? ' is-open' : ''}`}
                aria-hidden="true"
              >
                <ChevronDownIcon />
              </span>
            </div>
          </button>
        </div>

        {isExpanded ? (
          <div className="log-entry-detail animate-panel">
            {detailed ? (
              <div className="log-detail-grid">
                <div className="log-detail-item">
                  <span className="log-detail-label">Daily amount</span>
                  <strong className="log-detail-val tabular-nums">
                    {entry.dailyMoney !== undefined
                      ? formatCentavos(entry.dailyMoney)
                      : '—'}
                  </strong>
                </div>
                {entry.categoryAmounts &&
                Object.keys(entry.categoryAmounts).length > 0 ? (
                  <>
                    {Object.entries(entry.categoryAmounts).map(([catKey, amt]) => {
                      const def =
                        CATEGORIES.find((c) => c.id === catKey) ??
                        (catKey === 'other' ? LEGACY_OTHER_CATEGORY : null);
                      const catLabel = def
                        ? def.label
                        : getCategoryDisplay(catKey as AnyCategoryId)?.label ?? catKey;
                      return (
                        <div key={catKey} className="log-detail-item">
                          <span className="log-detail-label">{catLabel}</span>
                          <strong className="log-detail-val tabular-nums">
                            {formatCentavos(amt)}
                          </strong>
                        </div>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <div className="log-detail-item">
                      <span className="log-detail-label">Commute</span>
                      <strong className="log-detail-val tabular-nums">
                        {entry.commuteSpent !== undefined
                          ? formatCentavos(entry.commuteSpent)
                          : '—'}
                      </strong>
                    </div>
                    <div className="log-detail-item">
                      <span className="log-detail-label">Food</span>
                      <strong className="log-detail-val tabular-nums">
                        {entry.foodSpent !== undefined
                          ? formatCentavos(entry.foodSpent)
                          : '—'}
                      </strong>
                    </div>
                    <div className="log-detail-item">
                      <span className="log-detail-label">Other</span>
                      <strong className="log-detail-val tabular-nums">
                        {entry.dailyNeeds !== undefined
                          ? formatCentavos(entry.dailyNeeds)
                          : '—'}
                      </strong>
                    </div>
                  </>
                )}
                <div className="log-detail-item">
                  <span className="log-detail-label">Leftover</span>
                  <strong className="log-detail-val tabular-nums">
                    {entry.available !== undefined
                      ? formatCentavos(entry.available)
                      : '—'}
                  </strong>
                </div>
                <div className="log-detail-item">
                  <span className="log-detail-label">Guilt-free treat</span>
                  <strong className="log-detail-val tabular-nums">
                    {entry.guiltFree !== undefined
                      ? `${
                          entry.guiltFreePct !== undefined
                            ? `${entry.guiltFreePct}% · `
                            : ''
                        }${formatCentavos(entry.guiltFree)}`
                      : '—'}
                  </strong>
                </div>
                <div className="log-detail-item">
                  <span className="log-detail-label">Rec. hulog</span>
                  <strong className="log-detail-val tabular-nums">
                    {entry.recommendedHulog !== undefined
                      ? formatCentavos(entry.recommendedHulog)
                      : '—'}
                  </strong>
                </div>
                <div className="log-detail-item is-highlight">
                  <span className="log-detail-label">Total saved</span>
                  <strong className="log-detail-val tabular-nums">
                    {formatCentavos(entry.amount)}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="field-hint">
                Saved before detailed breakdown logging. Edit and update after
                confirming your Ipon check-in to record full details.
              </p>
            )}

            <div className="log-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm animate-interactive"
                onClick={() => handleEdit(entry)}
              >
                Edit
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm animate-interactive"
                onClick={() => onDeleteEntry(entry.id ?? entry.date)}
              >
                Delete
              </button>
            </div>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <section
      className="card animate-card"
      aria-labelledby="daily-log-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="daily-log-heading" className="card-title">
            Daily Savings Log
          </h2>
          <p className="card-subtitle tabular-nums">
            Total saved: {formatCentavos(sectionTotal)} &middot; {sectionCount}{' '}
            {sectionCount === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        {log.length > 0 ? (
          <div className="log-toolbar">
            <div className="search-wrap">
              <label htmlFor={searchId} className="sr-only">
                Search log entries
              </label>
              <span className="search-icon">
                <SearchIcon />
              </span>
              <input
                id={searchId}
                type="search"
                className="search-input"
                value={search}
                placeholder="Search date, goal, or amount..."
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        ) : null}
      </div>

      <div
        className="segmented-tabs"
        role="tablist"
        aria-label="Log view sections"
      >
        {(
          [
            { id: 'all', label: 'All', total: allTotal },
            { id: 'personal', label: 'Personal Ipon', total: personalTotal },
            { id: 'goal', label: 'Goal Ipon', total: goalTotal },
          ] as const
        ).map((tab) => {
          const isActive = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`segmented-tab animate-interactive${
                isActive ? ' is-active' : ''
              }`}
              onClick={() => setSection(tab.id)}
            >
              <span>{tab.label}</span>
              <span className="segmented-tab-total tabular-nums">
                {formatCentavos(tab.total)}
              </span>
            </button>
          );
        })}
      </div>

      <form className="log-form" onSubmit={handleSubmit} noValidate>
        <div className="log-form-row log-form-row-dest">
          <div className="field">
            <label className="field-label" htmlFor={dateId}>
              Date
            </label>
            <input
              id={dateId}
              type="date"
              className="text-input tabular-nums"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setError(null);
              }}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor={amountId}>
              Total saved
            </label>
            <div className={`peso-input-wrap${error ? ' is-invalid' : ''}`}>
              <span className="peso-prefix" aria-hidden="true">
                ₱
              </span>
              <input
                id={amountId}
                type="text"
                inputMode="decimal"
                className="peso-input tabular-nums"
                value={amountRaw}
                placeholder="0.00"
                aria-invalid={error !== null}
                aria-describedby={error ? errorId : undefined}
                onChange={(e) => {
                  setAmountRaw(e.target.value);
                  setError(null);
                }}
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor={destId}>
              Destination
            </label>
            <select
              id={destId}
              className="text-input select-input"
              value={destValue}
              onChange={(e) => setDestValue(e.target.value)}
            >
              <option value="personal">Personal Ipon</option>
              {activeGoals.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  Goal: {goal.name.trim() || 'Untitled Goal'}
                </option>
              ))}
              {editingDeletedGoal && editingEntry?.goalId ? (
                <option value={editingEntry.goalId}>
                  {editingDeletedGoal.isDeleted
                    ? `${editingDeletedGoal.title} (deleted goal)`
                    : editingDeletedGoal.title}
                </option>
              ) : null}
            </select>
          </div>

          <button type="submit" className="btn btn-primary animate-interactive">
            {editingEntry ? 'Update' : 'Save entry'}
          </button>
        </div>

        <div className="log-form-chips">
          {confirmedCalc && confirmedCalc.dailyMoney > 0 ? (
            <button
              type="button"
              className="btn-chip animate-interactive tabular-nums"
              onClick={handleUseRecommended}
            >
              Use rec. hulog ({formatCentavos(recommendedHulog)})
            </button>
          ) : null}

          {editingEntry ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm animate-interactive"
              onClick={handleCancelEdit}
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        {activePreview && activePreview.dailyMoney > 0 ? (
          <p className="field-hint tabular-nums">
            Will attach your confirmed breakdown: Daily{' '}
            {formatCentavos(activePreview.dailyMoney)} · Commute{' '}
            {formatCentavos(activePreview.commuteSpent)} · Food{' '}
            {formatCentavos(activePreview.foodSpent)} · Needs{' '}
            {formatCentavos(activePreview.dailyNeeds)} · Treat{' '}
            {formatCentavos(activePreview.guiltFree)} · Rec. hulog{' '}
            {formatCentavos(Math.max(0, activePreview.dailySavings))}
          </p>
        ) : null}

        {error ? (
          <span id={errorId} className="field-error" role="alert">
            {error}
          </span>
        ) : null}
      </form>

      {sectionCount === 0 ? (
        <p className="empty-note">
          {section === 'personal'
            ? 'No Personal Ipon entries yet.'
            : section === 'goal'
              ? 'No Goal Ipon entries yet. Log from the Ipon tab and choose Goal Ipon.'
              : 'No daily savings logged yet. Confirm your Ipon check-in and press Log.'}
        </p>
      ) : filteredLog.length === 0 ? (
        <p className="empty-note">No log entries match &ldquo;{search}&rdquo;.</p>
      ) : section === 'goal' ? (
        <div className="goal-group-list">
          {goalGroups.map((group) => (
            <div key={group.goalId} className="goal-group-section">
              <div className="goal-group-header">
                <div className="goal-group-title-wrap">
                  <h3 className="goal-group-title">{group.title}</h3>
                  {group.isDeleted ? (
                    <span className="status-pill is-neutral">(deleted goal)</span>
                  ) : null}
                </div>
                <strong className="goal-group-subtotal tabular-nums">
                  Subtotal: {formatCentavos(group.subtotal)}
                </strong>
              </div>
              <div className="log-card-list" role="list">
                {group.entries.map((entry, idx) =>
                  renderEntryCard(entry, idx, false),
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="log-card-list" role="list">
          {filteredLog.map((entry, idx) =>
            renderEntryCard(entry, idx, section === 'all'),
          )}
        </div>
      )}
    </section>
  );
}
