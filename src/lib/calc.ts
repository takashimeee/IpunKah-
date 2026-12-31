import type { CategoryId } from './categories.ts';
import type { IponChallenge } from './challenge.ts';
import { addDaysLocalISO, diffCalendarDays } from './money.ts';
import type { ThemeSettings } from './theme.ts';

/**
 * [ASSUMPTION] Single named constant for the guilt-free warning threshold (% of leftover).
 */
export const GUILT_FREE_WARNING_THRESHOLD = 30;
export const DEFAULT_USUAL_HULOG = 2_000; // ₱20.00 in centavos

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

export type LogEntryType = 'personal' | 'goal' | 'challenge';

export type Goal = {
  id: string;
  name: string; // Title (editable)
  target: number; // centavos (>= 0; 0 means date/note-only goal without peso target)
  startingSaved: number; // centavos, default 0
  startDate: string; // YYYY-MM-DD
  targetDate: string | null; // YYYY-MM-DD
  note: string; // free text note
  status: GoalStatus;
  heldDates?: string[]; // YYYY-MM-DD dates when user chose "Hold today"
};

export type LogEntry = {
  id?: string; // unique ID allowing multiple entries per day
  date: string; // YYYY-MM-DD
  amount: number; // centavos (total saved)
  type: LogEntryType;
  goalId: string | null; // required when type === 'goal', null when 'personal'/'challenge'
  goalTitle?: string | null; // snapshot saved on goal entries
  challengeBoxId?: number | null; // set on challenge entries
  isBawi?: boolean; // true for bonus Bawi box or Bawi marker
  dailyMoney?: number; // centavos entered
  commuteSpent?: number; // centavos
  foodSpent?: number; // centavos
  dailyNeeds?: number; // centavos (legacy "Other")
  categoryAmounts?: CategoryAmounts; // centavos per picked category id
  available?: number; // centavos
  guiltFreeMode?: GuiltFreeMode;
  guiltFreePct?: number; // whole number 0-100
  guiltFree?: number; // centavos
  recommendedHulog?: number; // centavos
  savedAt?: string; // ISO timestamp
};

export type GuiltFreeMode = 'pct' | 'peso';

export type CategoryAmounts = Record<string, number>;

export type AppData = {
  version: 1;
  dailyMoney: number; // centavos
  commuteSpent: number; // centavos, default 0
  foodSpent: number; // centavos, default 0
  dailyNeeds: number; // centavos, default 0 (legacy "Other")
  selectedCategories?: CategoryId[]; // remembered picks for next day
  categoryAmounts?: CategoryAmounts; // centavos per category id (Phase 1+ engine, Phase 3 UI)
  guiltFreeMode?: GuiltFreeMode; // 'pct' (default) or 'peso'
  guiltFreeAmount?: number; // typed centavos when guiltFreeMode === 'peso'
  guiltFreePct: number; // whole number 0-100, default 30
  theme?: ThemeSettings; // saved custom/preset theme
  challenge?: IponChallenge | null; // one active challenge at a time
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
  categoryAmounts: CategoryAmounts;
  afterCommute: number;
  afterFood: number;
  totalExpenses: number; // commuteSpent + foodSpent
  totalOut: number; // spent = sum of category amounts (or legacy commute + food + dailyNeeds)
  available: number; // leftover = max(0, dailyMoney - spent)
  isOverBudget: boolean;
  guiltFree: number; // treat
  treatClamped: boolean; // true when peso mode input exceeded leftover
  dailySavings: number; // Recommended Hulog = leftover - treat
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
  amount: number; // centavos relative to leftover
  shouldWarn: boolean;
};

export type TreatResult = {
  mode: GuiltFreeMode;
  pct: number;
  amount: number; // centavos
  clamped: boolean;
  shouldWarn: boolean;
};

export function sumCategoryAmounts(amounts: CategoryAmounts | undefined): number {
  if (!amounts) return 0;
  let total = 0;
  for (const val of Object.values(amounts)) {
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      total += Math.round(val);
    }
  }
  return total;
}

export function calculateTreat(
  leftoverCentavos: number,
  options: {
    mode?: GuiltFreeMode;
    pct: number;
    pesoAmount?: number;
  },
): TreatResult {
  const safeLeftover = Math.max(0, Math.round(leftoverCentavos));
  const mode: GuiltFreeMode = options.mode === 'peso' ? 'peso' : 'pct';

  if (mode === 'peso') {
    const typed = Math.max(0, Math.round(options.pesoAmount ?? 0));
    const clamped = typed > safeLeftover;
    const amount = Math.min(typed, safeLeftover);
    const effectivePct =
      safeLeftover > 0 ? Math.round((amount * 100) / safeLeftover) : 0;
    const shouldWarn =
      safeLeftover > 0 && effectivePct > GUILT_FREE_WARNING_THRESHOLD;
    return { mode, pct: effectivePct, amount, clamped, shouldWarn };
  }

  const clampedPct = Math.min(100, Math.max(0, Math.round(options.pct)));
  const amount = Math.floor((safeLeftover * clampedPct) / 100);
  const shouldWarn =
    safeLeftover > 0 && clampedPct > GUILT_FREE_WARNING_THRESHOLD;
  return { mode, pct: clampedPct, amount, clamped: false, shouldWarn };
}

