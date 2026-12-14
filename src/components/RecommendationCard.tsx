import type { CalcResult, Goal } from '../lib/calc.ts';
import { formatCentavos } from '../lib/money.ts';

type RecommendationCardProps = {
  calc: CalcResult;
  goal: Goal | null;
};

type BannerTone = 'good' | 'warn' | 'danger' | 'neutral';

function getBannerContent(
  calc: CalcResult,
  goal: Goal | null,
): { tone: BannerTone; title: string; detail: string } {
  switch (calc.status) {
    case 'needs_exceed':
      return {
        tone: 'danger',
        title: 'Needs exceed daily money',
        detail:
          'Your daily needs are higher than your daily money. Lower daily needs or increase daily money to start saving.',
      };
    case 'no_goal':
      return {
        tone: 'neutral',
        title: 'No goal set yet',
        detail: `You can save ${formatCentavos(calc.dailySavings)} per day right now. Add a goal to see your timeline.`,
      };
    case 'completed':
      return {
        tone: 'good',
        title: 'Goal reached',
        detail: `${goal?.name.trim() || 'Your goal'} is fully funded.`,
      };
    case 'date_passed':
      return {
        tone: 'warn',
        title: 'Target date has passed',
        detail: 'Pick a later target date or clear the target date to get a new timeline.',
      };
    case 'no_savings':
      return {
        tone: 'warn',
        title: 'No savings at this setting',
        detail:
          'Daily savings is ₱0.00. Lower your guilt-free spending percentage or adjust daily needs.',
      };
    case 'impossible':
      return {
        tone: 'danger',
        title: 'Not possible by that target date',
        detail:
          calc.earliestDate !== null
            ? `You would need ${formatCentavos(calc.required ?? 0)} per day, which is more than your available ${formatCentavos(calc.available)}. Earliest possible date is ${calc.earliestDate}.`
            : 'With ₱0.00 available per day, no completion date can be estimated yet.',
      };
    case 'reduce_spending':
      return {
        tone: 'warn',
        title: 'Lower guilt-free spending to hit your date',
        detail: `Save ${formatCentavos(calc.required ?? 0)} per day and lower guilt-free spending to ${calc.maxGuiltFreePct ?? 0}% or less.`,
      };
    case 'on_track':
      if (goal?.targetDate !== null && calc.required !== null) {
        return {
          tone: 'good',
          title: 'On track for your target date',
          detail: `Save at least ${formatCentavos(calc.required)} per day to reach your goal by ${goal?.targetDate}.`,
        };
      }
      return {
        tone: 'good',
        title: 'On track',
        detail: `Save ${formatCentavos(calc.dailySavings)} per day to reach your goal in ${calc.daysNeeded} day${calc.daysNeeded === 1 ? '' : 's'} (estimated ${calc.estimatedDate}).`,
      };
  }
}

export function RecommendationCard({ calc, goal }: RecommendationCardProps) {
  const { tone, title, detail } = getBannerContent(calc, goal);

  return (
    <section className="card animate-card" aria-labelledby="recommendation-heading">
      <div className="card-header">
        <h2 id="recommendation-heading" className="card-title">
          Recommendation
        </h2>
      </div>
      <div className={`status-banner is-${tone} animate-status`} role="status">
        <strong className="status-title">{title}</strong>
        <p className="status-detail">{detail}</p>
      </div>
    </section>
  );
}
