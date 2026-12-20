import { useState } from 'react';
import type { CalcResult } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { ChevronRightIcon } from './Icons.tsx';
import { PesoField } from './PesoField.tsx';

type MoneyComputationCardProps = {
  calc: CalcResult;
  onChangeDailyMoney: (centavos: number) => void;
  onChangeCommuteSpent: (centavos: number) => void;
  onChangeFoodSpent: (centavos: number) => void;
};

type BarItem = {
  id: string;
  label: string;
  tooltipTitle: string;
  value: number;
  tone: 'neutral' | 'commute' | 'food' | 'orange' | 'lime';
};

export function MoneyComputationCard({
  calc,
  onChangeDailyMoney,
  onChangeCommuteSpent,
  onChangeFoodSpent,
}: MoneyComputationCardProps) {
  const [selectedBar, setSelectedBar] = useState<string>('after-food');

  const bars: BarItem[] = [
    {
      id: 'daily',
      label: 'Money',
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
      id: 'after-food',
      label: 'Left',
      tooltipTitle: 'After Commute & Food',
      value: Math.max(0, calc.afterFood),
      tone: 'orange',
    },
    {
      id: 'hulog',
      label: 'Hulog',
      tooltipTitle: 'Recommended Hulog',
      value: Math.max(0, calc.dailySavings),
      tone: 'lime',
    },
  ];

  const maxBar = Math.max(1, ...bars.map((bar) => bar.value));
  const afterFoodNegative = calc.afterFood < 0;

  return (
    <section
      className="card animate-card animate-card-hover"
      style={{ '--stagger': 3 } as React.CSSProperties}
      aria-labelledby="money-computation-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="money-computation-heading" className="card-title">
            Money Computation
          </h2>
          <p className="card-subtitle">
            Series: Daily Money &gt; Commute Spent &gt; Food Spent
          </p>
        </div>
      </div>

      <div className="comp-headline">
        <strong className="comp-big-value tabular-nums">
          {formatCentavos(calc.afterFood)}
        </strong>
        <span
          className={`delta-badge${
            afterFoodNegative
              ? ' is-danger'
              : calc.totalExpenses > 0
                ? ' is-orange'
                : ''
          }`}
        >
          {afterFoodNegative
            ? 'Expenses exceed money'
            : calc.totalExpenses > 0
              ? `−${formatCentavos(calc.totalExpenses)} spent`
              : 'Left after expenses'}
        </span>
      </div>

      <div className="series-flow" role="group" aria-label="Expense computation series">
        <div className="series-step is-active">
          <div className="series-step-tag">
            <span>
              <span className="series-dot" style={{ background: 'var(--lime-deep)' }} />
              1. Daily
            </span>
          </div>
          <PesoField
            label="Daily Money"
            valueCentavos={calc.dailyMoney}
            onValidCentavos={onChangeDailyMoney}
          />
          <span className="series-balance tabular-nums">Start of day</span>
        </div>

        <span className="series-chevron" aria-hidden="true">
          <ChevronRightIcon />
        </span>

        <div className="series-step">
          <div className="series-step-tag">
            <span>
              <span className="series-dot" style={{ background: 'var(--seg-commute)' }} />
              2. Commute
            </span>
          </div>
          <PesoField
            label="Commute Spent"
            valueCentavos={calc.commuteSpent}
            onValidCentavos={onChangeCommuteSpent}
          />
          <span className="series-balance tabular-nums">
            Left: {formatCentavos(calc.afterCommute)}
          </span>
        </div>

        <span className="series-chevron" aria-hidden="true">
          <ChevronRightIcon />
        </span>

        <div className="series-step">
          <div className="series-step-tag">
            <span>
              <span className="series-dot" style={{ background: 'var(--seg-food)' }} />
              3. Food
            </span>
          </div>
          <PesoField
            label="Food Spent"
            valueCentavos={calc.foodSpent}
            onValidCentavos={onChangeFoodSpent}
          />
          <span className="series-balance tabular-nums">
            Left: {formatCentavos(calc.afterFood)}
          </span>
        </div>
      </div>

      <div className="chart-box">
        <div className="chart-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--seg-commute)' }} />
            Commute
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--seg-food)' }} />
            Food
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--orange)' }} />
            After Spent
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: 'var(--lime)' }} />
            Hulog
          </span>
        </div>

        <div className="bar-chart" role="list" aria-label="Daily money series chart">
          {bars.map((bar) => {
            const pct = calc.dailyMoney === 0 && bar.value === 0
              ? 8
              : Math.max(8, Math.round((bar.value / maxBar) * 100));
            const isSelected = selectedBar === bar.id;
            const toneClass = bar.tone === 'neutral' ? '' : ` is-${bar.tone}`;
            const dimClass = !isSelected && bar.tone === 'neutral' ? ' is-dimmed' : '';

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
                  <span className="bar-tooltip animate-tooltip" aria-hidden="true">
                    <span className="bar-tooltip-title">{bar.tooltipTitle}</span>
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
    </section>
  );
}
