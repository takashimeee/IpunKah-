import { useId, useState } from 'react';
import { centavosToInputString, parsePesosToCentavos } from '../lib/money.ts';

type PesoFieldProps = {
  label: string;
  valueCentavos: number;
  onValidCentavos: (centavos: number) => void;
  mustBePositive?: boolean;
  hideLabel?: boolean;
  hint?: string;
  placeholder?: string;
};

export function PesoField({
  label,
  valueCentavos,
  onValidCentavos,
  mustBePositive = false,
  hideLabel = false,
  hint,
  placeholder = '0.00',
}: PesoFieldProps) {
  const inputId = useId();
  const errorId = useId();
  const [prevValueCentavos, setPrevValueCentavos] = useState(valueCentavos);
  const [raw, setRaw] = useState(() => centavosToInputString(valueCentavos));
  const [error, setError] = useState<string | null>(null);

  if (valueCentavos !== prevValueCentavos) {
    setPrevValueCentavos(valueCentavos);
    const parsed = parsePesosToCentavos(raw);
    if (!parsed.ok || parsed.centavos !== valueCentavos) {
      setRaw(centavosToInputString(valueCentavos));
      setError(null);
    }
  }

  function handleChange(nextRaw: string) {
    setRaw(nextRaw);
    const parsed = parsePesosToCentavos(nextRaw);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (mustBePositive && parsed.centavos <= 0) {
      setError('Amount must be greater than ₱0.00.');
      return;
    }
    setError(null);
    setPrevValueCentavos(parsed.centavos);
    onValidCentavos(parsed.centavos);
  }

  return (
    <div className="field">
      <label
        className={hideLabel ? 'sr-only' : 'field-label'}
        htmlFor={inputId}
      >
        <span>{label}</span>
        {hint && !hideLabel ? <span className="field-hint">{hint}</span> : null}
      </label>
      <div className={`peso-input-wrap${error ? ' is-invalid' : ''}`}>
        <span className="peso-prefix" aria-hidden="true">
          ₱
        </span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          className="peso-input tabular-nums"
          value={raw}
          placeholder={placeholder}
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => handleChange(e.target.value)}
        />
      </div>
      {error ? (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
