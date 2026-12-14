import type { CalcResult } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';

type SplitSummaryProps = {
  calc: CalcResult;
  guiltFreePct: number;
};

export function SplitSummary({ calc, guiltFreePct }: SplitSummaryProps) {
  return (
    <section className="card animate-card" aria-labelledby="daily-split-heading">
      <div className="card-header">
        <h2 id="daily-split-heading" className="card-title">
          Daily Split
        </h2>
      </div>

      <div className="split-grid">
        <div className="split-tile">
          <span className="split-label">Available</span>
          <strong className="split-value">{formatCentavos(calc.available)}</strong>
        </div>
        <div className="split-tile is-guilt">
          <span className="split-label">Guilt-free ({guiltFreePct}%)</span>
          <strong className="split-value">{formatCentavos(calc.guiltFree)}</strong>
        </div>
        <div className="split-tile is-savings">
          <span className="split-label">Daily savings</span>
          <strong className="split-value">{formatCentavos(calc.dailySavings)}</strong>
        </div>
      </div>
    </section>
  );
}