/**
 * Computes guilt-free treat preview from LEFTOVER (max(0, dailyMoney - spent)),
 * matching the breakdown calculation exactly.
 */
export function getGuiltFreePreview(
  leftoverCentavos: number,
  pct: number,
): GuiltFreePreview {
  const res = calculateTreat(leftoverCentavos, { mode: 'pct', pct });
  return { pct: res.pct, amount: res.amount, shouldWarn: res.shouldWarn };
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
  challengeTotal: number;
} {
  let personalTotal = 0;
  let goalTotal = 0;
  let challengeTotal = 0;
  for (const entry of log) {
    if (entry.type === 'goal') {
      goalTotal += entry.amount;
    } else if (entry.type === 'challenge') {
      challengeTotal += entry.amount;
    } else {
      personalTotal += entry.amount;
    }
  }
  return {
    allTotal: personalTotal + goalTotal + challengeTotal,
    personalTotal,
    goalTotal,
    challengeTotal,
  };
}

/**
 * Average of the last 7 days' recommended hulog; falls back to ₱20 (2000 centavos)
 * if there is none or the average is 0.
 */
export function getUsualHulog(log: LogEntry[], todayIso: string): number {
  const perDay = new Map<string, number>();
  for (const entry of log) {
    if (entry.recommendedHulog === undefined || entry.recommendedHulog <= 0) {
      continue;
    }
    const diff = diffCalendarDays(entry.date, todayIso);
    if (diff < 0 || diff > 6) continue;
    // Latest entry for a day wins
    perDay.set(entry.date, entry.recommendedHulog);
  }
  if (perDay.size === 0) return DEFAULT_USUAL_HULOG;
  const vals = Array.from(perDay.values());
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return avg > 0 ? avg : DEFAULT_USUAL_HULOG;
}

export function getGoalLabel(
  entry: LogEntry,
  goals: Goal[],
): { title: string; isDeleted: boolean } {
  if (entry.type === 'challenge') {
    return { title: 'Challenge', isDeleted: false };
  }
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
  const useCategoryMap = data.categoryAmounts !== undefined;
  const categoryAmounts: CategoryAmounts = useCategoryMap
    ? { ...data.categoryAmounts }
    : {
        ...(data.commuteSpent > 0 ? { commute: data.commuteSpent } : {}),
        ...(data.foodSpent > 0 ? { food: data.foodSpent } : {}),
        ...(data.dailyNeeds > 0 ? { other: data.dailyNeeds } : {}),
      };
  const commuteSpent = useCategoryMap
    ? Math.max(0, Math.round(data.categoryAmounts?.commute ?? 0))
    : data.commuteSpent;
  const foodSpent = useCategoryMap
    ? Math.max(0, Math.round(data.categoryAmounts?.food ?? 0))
    : data.foodSpent;
  const dailyNeeds = useCategoryMap
    ? Math.max(0, Math.round(data.categoryAmounts?.other ?? 0))
    : data.dailyNeeds;

  const afterCommute = data.dailyMoney - commuteSpent;
  const afterFood = afterCommute - foodSpent;
  const totalExpenses = commuteSpent + foodSpent;
  const totalOut = useCategoryMap
    ? sumCategoryAmounts(data.categoryAmounts)
    : totalExpenses + dailyNeeds;
  const isOverBudget = totalOut > data.dailyMoney;
  const available = Math.max(0, data.dailyMoney - totalOut);

  const treat = calculateTreat(available, {
    mode: data.guiltFreeMode,
    pct: data.guiltFreePct,
    pesoAmount: data.guiltFreeAmount,
  });
  const guiltFree = treat.amount;
  const dailySavings = available - guiltFree;

  const commuteSharePct = sharePct(commuteSpent, data.dailyMoney);
  const foodSharePct = sharePct(foodSpent, data.dailyMoney);
  const needsSharePct = sharePct(dailyNeeds, data.dailyMoney);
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
    commuteSpent,
    foodSpent,
    dailyNeeds,
    categoryAmounts,
    afterCommute,
    afterFood,
    totalExpenses,
    totalOut,
    available,
    isOverBudget,
    guiltFree,
    treatClamped: treat.clamped,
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
