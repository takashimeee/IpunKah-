import { useId, useState, type FormEvent } from 'react';
import type { LogEntry } from '../lib/calc.ts';
import {
  centavosToInputString,
  formatCentavos,
  getTodayLocalISO,
  isValidLocalDateISO,
  parsePesosToCentavos,
} from '../lib/money.ts';
import { SearchIcon } from './Icons.tsx';

type DailyLogProps = {
  log: LogEntry[];
  logTotal: number;
  todayIso: string;
  onSaveEntry: (entry: LogEntry) => void;
  onDeleteEntry: (date: string) => void;
};

export function DailyLog({
  log,
  logTotal,
  todayIso,
  onSaveEntry,
  onDeleteEntry,
}: DailyLogProps) {
  const dateId = useId();
  const amountId = useId();
  const errorId = useId();
  const searchId = useId();

  const [date, setDate] = useState(() => getTodayLocalISO());
  const [amountRaw, setAmountRaw] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const existingForDate = log.some((entry) => entry.date === date);
  const query = search.trim().toLowerCase();
  const filteredLog = query
    ? log.filter(
        (entry) =>
          entry.date.toLowerCase().includes(query) ||
          formatCentavos(entry.amount).toLowerCase().includes(query),
      )
    : log;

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
    onSaveEntry({ date, amount: parsed.centavos });
    setAmountRaw('');
  }

  function handleEdit(entry: LogEntry) {
    setDate(entry.date);
    setAmountRaw(centavosToInputString(entry.amount));
    setError(null);
  }

  return (
    <section
      className="card animate-card animate-card-hover"
      style={{ '--stagger': 8 } as React.CSSProperties}
      aria-labelledby="daily-log-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="daily-log-heading" className="card-title">
            Daily Savings Log
          </h2>
          <p className="card-subtitle tabular-nums">
            Keep track of every hulog drop &middot; Logged total: {formatCentavos(logTotal)}
          </p>
        </div>

        <div className="log-toolbar">
          <div className="search-wrap">
            <label htmlFor={searchId} className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0,0,0,0)' }}>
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
              placeholder="Search date or amount..."
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="status-pill is-lime tabular-nums">
            {log.length} {log.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </div>

      <form className="log-form-row" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={dateId}>
            Date
          </label>
          <input
            id={dateId}
            type="date"
            className="text-input"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setError(null);
            }}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor={amountId}>
            Amount saved
          </label>
          <div className={`peso-input-wrap${error ? ' is-invalid' : ''}`}>
            <span className="peso-prefix" aria-hidden="true">
              ₱
            </span>
            <input
              id={amountId}
              type="text"
              inputMode="decimal"
              className="peso-input"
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

        <button type="submit" className="btn btn-primary animate-interactive">
          {existingForDate ? 'Replace entry' : 'Add entry'}
        </button>
      </form>

      {error ? (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      ) : null}

      {existingForDate ? (
        <p className="field-hint">
          Saving will replace the existing entry for {date}.
        </p>
      ) : null}

      {log.length === 0 ? (
        <p className="empty-note">No daily savings logged yet. Drop your first hulog above!</p>
      ) : filteredLog.length === 0 ? (
        <p className="empty-note">No log entries match &ldquo;{search}&rdquo;.</p>
      ) : (
        <div className="log-table-wrap">
          <table className="log-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredLog.map((entry) => {
                const isToday = entry.date === todayIso;
                return (
                  <tr key={entry.date} className="animate-row">
                    <td data-label="Date" className="tabular-nums" style={{ fontWeight: 600 }}>
                      {entry.date}
                    </td>
                    <td data-label="Amount" className="tabular-nums" style={{ fontWeight: 800 }}>
                      {formatCentavos(entry.amount)}
                    </td>
                    <td data-label="Status">
                      <span className={`status-pill ${isToday ? 'is-lime' : 'is-good'}`}>
                        {isToday ? 'Today' : 'Saved'}
                      </span>
                    </td>
                    <td data-label="Action">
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
                          onClick={() => onDeleteEntry(entry.date)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
