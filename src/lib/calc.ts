import { addDaysLocalISO, diffCalendarDays } from './money.ts';

/**
 * [ASSUMPTION] Single named constant for the guilt-free warning threshold (% of daily money).
 */
export const GUILT_FREE_WARNING_THRESHOLD = 30;

export const GOAL_STATUS = {
  ACTIVE: 'active',
  ON_HOLD: 'onHold',
  COMPLETED: 'completed',
} as const;

export type GoalStatus = (typeof GOAL_STATUS)[keyof typeof GOAL_STATUS];

export const GOAL_STATUS_META: Record<
  GoalStatus,
  { label: string; pillClass: string }
> = {
  [GOAL_STATUS.ACTIVE]: { label: 'Active', pillClass: 'is-lime' },
  [GOAL_STATUS.ON_HOLD]: { label: 'On hold', pillClass: 'is-warn' },
  [GOAL_STATUS.COMPLETED]: { label: 'Completed', pillClass: 'is-good' },
};

export const VALID_GOAL_STATUSES: ReadonlySet<string> = new Set(
  Object.values(GOAL_STATUS),
);

export function normalizeGoalStatus(value: unknown): GoalStatus | null {
  if (typeof value !== 'string') return null;
  if (value === 'on_hold') return GOAL_STATUS.ON_HOLD;
  if (VALID_GOAL_STATUSES.has(value)) return value as GoalStatus;
  return null;
}

export type LogEntryType = 'personal' | 'goal';

export type Goal = {
  id: string;
  name: string; // Title (editable)
  target: number; // centavos (>= 0; 0 means date/note-only goal without peso target)
  startingSaved: number; // centavos, default 0
  startDate: string; // YYYY-MM-DD
  targetDate: string | null; // YYYY-MM-DD
  note: string; // free text note
  status: GoalStatus;
};

export type LogEntry = {
  id?: string; // unique ID allowing multiple entries per day
  date: string; // YYYY-MM-DD
  amount: number; // centavos (total saved)
  type: LogEntryType;
  goalId: string | null; // required when type === 'goal', null when 'personal'
  goalTitle?: string | null; // snapshot saved on goal entries
  dailyMoney?: number; // centavos entered
  commuteSpent?: number; // centavos
  foodSpent?: number; // centavos
  dailyNeeds?: number; // centavos
  available?: number; // centavos
  guiltFreePct?: number; // whole number 0-100
  guiltFree?: number; // centavos
  recommendedHulog?: number; // centavos
  savedAt?: string; // ISO timestamp
};

export type AppData = {
  version: 1;
  dailyMoney: number; // centavos
  commuteSpent: number; // centavos, default 0
  foodSpent: number; // centavos, default 0
  dailyNeeds: number; // centavos, default 0
  guiltFreePct: number; // whole number 0-100, default 30
  goals: Goal[];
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
  dailyMoney: number;
  commuteSpent: number;
  foodSpent: number;
  dailyNeeds: number;
  afterCommute: number;
  afterFood: number;
  totalExpenses: number; // commuteSpent + foodSpent
  totalOut: number; // commuteSpent + foodSpent + dailyNeeds
  available: number;
  guiltFree: number;
  dailySavings: number; // Recommended Hulog
  commuteSharePct: number;
  foodSharePct: number;
  needsSharePct: number;
  guiltFreeSharePct: number;
  hulogSharePct: number;
  logTotal: number;
  goalLogTotal: number;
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

export type GuiltFreePreview = {
  pct: number;
  amount: number; // centavos relative to dailyMoney entered
  shouldWarn: boolean;
};

export function getGuiltFreePreview(
  dailyMoneyCentavos: number,
  pct: number,
): GuiltFreePreview {
  const safeDaily = Math.max(0, Math.round(dailyMoneyCentavos));
  const clampedPct = Math.min(100, Math.max(0, Math.round(pct)));
  const amount = Math.floor((safeDaily * clampedPct) / 100);
  const shouldWarn = safeDaily > 0 && clampedPct > GUILT_FREE_WARNING_THRESHOLD;
  return { pct: clampedPct, amount, shouldWarn };
}

export function sortLogEntries(entries: LogEntry[]): LogEntry[] {
  return [...entries].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return (b.savedAt ?? '').localeCompare(a.savedAt ?? '');
  });
}

export function getGoalLogEntries(log: LogEntry[], goalId: string): LogEntry[] {
  return sortLogEntries(
    log.filter((entry) => entry.type === 'goal' && entry.goalId === goalId),
  );
}

export function getGoalLogTotal(log: LogEntry[], goalId: string): number {
  return log.reduce(
    (sum, entry) =>
      entry.type === 'goal' && entry.goalId === goalId ? sum + entry.amount : sum,
    0,
  );
}

export function getLogTotals(log: LogEntry[]): {
  allTotal: number;
  personalTotal: number;
  goalTotal: number;
} {
  let personalTotal = 0;
  let goalTotal = 0;
  for (const entry of log) {
    if (entry.type === 'goal') {
      goalTotal += entry.amount;
    } else {
      personalTotal += entry.amount;
    }
  }
  return {
    allTotal: personalTotal + goalTotal,
    personalTotal,
    goalTotal,
  };
}

