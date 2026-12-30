import type { CalcResult, Goal } from '../lib/calc.ts';
import { getStatusCopy } from '../lib/statusCopy.ts';

type StatusBannerProps = {
  calc: CalcResult;
  goal: Goal | null;
};

export function StatusBanner({ calc, goal }: StatusBannerProps) {
  const { tone, title, detail } = getStatusCopy(calc, goal);
  return (
    <div className={`status-banner is-${tone}`} role="status">
      <div className="status-banner-head">
        <strong className="status-title">{title}</strong>
      </div>
      <p className="status-detail">{detail}</p>
    </div>
  );
}
