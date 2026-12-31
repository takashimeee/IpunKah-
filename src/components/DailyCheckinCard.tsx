import { useId, useState } from 'react';
import {
  GUILT_FREE_WARNING_THRESHOLD,
  calculateTreat,
  sumCategoryAmounts,
  type CalcResult,
  type CategoryAmounts,
  type GuiltFreeMode,
} from '../lib/calc.ts';
import {
  CATEGORIES,
  CATEGORY_BY_ID,
  type CategoryId,
} from '../lib/categories.ts';
import {
  centavosToInputString,
  formatCentavos,
  parsePesosToCentavos,
} from '../lib/money.ts';
import { AddCategoryModal } from './AddCategoryModal.tsx';
import {
  CategoryIcon,
  ChartIcon,
  CloseIcon,
  DailyMoneyIcon,
  MinusIcon,
  PlusIcon,
  TreatIcon,
} from './Icons.tsx';

export type IponDraftValues = {
  dailyMoney: number;
  categoryAmounts: CategoryAmounts;
  guiltFreeMode: GuiltFreeMode;
  guiltFreePct: number;
  guiltFreeAmount: number;
};

type DailyCheckinCardProps = {
  calc: CalcResult;
  draft: IponDraftValues;
  selectedCategories: CategoryId[];
  hasConfirmed: boolean;
  isStale: boolean;
  onChangeDraft: (patch: Partial<IponDraftValues>) => void;
  onAddCategory: (id: CategoryId) => void;
  onRemoveCategory: (id: CategoryId) => void;
  onConfirm: () => void;
};

type BarItem = {
  id: string;
  label: string;
  tooltipTitle: string;
  value: number;
  color: string;
};

