import type { CalcResult, Goal } from '../lib/calc.ts';
import { getStatusCopy } from '../lib/statusCopy.ts';

type StatusBannerProps = {
  calc: CalcResult;
  goal: Goal | null;
  usualHulog?: number;
};

export function StatusBanner({ calc, goal, usualHulog }: StatusBannerProps) {
  const { tone, title, detail } = getStatusCopy(calc, goal, usualHulog);
  return (
    <div className={`status-banner is-${tone}`} role="status">
      <div className="status-banner-head">
        <strong className="status-title">{title}</strong>
      </div>
      <p className="status-detail">{detail}</p>
    </div>
  );
}
