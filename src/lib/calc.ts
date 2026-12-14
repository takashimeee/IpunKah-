import { addDaysLocalISO, diffCalendarDays } from './money.ts';

export type Goal = {
  name: string;
  target: number; // centavos, greater than 0
  startingSaved: number; // centavos, default 0
  targetDate: string | null; // YYYY-MM-DD
};

export type LogEntry = {
  date: string; // YYYY-MM-DD
  amount: number; // centavos
};

export type AppData = {
  version: 1;
  dailyMoney: number; // centavos
  dailyNeeds: number; // centavos, default 0
  guiltFreePct: number; // whole number 0-100, default 30
  goal: Goal | null;
  log: LogEntry[]; // one entry per date, centavos
};

export type AppStatus =
  | 'needs_exceed'
  | 'no_goal'
  | 'completed'
  | 'date_passed'
  | 'no_savings'
  | 'impossible'
  | 'reduce_spending'
  | 'on_track';

export type CalcResult = {
  available: number;
  guiltFree: number;
  dailySavings: number;
  logTotal: number;
  saved: number;
  remaining: number;
  progressPct: number;
  daysNeeded: number | null;
  estimatedDate: string | null;
  daysLeft: number | null;
  required: number | null;
  maxGuiltFreePct: number | null;
  earliestDate: string | null;
  status: AppStatus;
};

/**
 * Pure calculation engine for daily split, goal progress, and recommendation status.
 */
export function calculateAppState(data: AppData, todayIso: string): CalcResult {
  const available = data.dailyMoney - data.dailyNeeds;
  const guiltFree =
    available > 0 ? Math.floor((available * data.guiltFreePct) / 100) : 0;
  const dailySavings = available - guiltFree;

  const logTotal = data.log.reduce((sum, entry) => sum + entry.amount, 0);
  const goal = data.goal;

  const saved = goal ? goal.startingSaved + logTotal : logTotal;
  const remaining = goal ? Math.max(0, goal.target - saved) : 0;
  const progressPct =
    goal && goal.target > 0
      ? remaining === 0
        ? 100
        : Math.min(99, Math.floor((saved / goal.target) * 100))
      : 0;

  const daysNeeded =
    goal && remaining > 0 && dailySavings > 0
      ? Math.ceil(remaining / dailySavings)
      : goal && remaining === 0
        ? 0
        : null;

  const estimatedDate =
    daysNeeded !== null ? addDaysLocalISO(todayIso, daysNeeded) : null;

  const daysLeft =
    goal && goal.targetDate !== null
      ? diffCalendarDays(todayIso, goal.targetDate)
      : null;

  const required =
    goal && daysLeft !== null && daysLeft > 0
      ? Math.ceil(remaining / daysLeft)
      : null;

  const maxGuiltFreePct =
    available > 0 && required !== null
      ? Math.floor(((available - required) * 100) / available)
      : null;

  const earliestDate =
    goal && remaining > 0 && available > 0
      ? addDaysLocalISO(todayIso, Math.ceil(remaining / available))
      : null;

  const status = determineStatus({
    dailyMoney: data.dailyMoney,
    dailyNeeds: data.dailyNeeds,
    available,
    dailySavings,
    goal,
    remaining,
    daysLeft,
    required,
  });

  return {
    available,
    guiltFree,
    dailySavings,
    logTotal,
    saved,
    remaining,
    progressPct,
    daysNeeded,
    estimatedDate,
    daysLeft,
    required,
    maxGuiltFreePct,
    earliestDate,
    status,
  };
}

function determineStatus(params: {
  dailyMoney: number;
  dailyNeeds: number;
  available: number;
  dailySavings: number;
  goal: Goal | null;
  remaining: number;
  daysLeft: number | null;
  required: number | null;
}): AppStatus {
  const {
    dailyMoney,
    dailyNeeds,
    available,
    dailySavings,
    goal,
    remaining,
    daysLeft,
    required,
  } = params;

  if (dailyNeeds > dailyMoney) {
    return 'needs_exceed';
  }
  if (goal === null) {
    return 'no_goal';
  }
  if (remaining === 0) {
    return 'completed';
  }
  if (goal.targetDate !== null && daysLeft !== null && daysLeft <= 0) {
    return 'date_passed';
  }
  if (goal.targetDate === null && dailySavings === 0) {
    return 'no_savings';
  }
  if (goal.targetDate !== null && required !== null && required > available) {
    return 'impossible';
  }
  if (goal.targetDate !== null && required !== null && required > dailySavings) {
    return 'reduce_spending';
  }
  return 'on_track';
}
