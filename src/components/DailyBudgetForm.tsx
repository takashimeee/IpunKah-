import { useId } from 'react';
import { PesoField } from './PesoField.tsx';

type DailyBudgetFormProps = {
  dailyMoney: number;
  dailyNeeds: number;
  guiltFreePct: number;
  onChangeDailyMoney: (centavos: number) => void;
  onChangeDailyNeeds: (centavos: number) => void;
  onChangeGuiltFreePct: (pct: number) => void;
};

export function DailyBudgetForm({
  dailyMoney,
  dailyNeeds,
  guiltFreePct,
  onChangeDailyMoney,
  onChangeDailyNeeds,
  onChangeGuiltFreePct,
}: DailyBudgetFormProps) {
  const sliderId = useId();

  return (
    <section className="card animate-card" aria-labelledby="daily-budget-heading">
      <div className="card-header">
        <h2 id="daily-budget-heading" className="card-title">
          Daily Money
        </h2>
      </div>

      <div className="field-grid field-grid-two">
        <PesoField
          label="Daily money"
          valueCentavos={dailyMoney}
          onValidCentavos={onChangeDailyMoney}
        />
        <PesoField
          label="Daily needs"
          valueCentavos={dailyNeeds}
          onValidCentavos={onChangeDailyNeeds}
        />
      </div>

      <div className="slider-row">
        <label className="field-label" htmlFor={sliderId}>
          <span>Guilt-free spending</span>
          <span className="pct-pill">{guiltFreePct}%</span>
        </label>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={guiltFreePct}
          className="slider-input"
          onChange={(e) => onChangeGuiltFreePct(Number(e.target.value))}
        />
      </div>
    </section>
  );
}
