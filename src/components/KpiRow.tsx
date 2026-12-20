import type { CalcResult } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { CommuteIcon, FoodIcon, PiggyIcon, WalletIcon } from './Icons.tsx';

type KpiRowProps = {
  calc: CalcResult;
};

export function KpiRow({ calc }: KpiRowProps) {
  const hulogTone =
    calc.status === 'needs_exceed'
      ? 'is-danger'
      : calc.dailySavings > 0
        ? ''
        : 'is-warn';

  return (
    <div className="kpi-grid" aria-label="Daily money highlights">
      <article
        className="kpi-card animate-card animate-card-hover"
        style={{ '--stagger': 1 } as React.CSSProperties}
      >
        <div className="kpi-top">
          <span className="kpi-label">Daily Money</span>
          <span className="kpi-icon-ring">
            <WalletIcon />
          </span>
        </div>
        <strong className="kpi-value tabular-nums">
          {formatCentavos(calc.dailyMoney)}
        </strong>
        <div className="kpi-footer">
          <span className="kpi-delta">Starting budget</span>
          <span className="kpi-note">Step 1</span>
        </div>
      </article>

      <article
        className="kpi-card animate-card animate-card-hover"
        style={{ '--stagger': 2 } as React.CSSProperties}
      >
        <div className="kpi-top">
          <span className="kpi-label">Commute Spent</span>
          <span className="kpi-icon-ring is-commute">
            <CommuteIcon />
          </span>
        </div>
        <strong className="kpi-value tabular-nums">
          {formatCentavos(calc.commuteSpent)}
        </strong>
        <div className="kpi-footer">
          <span className="kpi-delta is-commute">
            {calc.commuteSharePct}% of daily
          </span>
          <span className="kpi-note">Step 2</span>
        </div>
      </article>

      <article
        className="kpi-card animate-card animate-card-hover"
        style={{ '--stagger': 3 } as React.CSSProperties}
      >
        <div className="kpi-top">
          <span className="kpi-label">Food Spent</span>
          <span className="kpi-icon-ring is-food">
            <FoodIcon />
          </span>
        </div>
        <strong className="kpi-value tabular-nums">
          {formatCentavos(calc.foodSpent)}
        </strong>
        <div className="kpi-footer">
          <span className="kpi-delta is-food">
            {calc.foodSharePct}% of daily
          </span>
          <span className="kpi-note">Step 3</span>
        </div>
      </article>

      <article
        className="kpi-card animate-card animate-card-hover"
        style={{ '--stagger': 4 } as React.CSSProperties}
      >
        <div className="kpi-top">
          <span className="kpi-label">Rec. Hulog</span>
          <span className="kpi-icon-ring is-lime">
            <PiggyIcon />
          </span>
        </div>
        <strong className="kpi-value tabular-nums">
          {formatCentavos(Math.max(0, calc.dailySavings))}
        </strong>
        <div className="kpi-footer">
          <span className={`kpi-delta ${hulogTone}`}>
            {calc.status === 'needs_exceed'
              ? 'Over budget'
              : `${calc.hulogSharePct}% saved`}
          </span>
          <span className="kpi-note">Piggy bank</span>
        </div>
      </article>
    </div>
  );
}