function DraftPesoRow({
  label,
  hint,
  iconColor,
  icon,
  raw,
  error,
  onChangeRaw,
  onRemove,
}: {
  label: string;
  hint: string;
  iconColor: string;
  icon: React.ReactNode;
  raw: string;
  error: string | null;
  onChangeRaw: (next: string) => void;
  onRemove?: () => void;
}) {
  const inputId = useId();
  const errorId = useId();

  return (
    <div className="checkin-row">
      <div className="checkin-row-head">
        <label className="checkin-step-label" htmlFor={inputId}>
          <span
            className="checkin-label-icon"
            style={{ color: iconColor }}
            aria-hidden="true"
          >
            {icon}
          </span>
          {label}
        </label>
        <div className="checkin-row-meta">
          <span className="checkin-balance">{hint}</span>
          {onRemove ? (
            <button
              type="button"
              className="cat-remove-btn animate-interactive"
              aria-label={`Remove ${label}`}
              title={`Remove ${label}`}
              onClick={onRemove}
            >
              <CloseIcon />
            </button>
          ) : null}
        </div>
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
  selectedCategories,
  hasConfirmed,
  isStale,
  onChangeDraft,
  onAddCategory,
  onRemoveCategory,
  onConfirm,
}: DailyCheckinCardProps) {
  const sliderId = useId();
  const pesoTreatId = useId();
  const [selectedBar, setSelectedBar] = useState<string>('hulog');
  const [showChart, setShowChart] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false,
  );
  const [warningDismissed, setWarningDismissed] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [dailyRaw, setDailyRaw] = useState(() =>
    centavosToInputString(draft.dailyMoney),
  );
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [catRaws, setCatRaws] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const id of selectedCategories) {
      out[id] = centavosToInputString(draft.categoryAmounts[id] ?? 0);
    }
    return out;
  });
  const [catErrors, setCatErrors] = useState<Record<string, string | null>>({});
  const [treatRaw, setTreatRaw] = useState(() =>
    draft.guiltFreeAmount > 0 ? centavosToInputString(draft.guiltFreeAmount) : '',
  );
  const [treatError, setTreatError] = useState<string | null>(null);

  // Sync raw strings when parent resets/restores draft externally (e.g. after logging or restore)
  const [prevDraftSync, setPrevDraftSync] = useState(draft);
  if (
    prevDraftSync.dailyMoney !== draft.dailyMoney ||
    prevDraftSync.categoryAmounts !== draft.categoryAmounts ||
    prevDraftSync.guiltFreeAmount !== draft.guiltFreeAmount
  ) {
    setPrevDraftSync(draft);
    const parsedDaily = parsePesosToCentavos(dailyRaw);
    if (!parsedDaily.ok || parsedDaily.centavos !== draft.dailyMoney) {
      setDailyRaw(centavosToInputString(draft.dailyMoney));
    }
    const nextCatRaws: Record<string, string> = { ...catRaws };
    for (const id of selectedCategories) {
      const targetVal = draft.categoryAmounts[id] ?? 0;
      const currentRaw = catRaws[id] ?? '0';
      const parsed = parsePesosToCentavos(currentRaw);
      if (!parsed.ok || parsed.centavos !== targetVal) {
        nextCatRaws[id] = centavosToInputString(targetVal);
      }
    }
    setCatRaws(nextCatRaws);

    const parsedTreat =
      treatRaw.trim() === '' ? { ok: true as const, centavos: 0 } : parsePesosToCentavos(treatRaw);
    if (!parsedTreat.ok || parsedTreat.centavos !== draft.guiltFreeAmount) {
      setTreatRaw(
        draft.guiltFreeAmount > 0 ? centavosToInputString(draft.guiltFreeAmount) : '',
      );
    }
  }

  function handleDailyChange(nextRaw: string) {
    setDailyRaw(nextRaw);
    if (nextRaw.trim() === '') {
      setDailyError('Enter a daily amount.');
      const nextPatch = { dailyMoney: 0 };
      setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
      onChangeDraft(nextPatch);
      return;
    }
    const parsed = parsePesosToCentavos(nextRaw);
    if (!parsed.ok) {
      setDailyError(parsed.error);
      const nextPatch = { dailyMoney: 0 };
      setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
      onChangeDraft(nextPatch);
      return;
    }
    setDailyError(null);
    const nextPatch = { dailyMoney: parsed.centavos };
    setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
    onChangeDraft(nextPatch);
  }

  function handleCategoryChange(id: CategoryId, nextRaw: string) {
    setCatRaws((prev) => ({ ...prev, [id]: nextRaw }));
    if (nextRaw.trim() === '') {
      setCatErrors((prev) => ({ ...prev, [id]: null }));
      const nextMap = { ...draft.categoryAmounts, [id]: 0 };
      setPrevDraftSync((prev) => ({ ...prev, categoryAmounts: nextMap }));
      onChangeDraft({ categoryAmounts: nextMap });
      return;
    }
    const parsed = parsePesosToCentavos(nextRaw);
    if (!parsed.ok) {
      setCatErrors((prev) => ({ ...prev, [id]: parsed.error }));
      return;
    }
    setCatErrors((prev) => ({ ...prev, [id]: null }));
    const nextMap = { ...draft.categoryAmounts, [id]: parsed.centavos };
    setPrevDraftSync((prev) => ({ ...prev, categoryAmounts: nextMap }));
    onChangeDraft({ categoryAmounts: nextMap });
  }

  function handleRemoveCategory(id: CategoryId) {
    setCatRaws((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    setCatErrors((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    onRemoveCategory(id);
  }

  function handlePickCategory(id: CategoryId) {
    setCatRaws((prev) => ({ ...prev, [id]: '0' }));
    setCatErrors((prev) => ({ ...prev, [id]: null }));
    onAddCategory(id);
  }

  function handlePctChange(nextPct: number) {
    const clamped = Math.min(100, Math.max(0, Math.round(nextPct)));
    if (clamped <= GUILT_FREE_WARNING_THRESHOLD && warningDismissed) {
      setWarningDismissed(false);
    }
    onChangeDraft({ guiltFreePct: clamped });
  }

  function handleTreatPesoChange(nextRaw: string) {
    setTreatRaw(nextRaw);
    if (nextRaw.trim() === '') {
      setTreatError(null);
      const nextPatch = { guiltFreeAmount: 0 };
      setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
      onChangeDraft(nextPatch);
      return;
    }
    const parsed = parsePesosToCentavos(nextRaw);
    if (!parsed.ok) {
      setTreatError(parsed.error);
      return;
    }
    setTreatError(null);
    const nextPatch = { guiltFreeAmount: parsed.centavos };
    setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
    onChangeDraft(nextPatch);
  }

  function switchToPesoMode() {
    const draftSpent = sumCategoryAmounts(activeAmounts);
    const draftLeftover = Math.max(0, draft.dailyMoney - draftSpent);
    const currentAmount = calculateTreat(draftLeftover, {
      mode: 'pct',
      pct: draft.guiltFreePct,
    }).amount;
    setTreatError(null);
    setTreatRaw(currentAmount > 0 ? centavosToInputString(currentAmount) : '');
    const nextPatch: Partial<IponDraftValues> = {
      guiltFreeMode: 'peso',
      guiltFreeAmount: currentAmount,
    };
    setPrevDraftSync((prev) => ({ ...prev, ...nextPatch }));
    onChangeDraft(nextPatch);
  }

  function switchToSliderMode() {
    const draftSpent = sumCategoryAmounts(activeAmounts);
    const draftLeftover = Math.max(0, draft.dailyMoney - draftSpent);
    const clamped = Math.min(draft.guiltFreeAmount, draftLeftover);
    const nextPct =
      draftLeftover > 0
        ? Math.min(100, Math.round((clamped * 100) / draftLeftover))
        : draft.guiltFreePct;
    setTreatError(null);
    onChangeDraft({
      guiltFreeMode: 'pct',
      guiltFreePct: nextPct,
    });
  }

  const activeAmounts: CategoryAmounts = {};
  for (const id of selectedCategories) {
    activeAmounts[id] = draft.categoryAmounts[id] ?? 0;
  }

  const draftSpent = sumCategoryAmounts(activeAmounts);
  const draftLeftover = Math.max(0, draft.dailyMoney - draftSpent);
  const treatPreview = calculateTreat(draftLeftover, {
    mode: draft.guiltFreeMode,
    pct: draft.guiltFreePct,
    pesoAmount: draft.guiltFreeAmount,
  });

  const hasFieldError =
    dailyError !== null ||
    Object.values(catErrors).some((msg) => msg !== null) ||
    (draft.guiltFreeMode === 'peso' && treatError !== null);
  const canConfirm = draft.dailyMoney > 0 && !hasFieldError;
  const showResults = hasConfirmed && !isStale && calc.dailyMoney > 0;
  const showWarning = treatPreview.shouldWarn && !warningDismissed;
  const allAdded = selectedCategories.length >= CATEGORIES.length;

  const safeHulog = Math.max(0, calc.dailySavings);

  const bars: BarItem[] = [
    {
      id: 'daily',
      label: 'Budget',
      tooltipTitle: 'Daily Money',
      value: calc.dailyMoney,
      color: 'var(--bg-track)',
    },
    {
      id: 'spent',
      label: 'Spent',
      tooltipTitle: 'Total Spent',
      value: calc.totalOut,
      color: 'var(--seg-food)',
    },
    {
      id: 'left',
      label: 'Left',
      tooltipTitle: 'Leftover',
      value: Math.max(0, calc.available),
      color: 'var(--orange)',
    },
    {
      id: 'treat',
      label: 'Treat',
      tooltipTitle: 'Guilt-free',
      value: calc.guiltFree,
      color: 'var(--seg-guilt)',
    },
    {
      id: 'hulog',
      label: 'Hulog',
      tooltipTitle: 'Recommended Hulog',
      value: safeHulog,
      color: 'var(--lime)',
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
            Set your budget, expenses, and guilt-free treat before pressing Confirm.
          </p>
        </div>
      </div>

      <div className="checkin-list">
        <DraftPesoRow
          label="Daily Money"
          hint="Start of day"
          iconColor="var(--lime-deep)"
          icon={<DailyMoneyIcon />}
          raw={dailyRaw}
          error={dailyError}
          onChangeRaw={handleDailyChange}
        />

        {selectedCategories.map((id) => {
          const cat = CATEGORY_BY_ID[id];
          return (
            <DraftPesoRow
              key={id}
              label={cat.label}
              hint={cat.hint}
              iconColor={cat.color}
              icon={<CategoryIcon id={cat.id} />}
              raw={catRaws[id] ?? '0'}
              error={catErrors[id] ?? null}
              onChangeRaw={(next) => handleCategoryChange(id, next)}
              onRemove={() => handleRemoveCategory(id)}
            />
          );
        })}

        <button
          type="button"
          className="btn btn-ghost add-category-btn animate-interactive"
          disabled={allAdded}
          onClick={() => setIsAddModalOpen(true)}
        >
          <PlusIcon />
          <span>{allAdded ? 'All categories added' : 'Add category'}</span>
        </button>

        <div className="checkin-row guilt-row">
          <div className="guilt-header">
            <label
              className="checkin-step-label"
              htmlFor={draft.guiltFreeMode === 'pct' ? sliderId : pesoTreatId}
            >
              <span
                className="checkin-label-icon"
                style={{ color: 'var(--seg-guilt)' }}
                aria-hidden="true"
              >
                <TreatIcon />
              </span>
              Guilt-free treat
            </label>
            <div className="guilt-readout tabular-nums">
              {draft.guiltFreeMode === 'pct' ? (
                <>
                  <strong className="guilt-pct-big">{treatPreview.pct}%</strong>
                  <span className="guilt-peso-preview">
                    {treatPreview.pct}% = {formatCentavos(treatPreview.amount)}
                  </span>
                </>
              ) : (
                <>
                  <strong className="guilt-pct-big">
                    {formatCentavos(treatPreview.amount)}
                  </strong>
                  <span className="guilt-peso-preview">
                    {treatPreview.pct}% of leftover
                  </span>
                </>
              )}
            </div>
          </div>

          {draft.guiltFreeMode === 'pct' ? (
            <div className="guilt-controls">
              <button
                type="button"
                className="stepper-btn animate-interactive"
                aria-label="Decrease guilt-free percentage by 1"
                disabled={treatPreview.pct <= 0}
                onClick={() => handlePctChange(treatPreview.pct - 1)}
              >
                <MinusIcon />
              </button>
              <input
                id={sliderId}
                type="range"
                min={0}
                max={100}
                step={1}
                value={treatPreview.pct}
                className="slider-input"
                onChange={(e) => handlePctChange(Number(e.target.value))}
              />
              <button
                type="button"
                className="stepper-btn animate-interactive"
                aria-label="Increase guilt-free percentage by 1"
                disabled={treatPreview.pct >= 100}
                onClick={() => handlePctChange(treatPreview.pct + 1)}
              >
                <PlusIcon />
              </button>
            </div>
          ) : (
            <div className="guilt-peso-input-block">
              <div className={`peso-input-wrap${treatError ? ' is-invalid' : ''}`}>
                <span className="peso-prefix" aria-hidden="true">
                  ₱
                </span>
                <input
                  id={pesoTreatId}
                  type="text"
                  inputMode="decimal"
                  className="peso-input tabular-nums"
                  value={treatRaw}
                  placeholder="0.00"
                  aria-invalid={treatError !== null}
                  onChange={(e) => handleTreatPesoChange(e.target.value)}
                />
              </div>
              {treatError ? (
                <span className="field-error" role="alert">
                  {treatError}
                </span>
              ) : null}
              {treatPreview.clamped ? (
                <span className="guilt-clamp-note" role="status">
                  Clamped to {formatCentavos(draftLeftover)} (your leftover) so you don&apos;t go over budget.
                </span>
              ) : null}
            </div>
          )}

          <div className="guilt-mode-row">
            <button
              type="button"
              className="btn-link-inline guilt-mode-toggle animate-interactive"
              onClick={
                draft.guiltFreeMode === 'pct' ? switchToPesoMode : switchToSliderMode
              }
            >
              {draft.guiltFreeMode === 'pct' ? 'Type amount instead' : 'Use slider'}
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
                        className="bar-fill animate-bar-height"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: bar.color,
                          opacity: isSelected || bar.id !== 'daily' ? 1 : 0.72,
                        }}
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

      {isAddModalOpen ? (
        <AddCategoryModal
          selected={selectedCategories}
          onPick={handlePickCategory}
          onClose={() => setIsAddModalOpen(false)}
        />
      ) : null}
    </section>
  );
}
