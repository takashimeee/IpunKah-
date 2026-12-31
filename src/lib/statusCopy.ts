import type { CalcResult, Goal } from './calc.ts';
import { formatCentavos } from './money.ts';

export type BannerTone = 'good' | 'warn' | 'danger' | 'neutral';

export function getStatusCopy(
  calc: CalcResult,
  goal: Goal | null,
  usualHulog?: number,
): { tone: BannerTone; pill: string; title: string; detail: string } {
  const safeHulog = Math.max(0, calc.dailySavings);
  const needsStretch =
    calc.required !== null &&
    usualHulog !== undefined &&
    calc.required > usualHulog;

  switch (calc.status) {
    case 'needs_exceed':
      return {
        tone: 'danger',
        pill: 'Over budget',
        title: 'Expenses exceed daily money',
        detail:
          'Your expenses add up to more than your daily money. Lower one or raise daily money to save.',
      };
    case 'no_goal':
      return {
        tone: 'neutral',
        pill: 'No goal',
        title: 'No goal set yet',
        detail: `Recommended hulog is ${formatCentavos(safeHulog)}. Add a goal to track your progress and target date.`,
      };
    case 'completed':
      return {
        tone: 'good',
        pill: 'Completed',
        title: 'Goal reached',
        detail: `${goal?.name.trim() || 'Your goal'} is completed.`,
      };
    case 'date_passed':
      return {
        tone: 'warn',
        pill: 'Past due',
        title: 'Target date has passed',
        detail: 'Use Set back on the goal menu to pick a later date, or confirm it as completed.',
      };
    case 'no_savings':
      return {
        tone: 'warn',
        pill: '₱0 hulog',
        title: 'No savings at this setting',
        detail:
          'Lower your guilt-free treat or daily expenses to free up money for your ipon.',
      };
    case 'impossible':
      return {
        tone: 'warn',
        pill: 'Steep pace',
        title: 'Medyo mahirap ito',
        detail: `Medyo mahirap ito: you'll need ${formatCentavos(calc.required ?? 0)} a day.${
          calc.earliestDate !== null
            ? ` At your current leftover (${formatCentavos(calc.available)}/day), earliest date is ${calc.earliestDate}.`
            : ''
        }`,
      };
    case 'reduce_spending':
      return {
        tone: 'warn',
        pill: 'Adjust split',
        title: needsStretch ? 'Medyo mahirap ito' : 'Lower guilt-free to hit your date',
        detail: needsStretch
          ? `Medyo mahirap ito: you'll need ${formatCentavos(calc.required ?? 0)} a day. Slide guilt-free to ${calc.maxGuiltFreePct ?? 0}% or less to keep up.`
          : `Save ${formatCentavos(calc.required ?? 0)}/day and slide guilt-free to ${calc.maxGuiltFreePct ?? 0}% or less.`,
      };
    case 'on_track':
      if (needsStretch && calc.required !== null) {
        return {
          tone: 'warn',
          pill: 'Stretch pace',
          title: 'Medyo mahirap ito',
          detail: `Medyo mahirap ito: you'll need ${formatCentavos(calc.required)} a day to reach your goal by ${goal?.targetDate}.`,
        };
      }
      if (goal !== null && goal.target <= 0) {
        return {
          tone: 'good',
          pill: 'Active',
          title: goal.name.trim() || 'Active goal',
          detail: goal.targetDate
            ? `Target date: ${goal.targetDate}. Recommended hulog is ${formatCentavos(safeHulog)}/day.`
            : `Recommended hulog is ${formatCentavos(safeHulog)}/day.`,
        };
      }
      if (goal?.targetDate !== null && calc.required !== null) {
        return {
          tone: 'good',
          pill: 'On track',
          title: 'On track for your target date',
          detail: `Save at least ${formatCentavos(calc.required)}/day to reach your goal by ${goal?.targetDate}.`,
        };
      }
      return {
        tone: 'good',
        pill: 'On track',
        title: 'On track',
        detail: `Save ${formatCentavos(safeHulog)}/day to reach your goal in ${calc.daysNeeded} day${calc.daysNeeded === 1 ? '' : 's'} (est. ${calc.estimatedDate}).`,
      };
  }
}
