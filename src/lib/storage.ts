import type { AppData, Goal, LogEntry } from './calc.ts';
import { isValidLocalDateISO } from './money.ts';

export const STORAGE_KEY = 'ipunka_peso_savings_v1';

export const DEFAULT_GOAL: Goal = {
  name: 'Savings Goal',
  target: 500_000,
  startingSaved: 0,
  targetDate: null,
};

export const DEFAULT_APP_DATA: AppData = {
  version: 1,
  dailyMoney: 0,
  commuteSpent: 0,
  foodSpent: 0,
  dailyNeeds: 0,
  guiltFreePct: 30,
  goal: null,
  log: [],
};

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isValidGoal(value: unknown): value is Goal {
  if (typeof value !== 'object' || value === null) return false;
  const g = value as Record<string, unknown>;
  if (typeof g.name !== 'string') return false;
  if (!isNonNegativeInt(g.target) || g.target <= 0) return false;
  if (!isNonNegativeInt(g.startingSaved)) return false;
  if (g.targetDate !== null) {
    if (typeof g.targetDate !== 'string' || !isValidLocalDateISO(g.targetDate)) {
      return false;
    }
  }
  return true;
}

function sanitizeLog(value: unknown): LogEntry[] | null {
  if (!Array.isArray(value)) return null;
  const byDate = new Map<string, number>();
  for (const item of value) {
    if (typeof item !== 'object' || item === null) return null;
    const entry = item as Record<string, unknown>;
    if (typeof entry.date !== 'string' || !isValidLocalDateISO(entry.date)) {
      return null;
    }
    if (!isNonNegativeInt(entry.amount)) {
      return null;
    }
    byDate.set(entry.date, entry.amount);
  }
  return sortLogDescending(
    Array.from(byDate.entries(), ([date, amount]) => ({ date, amount })),
  );
}

function sortLogDescending(entries: LogEntry[]): LogEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

export function sanitizeAppData(raw: unknown): AppData {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
  if (!isNonNegativeInt(obj.dailyMoney) || !isNonNegativeInt(obj.dailyNeeds)) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
  const commuteSpent = obj.commuteSpent === undefined ? 0 : obj.commuteSpent;
  const foodSpent = obj.foodSpent === undefined ? 0 : obj.foodSpent;
  if (!isNonNegativeInt(commuteSpent) || !isNonNegativeInt(foodSpent)) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
  if (
    typeof obj.guiltFreePct !== 'number' ||
    !Number.isInteger(obj.guiltFreePct) ||
    obj.guiltFreePct < 0 ||
    obj.guiltFreePct > 100
  ) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }

  let goal: Goal | null = null;
  if (obj.goal !== null) {
    if (!isValidGoal(obj.goal)) {
      return { ...DEFAULT_APP_DATA, log: [] };
    }
    goal = {
      name: obj.goal.name,
      target: obj.goal.target,
      startingSaved: obj.goal.startingSaved,
      targetDate: obj.goal.targetDate,
    };
  }

  const log = sanitizeLog(obj.log);
  if (log === null) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }

  return {
    version: 1,
    dailyMoney: obj.dailyMoney,
    commuteSpent,
    foodSpent,
    dailyNeeds: obj.dailyNeeds,
    guiltFreePct: obj.guiltFreePct,
    goal,
    log,
  };
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadAppData(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
): AppData {
  if (!storage) {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      return { ...DEFAULT_APP_DATA, log: [] };
    }
    const parsed: unknown = JSON.parse(rawText);
    return sanitizeAppData(parsed);
  } catch {
    return { ...DEFAULT_APP_DATA, log: [] };
  }
}

export function saveAppData(
  data: AppData,
  storage: Pick<Storage, 'setItem'> | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function upsertLogEntry(log: LogEntry[], entry: LogEntry): LogEntry[] {
  const filtered = log.filter((item) => item.date !== entry.date);
  return sortLogDescending([...filtered, entry]);
}

export function deleteLogEntry(log: LogEntry[], date: string): LogEntry[] {
  return log.filter((item) => item.date !== date);
}
