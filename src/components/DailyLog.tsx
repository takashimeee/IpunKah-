import { useId, useState, type FormEvent } from 'react';
import type { LogEntry } from '../lib/calc.ts';
import {
  centavosToInputString,
  formatCentavos,
  getTodayLocalISO,
  isValidLocalDateISO,
  parsePesosToCentavos,
} from '../lib/money.ts';

type DailyLogProps = {
  log: LogEntry[];
  logTotal: number;
  onSaveEntry: (entry: LogEntry) => void;
  onDeleteEntry: (date: string) => void;
};

export function DailyLog({
  log,
  logTotal,
  onSaveEntry,
  onDeleteEntry,
}: DailyLogProps) {
  const dateId = useId();
  const amountId = useId();
  const errorId = useId();

  const [date, setDate] = useState(() => getTodayLocalISO());
  const [amountRaw, setAmountRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  const existingForDate = log.some((entry) => entry.date === date);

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
    <section className="card animate-card" aria-labelledby="daily-log-heading">
      <div className="card-header">
        <h2 id="daily-log-heading" className="card-title">
          Daily Savings Log
        </h2>
        <span className="field-hint">Logged total: {formatCentavos(logTotal)}</span>
      </div>

      <form className="field-grid" onSubmit={handleSubmit} noValidate>
        <div className="field-grid field-grid-two">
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
        </div>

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

        <div>
          <button type="submit" className="btn btn-primary animate-interactive">
            {existingForDate ? 'Replace entry' : 'Add entry'}
          </button>
        </div>
      </form>

      {log.length === 0 ? (
        <p className="empty-note">No daily savings logged yet.</p>
      ) : (
        <ul className="log-list">
          {log.map((entry) => (
            <li key={entry.date} className="log-item">
              <div className="log-item-info">
                <span className="log-date">{entry.date}</span>
                <span className="log-amount">{formatCentavos(entry.amount)}</span>
              </div>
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
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