export function getGoalLabel(
  entry: LogEntry,
  goals: Goal[],
): { title: string; isDeleted: boolean } {
  if (entry.type !== 'goal') {
    return { title: 'Personal', isDeleted: false };
  }
  const match = entry.goalId
    ? goals.find((goal) => goal.id === entry.goalId)
    : undefined;
  if (match) {
    return {
      title: match.name.trim() || 'Untitled Goal',
      isDeleted: false,
    };
  }
  return {
    title: (entry.goalTitle ?? '').trim() || 'Untitled Goal',
    isDeleted: true,
  };
}

export function getPrimaryGoal(goals: Goal[]): Goal | null {
  if (goals.length === 0) return null;
  return (
    goals.find((goal) => goal.status === GOAL_STATUS.ACTIVE && goal.target > 0) ??
    goals.find((goal) => goal.status === GOAL_STATUS.ACTIVE) ??
    goals[0]
  );
}

function sharePct(part: number, whole: number): number {
  if (whole <= 0 || part <= 0) return 0;
  return Math.min(100, Math.round((part / whole) * 100));
}

/**
 * Pure calculation engine for the Daily Money > Commute Spent > Food Spent > Daily Needs
 * series, recommended hulog, goal progress, and recommendation status.
 */
export function calculateAppState(
  data: AppData,
  todayIso: string,
  goalOverride?: Goal | null,
): CalcResult {
  const afterCommute = data.dailyMoney - data.commuteSpent;
  const afterFood = afterCommute - data.foodSpent;
  const totalExpenses = data.commuteSpent + data.foodSpent;
  const totalOut = totalExpenses + data.dailyNeeds;
  const available = afterFood - data.dailyNeeds;
  const guiltFree =
    available > 0 ? Math.floor((available * data.guiltFreePct) / 100) : 0;
  const dailySavings = available - guiltFree;

  const commuteSharePct = sharePct(data.commuteSpent, data.dailyMoney);
  const foodSharePct = sharePct(data.foodSpent, data.dailyMoney);
  const needsSharePct = sharePct(data.dailyNeeds, data.dailyMoney);
  const guiltFreeSharePct = sharePct(guiltFree, data.dailyMoney);
  const hulogSharePct = sharePct(dailySavings, data.dailyMoney);

  const logTotal = data.log.reduce((sum, entry) => sum + entry.amount, 0);
  const goal =
    goalOverride !== undefined ? goalOverride : getPrimaryGoal(data.goals);
  const hasPesoTarget = goal !== null && goal.target > 0;
  const goalLogTotal = goal ? getGoalLogTotal(data.log, goal.id) : 0;

  const saved = goal ? goal.startingSaved + goalLogTotal : logTotal;
  const remaining = hasPesoTarget ? Math.max(0, goal.target - saved) : 0;
  const progressPct =
    goal && hasPesoTarget
      ? remaining === 0 || goal.status === GOAL_STATUS.COMPLETED
        ? 100
        : Math.min(99, Math.floor((saved / goal.target) * 100))
      : goal?.status === GOAL_STATUS.COMPLETED
        ? 100
        : 0;

  const daysNeeded =
    hasPesoTarget && remaining > 0 && dailySavings > 0
      ? Math.ceil(remaining / dailySavings)
      : hasPesoTarget && remaining === 0
        ? 0
        : null;

  const estimatedDate =
    daysNeeded !== null ? addDaysLocalISO(todayIso, daysNeeded) : null;

  const daysLeft =
    goal && goal.targetDate !== null
      ? diffCalendarDays(todayIso, goal.targetDate)
      : null;

  const required =
    hasPesoTarget && daysLeft !== null && daysLeft > 0
      ? Math.ceil(remaining / daysLeft)
      : null;

  const maxGuiltFreePct =
    available > 0 && required !== null
      ? Math.floor(((available - required) * 100) / available)
      : null;

  const earliestDate =
    hasPesoTarget && remaining > 0 && available > 0
      ? addDaysLocalISO(todayIso, Math.ceil(remaining / available))
      : null;

  const status = determineStatus({
    dailyMoney: data.dailyMoney,
    totalOut,
    available,
    dailySavings,
    goal,
    hasPesoTarget,
    remaining,
    daysLeft,
    required,
  });

  return {
    dailyMoney: data.dailyMoney,
    commuteSpent: data.commuteSpent,
    foodSpent: data.foodSpent,
    dailyNeeds: data.dailyNeeds,
    afterCommute,
    afterFood,
    totalExpenses,
    totalOut,
    available,
    guiltFree,
    dailySavings,
    commuteSharePct,
    foodSharePct,
    needsSharePct,
    guiltFreeSharePct,
    hulogSharePct,
    logTotal,
    goalLogTotal,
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
  totalOut: number;
  available: number;
  dailySavings: number;
  goal: Goal | null;
  hasPesoTarget: boolean;
  remaining: number;
  daysLeft: number | null;
  required: number | null;
}): AppStatus {
  const {
    dailyMoney,
    totalOut,
    available,
    dailySavings,
    goal,
    hasPesoTarget,
    remaining,
    daysLeft,
    required,
  } = params;

  if (totalOut > dailyMoney) {
    return 'needs_exceed';
  }
  if (goal === null) {
    return 'no_goal';
  }
  if (goal.status === GOAL_STATUS.COMPLETED || (hasPesoTarget && remaining === 0)) {
    return 'completed';
  }
  if (goal.targetDate !== null && daysLeft !== null && daysLeft <= 0) {
    return 'date_passed';
  }
  if (!hasPesoTarget) {
    return dailySavings === 0 ? 'no_savings' : 'on_track';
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
