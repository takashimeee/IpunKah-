import { useId } from 'react';
import type { CalcResult, Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';
import { PesoField } from './PesoField.tsx';

type RecommendedHulogCardProps = {
  calc: CalcResult;
  goal: Goal | null;
  guiltFreePct: number;
  onChangeDailyNeeds: (centavos: number) => void;
  onChangeGuiltFreePct: (pct: number) => void;
};

type BannerTone = 'good' | 'warn' | 'danger' | 'neutral';

function getBannerContent(
  calc: CalcResult,
  goal: Goal | null,
): { tone: BannerTone; pill: string; title: string; detail: string } {
  switch (calc.status) {
    case 'needs_exceed':
      return {
        tone: 'danger',
        pill: 'Over budget',
        title: 'Expenses and needs exceed daily money',
        detail:
          'Commute, food, and daily needs add up to more than your daily money. Lower one of them or increase daily money to drop hulog.',
      };
    case 'no_goal':
      return {
        tone: 'neutral',
        pill: 'No goal',
        title: 'No goal set yet',
        detail: `Recommended hulog is ${formatCentavos(calc.dailySavings)} per day right now. Add a goal to see your target timeline.`,
      };
    case 'completed':
      return {
        tone: 'good',
        pill: 'Completed',
        title: 'Goal reached',
        detail: `${goal?.name.trim() || 'Your goal'} is fully funded.`,
      };
    case 'date_passed':
      return {
        tone: 'warn',
        pill: 'Date passed',
        title: 'Target date has passed',
        detail: 'Pick a later target date or clear the target date to get a new timeline.',
      };
    case 'no_savings':
      return {
        tone: 'warn',
        pill: '₱0 hulog',
        title: 'No savings at this setting',
        detail:
          'Recommended hulog is ₱0.00. Lower guilt-free spending percentage or adjust expenses and daily needs.',
      };
    case 'impossible':
      return {
        tone: 'danger',
        pill: 'Too tight',
        title: 'Not possible by that target date',
        detail:
          calc.earliestDate !== null
            ? `You would need ${formatCentavos(calc.required ?? 0)} per day, which is more than your available ${formatCentavos(calc.available)}. Earliest possible date is ${calc.earliestDate}.`
            : 'With ₱0.00 available per day, no completion date can be estimated yet.',
      };
    case 'reduce_spending':
      return {
        tone: 'warn',
        pill: 'Adjust split',
        title: 'Lower guilt-free spending to hit your date',
        detail: `Drop ${formatCentavos(calc.required ?? 0)} per day into your piggy bank and lower guilt-free spending to ${calc.maxGuiltFreePct ?? 0}% or less.`,
      };
    case 'on_track':
      if (goal?.targetDate !== null && calc.required !== null) {
        return {
          tone: 'good',
          pill: 'On track',
          title: 'On track for your target date',
          detail: `Drop at least ${formatCentavos(calc.required)} per day into your piggy bank to reach your goal by ${goal?.targetDate}.`,
        };
      }
      return {
        tone: 'good',
        pill: 'On track',
        title: 'On track',
        detail: `Drop ${formatCentavos(calc.dailySavings)} per day into your piggy bank to reach your goal in ${calc.daysNeeded} day${calc.daysNeeded === 1 ? '' : 's'} (estimated ${calc.estimatedDate}).`,
      };
  }
}

export function RecommendedHulogCard({
  calc,
  goal,
  guiltFreePct,
  onChangeDailyNeeds,
  onChangeGuiltFreePct,
}: RecommendedHulogCardProps) {
  const sliderId = useId();
  const { tone, pill, title, detail } = getBannerContent(calc, goal);

  return (
    <section
      className="card animate-card animate-card-hover"
      style={{ '--stagger': 5 } as React.CSSProperties}
      aria-labelledby="recommended-hulog-heading"
    >
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id="recommended-hulog-heading" className="card-title">
            Recommended Hulog
          </h2>
          <p className="card-subtitle">
            Group your daily needs with the daily split to see what goes into your piggy bank.
          </p>
        </div>
        <span className={`status-pill is-${tone === 'good' ? 'lime' : tone}`}>
          {pill}
        </span>
      </div>

      <div className="hulog-controls">
        <PesoField
          label="Daily needs"
          hint="Other essentials"
          valueCentavos={calc.dailyNeeds}
          onValidCentavos={onChangeDailyNeeds}
        />

        <div className="slider-row">
          <label className="field-label" htmlFor={sliderId}>
            <span>Guilt-free spending</span>
            <span className="pct-pill tabular-nums">{guiltFreePct}%</span>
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
      </div>

      <div className="split-grid">
        <div className="split-tile">
          <span className="split-label">Available</span>
          <strong className="split-value tabular-nums">
            {formatCentavos(calc.available)}
          </strong>
          <span className="split-sub">After commute, food &amp; needs</span>
        </div>

        <div className="split-tile is-guilt">
          <span className="split-label">Guilt-free ({guiltFreePct}%)</span>
          <strong className="split-value tabular-nums">
            {formatCentavos(calc.guiltFree)}
          </strong>
          <span className="split-sub">Flexible daily treat</span>
        </div>

        <div className="split-tile is-hulog">
          <span className="split-label">Recommended Hulog</span>
          <strong className="split-value tabular-nums">
            {formatCentavos(calc.dailySavings)}
          </strong>
          <span className="split-sub">Drop into piggy bank</span>
        </div>
      </div>

      <div className={`status-banner is-${tone} animate-status`} role="status">
        <div className="status-banner-head">
          <strong className="status-title">{title}</strong>
        </div>
        <p className="status-detail">{detail}</p>
      </div>
    </section>
  );
}
