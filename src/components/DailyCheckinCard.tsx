import { useId, useState } from 'react';
import {
  GUILT_FREE_WARNING_THRESHOLD,
  getGuiltFreePreview,
  type CalcResult,
} from '../lib/calc.ts';
import {
  centavosToInputString,
  formatCentavos,
  parsePesosToCentavos,
} from '../lib/money.ts';
import { ChartIcon, CloseIcon, MinusIcon, PlusIcon } from './Icons.tsx';

export type IponDraftValues = {
  dailyMoney: number;
  commuteSpent: number;
  foodSpent: number;
  dailyNeeds: number;
  guiltFreePct: number;
};

type DailyCheckinCardProps = {
  calc: CalcResult;
  draft: IponDraftValues;
  hasConfirmed: boolean;
  isStale: boolean;
  onChangeDraft: (patch: Partial<IponDraftValues>) => void;
  onConfirm: () => void;
};

type BarItem = {
  id: string;
  label: string;
  tooltipTitle: string;
  value: number;
  tone: 'neutral' | 'commute' | 'food' | 'orange' | 'lime';
};

type FieldKey = 'dailyMoney' | 'commuteSpent' | 'foodSpent' | 'dailyNeeds';

function DraftPesoRow({
  label,
  hint,
  dotColor,
  raw,
  error,
  onChangeRaw,
}: {
  label: string;
  hint: string;
  dotColor: string;
  raw: string;
  error: string | null;
  onChangeRaw: (next: string) => void;
}) {
  const inputId = useId();
  const errorId = useId();

  return (
    <div className="checkin-row">
      <div className="checkin-row-head">
        <label className="checkin-step-label" htmlFor={inputId}>
          <span className="legend-dot" style={{ background: dotColor }} />
          {label}
        </label>
        <span className="checkin-balance">{hint}</span>
      </div>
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
          placeholder="0"
          aria-invalid={error !== null}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChangeRaw(e.target.value)}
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

export function DailyCheckinCard({
  calc,
  draft,
  hasConfirmed,
  isStale,
  onChangeDraft,
  onConfirm,
}: DailyCheckinCardProps) {
  const sliderId = useId();
  const [selectedBar, setSelectedBar] = useState<string>('hulog');
  const [showChart, setShowChart] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false,
  );
  const [warningDismissed, setWarningDismissed] = useState(false);

  const [rawValues, setRawValues] = useState<Record<FieldKey, string>>(() => ({
    dailyMoney: centavosToInputString(draft.dailyMoney),
    commuteSpent: centavosToInputString(draft.commuteSpent),
    foodSpent: centavosToInputString(draft.foodSpent),
    dailyNeeds: centavosToInputString(draft.dailyNeeds),
  }));
  const [errors, setErrors] = useState<Record<FieldKey, string | null>>({
    dailyMoney: null,
    commuteSpent: null,
    foodSpent: null,
    dailyNeeds: null,
  });

  // Sync raw strings if parent resets/restores draft externally (e.g. .docx restore)
  const [prevDraftSync, setPrevDraftSync] = useState(draft);
  if (
    prevDraftSync.dailyMoney !== draft.dailyMoney ||
    prevDraftSync.commuteSpent !== draft.commuteSpent ||
    prevDraftSync.foodSpent !== draft.foodSpent ||
    prevDraftSync.dailyNeeds !== draft.dailyNeeds
  ) {
    setPrevDraftSync(draft);
    const nextRaw = { ...rawValues };
    const keys: FieldKey[] = [
      'dailyMoney',
      'commuteSpent',
      'foodSpent',
      'dailyNeeds',
    ];
    for (const key of keys) {
      const parsed = parsePesosToCentavos(rawValues[key]);
      if (!parsed.ok || parsed.centavos !== draft[key]) {
        nextRaw[key] = centavosToInputString(draft[key]);
      }
    }
    setRawValues(nextRaw);
  }

  function handlePesoChange(key: FieldKey, nextRaw: string) {
    setRawValues((prev) => ({ ...prev, [key]: nextRaw }));

    if (nextRaw.trim() === '') {
      setErrors((prev) => ({
        ...prev,
        [key]: key === 'dailyMoney' ? 'Enter a daily amount.' : null,
      }));
      const nextPatch = { [key]: 0 } as Partial<IponDraftValues>;
      setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
      onChangeDraft(nextPatch);
      return;
    }

    const parsed = parsePesosToCentavos(nextRaw);
    if (!parsed.ok) {
      setErrors((prev) => ({ ...prev, [key]: parsed.error }));
      if (key === 'dailyMoney') {
        const nextPatch = { dailyMoney: 0 };
        setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
        onChangeDraft(nextPatch);
      }
      return;
    }

    setErrors((prev) => ({ ...prev, [key]: null }));
    const nextPatch = { [key]: parsed.centavos } as Partial<IponDraftValues>;
    setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
    onChangeDraft(nextPatch);
  }

  function handlePctChange(nextPct: number) {
    const clamped = Math.min(100, Math.max(0, Math.round(nextPct)));
    if (clamped <= GUILT_FREE_WARNING_THRESHOLD && warningDismissed) {
      setWarningDismissed(false);
    }
    onChangeDraft({ guiltFreePct: clamped });
  }

  const preview = getGuiltFreePreview(draft.dailyMoney, draft.guiltFreePct);
  const hasFieldError = Object.values(errors).some((msg) => msg !== null);
  const canConfirm = draft.dailyMoney > 0 && !hasFieldError;
  const showResults = hasConfirmed && !isStale && calc.dailyMoney > 0;
  const showWarning = preview.shouldWarn && !warningDismissed;

  const safeHulog = Math.max(0, calc.dailySavings);

  const bars: BarItem[] = [
    {
      id: 'daily',
      label: 'Budget',
      tooltipTitle: 'Daily Money',
      value: calc.dailyMoney,
      tone: 'neutral',
    },
    {
      id: 'commute',
      label: 'Commute',
      tooltipTitle: 'Commute Spent',
      value: calc.commuteSpent,
      tone: 'commute',
    },
    {
      id: 'food',
      label: 'Food',
      tooltipTitle: 'Food Spent',
      value: calc.foodSpent,
      tone: 'food',
    },
    {
      id: 'left',
      label: 'Left',
      tooltipTitle: 'Leftover',
      value: Math.max(0, calc.available),
      tone: 'orange',
    },
    {
      id: 'hulog',
      label: 'Hulog',
      tooltipTitle: 'Recommended Hulog',
      value: safeHulog,
      tone: 'lime',
    },
  ];

  const maxBar = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <section
      className="card animate-card"
      aria-labelledby="daily-checkin-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="daily-checkin-heading" className="card-title">
            Daily Check-in
          </h2>
          <p className="card-subtitle">
            Set your budget, expenses, and guilt-free % before pressing Confirm.
          </p>
        </div>
      </div>

      <div className="checkin-list">
        <DraftPesoRow
          label="Daily Money"
          hint="Start of day"
          dotColor="var(--lime-deep)"
          raw={rawValues.dailyMoney}
          error={errors.dailyMoney}
          onChangeRaw={(next) => handlePesoChange('dailyMoney', next)}
        />

        <DraftPesoRow
          label="Commute"
          hint="Fare & transport"
          dotColor="var(--seg-commute)"
          raw={rawValues.commuteSpent}
          error={errors.commuteSpent}
          onChangeRaw={(next) => handlePesoChange('commuteSpent', next)}
        />

        <DraftPesoRow
          label="Food"
          hint="Meals & snacks"
          dotColor="var(--seg-food)"
          raw={rawValues.foodSpent}
          error={errors.foodSpent}
          onChangeRaw={(next) => handlePesoChange('foodSpent', next)}
        />

        <DraftPesoRow
          label="Other Needs"
          hint="Essentials"
          dotColor="var(--seg-needs)"
          raw={rawValues.dailyNeeds}
          error={errors.dailyNeeds}
          onChangeRaw={(next) => handlePesoChange('dailyNeeds', next)}
        />

        <div className="checkin-row guilt-row">
          <div className="guilt-header">
            <label className="checkin-step-label" htmlFor={sliderId}>
              <span
                className="legend-dot"
                style={{ background: 'var(--seg-guilt)' }}
              />
              Guilt-free treat
            </label>
            <div className="guilt-readout tabular-nums">
              <strong className="guilt-pct-big">{preview.pct}%</strong>
              <span className="guilt-peso-preview">
                {preview.pct}% = {formatCentavos(preview.amount)}
              </span>
            </div>
          </div>

          <div className="guilt-controls">
            <button
              type="button"
              className="stepper-btn animate-interactive"
              aria-label="Decrease guilt-free percentage by 1"
              disabled={preview.pct <= 0}
              onClick={() => handlePctChange(preview.pct - 1)}
            >
              <MinusIcon />
            </button>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={100}
              step={1}
              value={preview.pct}
              className="slider-input"
              onChange={(e) => handlePctChange(Number(e.target.value))}
            />
            <button
              type="button"
              className="stepper-btn animate-interactive"
              aria-label="Increase guilt-free percentage by 1"
              disabled={preview.pct >= 100}
              onClick={() => handlePctChange(preview.pct + 1)}
            >
              <PlusIcon />
            </button>
          </div>

          {showWarning ? (
            <div className="guilt-warning" role="status">
              <span className="guilt-warning-text">
                Hey there, I feel this is a little too big, doesn&apos;t it?
              </span>
              <button
                type="button"
                className="guilt-warning-dismiss animate-interactive"
                aria-label="Dismiss gentle warning"
                onClick={() => setWarningDismissed(true)}
              >
                <CloseIcon />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-confirm-calc animate-interactive"
        disabled={!canConfirm}
        onClick={onConfirm}
      >
        {showResults ? 'Confirmed' : 'Confirm'}
      </button>

      {showResults ? (
        <>
          <button
            type="button"
            className="chart-toggle-btn animate-interactive"
            aria-expanded={showChart}
            onClick={() => setShowChart((prev) => !prev)}
          >
            <ChartIcon />
            <span>
              {showChart ? 'Hide comparison chart' : 'Show comparison chart'}
            </span>
          </button>

          {showChart ? (
            <div className="chart-box">
              <div
                className="bar-chart"
                role="list"
                aria-label="Daily money comparison chart"
              >
                {bars.map((bar) => {
                  const pct =
                    calc.dailyMoney === 0 && bar.value === 0
                      ? 8
                      : Math.max(8, Math.round((bar.value / maxBar) * 100));
                  const isSelected = selectedBar === bar.id;
                  const toneClass =
                    bar.tone === 'neutral' ? '' : ` is-${bar.tone}`;
                  const dimClass =
                    !isSelected && bar.tone === 'neutral' ? ' is-dimmed' : '';

                  return (
                    <button
                      key={bar.id}
                      type="button"
                      role="listitem"
                      className={`bar-col${isSelected ? ' is-selected' : ''}`}
                      aria-label={`${bar.tooltipTitle}: ${formatCentavos(bar.value)}`}
                      onClick={() => setSelectedBar(bar.id)}
                      onMouseEnter={() => setSelectedBar(bar.id)}
                      onFocus={() => setSelectedBar(bar.id)}
                    >
                      {isSelected ? (
                        <span
                          className="bar-tooltip animate-tooltip"
                          aria-hidden="true"
                        >
                          <span className="bar-tooltip-title">
                            {bar.tooltipTitle}
                          </span>
                          <span className="bar-tooltip-val tabular-nums">
                            {formatCentavos(bar.value)}
                          </span>
                        </span>
                      ) : null}
                      <span
                        className={`bar-fill animate-bar-height${toneClass}${dimClass}`}
                        style={{ height: `${pct}%` }}
                      />
                      <span className="bar-label">{bar.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
