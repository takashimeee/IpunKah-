import {
  GOAL_STATUS,
  normalizeGoalStatus,
  type AppData,
  type CategoryAmounts,
  type Goal,
  type GoalStatus,
  type GuiltFreeMode,
  type LogEntry,
} from './calc.ts';
import { isCategoryId, type CategoryId } from './categories.ts';
import type { ChallengeBox, IponChallenge } from './challenge.ts';
import { isValidLocalDateISO, today } from './money.ts';
import { sanitizeThemeSettings } from './theme.ts';

export const STORAGE_KEY = 'ipunka_peso_savings_v1';
export const STORAGE_BACKUP_KEY = 'ipunka_peso_savings_v1_backup';
export const GOAL_TOASTS_SEEN_KEY = 'ipunka_goal_toasts_seen_v1';
const IDB_NAME = 'ipunka_local_db';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'latest';
const IDB_VERSION = 1;

export function createGoalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `goal-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createLogEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultGoal(todayIso: string = today()): Goal {
  return {
    id: createGoalId(),
    name: '',
    target: 0,
    startingSaved: 0,
    startDate: todayIso,
    targetDate: null,
    note: '',
    status: GOAL_STATUS.ACTIVE,
  };
}

export function createDefaultAppData(): AppData {
  return {
    version: 1,
    dailyMoney: 0,
    commuteSpent: 0,
    foodSpent: 0,
    dailyNeeds: 0,
    guiltFreePct: 30,
    goals: [],
    log: [],
  };
}

export const DEFAULT_APP_DATA: AppData = createDefaultAppData();

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function sanitizeGoal(
  value: unknown,
  fallbackDate: string,
): { goal: Goal; migrated: boolean } | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const g = value as Record<string, unknown>;
  if (typeof g.name !== 'string') return null;
  const id =
    typeof g.id === 'string' && g.id.trim().length > 0 ? g.id.trim() : createGoalId();
  const target = isNonNegativeInt(g.target) ? g.target : 0;
  const startingSaved = isNonNegativeInt(g.startingSaved) ? g.startingSaved : 0;
  const startDate =
    typeof g.startDate === 'string' && isValidLocalDateISO(g.startDate)
      ? g.startDate
      : fallbackDate;
  const targetDate =
    typeof g.targetDate === 'string' && isValidLocalDateISO(g.targetDate)
      ? g.targetDate
      : null;
  const note = typeof g.note === 'string' ? g.note : '';
  const normalizedStatus = normalizeGoalStatus(g.status);
  const migrated = g.status === 'on_hold' || normalizedStatus === null;
  const status: GoalStatus =
    normalizedStatus ??
    (target > 0 && startingSaved >= target
      ? GOAL_STATUS.COMPLETED
      : GOAL_STATUS.ACTIVE);

  const heldDates = Array.isArray(g.heldDates)
    ? Array.from(
        new Set(
          g.heldDates.filter(
            (d): d is string => typeof d === 'string' && isValidLocalDateISO(d),
          ),
        ),
      ).sort()
    : undefined;

  const goal: Goal = {
    id,
    name: g.name,
    target,
    startingSaved,
    startDate,
    targetDate,
    note,
    status,
  };
  if (heldDates && heldDates.length > 0) {
    goal.heldDates = heldDates;
  }

  return {
    goal,
    migrated,
  };
}

function sanitizeGoalsSalvage(
  obj: Record<string, unknown>,
  fallbackDate: string,
): { goals: Goal[]; migrated: boolean } {
  if (Array.isArray(obj.goals)) {
    const seen = new Set<string>();
    const out: Goal[] = [];
    let migrated = false;
    for (const rawGoal of obj.goals) {
      const cleaned = sanitizeGoal(rawGoal, fallbackDate);
      if (!cleaned) continue;
      if (cleaned.migrated) migrated = true;
      const uniqueId = seen.has(cleaned.goal.id)
        ? createGoalId()
        : cleaned.goal.id;
      seen.add(uniqueId);
      out.push({ ...cleaned.goal, id: uniqueId });
    }
    return { goals: out, migrated };
  }

  // Backward-compatible migration from legacy single `goal` field
  if (obj.goal !== null && obj.goal !== undefined) {
    const legacy = sanitizeGoal(obj.goal, fallbackDate);
    // Preserve legacy validity rule: old single goal required target > 0
    if (legacy && legacy.goal.target > 0) {
      return { goals: [legacy.goal], migrated: true };
    }
  }

  return { goals: [], migrated: false };
}

function sanitizeCategoryAmounts(value: unknown): CategoryAmounts | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return undefined;
  }
  const out: CategoryAmounts = {};
  for (const [key, rawAmt] of Object.entries(value as Record<string, unknown>)) {
    if ((isCategoryId(key) || key === 'other') && isNonNegativeInt(rawAmt)) {
      out[key] = rawAmt;
    }
  }
  return out;
}

function sanitizeSelectedCategories(value: unknown): CategoryId[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const seen = new Set<CategoryId>();
  const out: CategoryId[] = [];
  for (const item of value) {
    if (isCategoryId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeGuiltFreeMode(value: unknown): GuiltFreeMode | undefined {
  if (value === 'pct' || value === 'peso') return value;
  return undefined;
}

function sanitizeChallenge(value: unknown): IponChallenge | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  const c = value as Record<string, unknown>;
  if (typeof c.id !== 'string' || c.id.trim().length === 0) return null;
  if (!isNonNegativeInt(c.target) || c.target <= 0) return null;
  if (!isNonNegativeInt(c.maxBoxPesos) || c.maxBoxPesos <= 0) return null;
  if (typeof c.createdAt !== 'string' || !isValidLocalDateISO(c.createdAt)) {
    return null;
  }
  if (!Array.isArray(c.boxes) || c.boxes.length === 0) return null;
  const boxes: ChallengeBox[] = [];
  for (let i = 0; i < c.boxes.length; i++) {
    const raw = c.boxes[i];
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const b = raw as Record<string, unknown>;
    if (!isNonNegativeInt(b.amount) || b.amount <= 0) return null;
    const crossedAt =
      typeof b.crossedAt === 'string' && isValidLocalDateISO(b.crossedAt)
        ? b.crossedAt
        : null;
    const logEntryId =
      typeof b.logEntryId === 'string' && b.logEntryId.trim().length > 0
        ? b.logEntryId.trim()
        : null;
    boxes.push({
      id: isNonNegativeInt(b.id) ? b.id : i,
      amount: b.amount,
      crossedAt,
      logEntryId,
    });
  }
  const completedAt =
    typeof c.completedAt === 'string' && isValidLocalDateISO(c.completedAt)
      ? c.completedAt
      : null;
  return {
    id: c.id.trim(),
    target: c.target,
    maxBoxPesos: c.maxBoxPesos,
    createdAt: c.createdAt,
    completedAt,
    boxes,
  };
}

function sortLogDescending(entries: LogEntry[]): LogEntry[] {
  return [...entries].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return (b.savedAt ?? '').localeCompare(a.savedAt ?? '');
  });
}

function sanitizeLogSalvage(
  value: unknown,
): { log: LogEntry[]; migrated: boolean } {
  if (!Array.isArray(value)) return { log: [], migrated: false };
  const byId = new Map<string, LogEntry>();
  const dateCounts = new Map<string, number>();
  let migrated = false;

  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) continue;
    const entry = item as Record<string, unknown>;
    if (typeof entry.date !== 'string' || !isValidLocalDateISO(entry.date)) {
      continue;
    }
    if (!isNonNegativeInt(entry.amount)) {
      continue;
    }

    const rawType = entry.type;
    let type: 'personal' | 'goal' | 'challenge' = 'personal';
    let goalId: string | null = null;
    let goalTitle: string | null | undefined = undefined;

    if (rawType === undefined || rawType === null) {
      // Phase A migration: existing entries with no `type` become Personal Ipon
      type = 'personal';
      goalId = null;
      migrated = true;
    } else if (rawType === 'personal') {
      type = 'personal';
      goalId = null;
      if (entry.goalId !== null && entry.goalId !== undefined) {
        migrated = true;
      }
    } else if (rawType === 'challenge') {
      type = 'challenge';
      goalId = null;
    } else if (rawType === 'goal') {
      if (typeof entry.goalId === 'string' && entry.goalId.trim().length > 0) {
        type = 'goal';
        goalId = entry.goalId.trim();
        if (typeof entry.goalTitle === 'string' && entry.goalTitle.trim().length > 0) {
          goalTitle = entry.goalTitle.trim();
        } else if (entry.goalTitle === null) {
          goalTitle = null;
        }
      } else {
        // Malformed goal entry without goalId — salvage safely as personal
        type = 'personal';
        goalId = null;
        migrated = true;
      }
    } else {
      type = 'personal';
      goalId = null;
      migrated = true;
    }

    const countForDate = dateCounts.get(entry.date) ?? 0;
    dateCounts.set(entry.date, countForDate + 1);
    const hasValidId = typeof entry.id === 'string' && entry.id.trim().length > 0;
    const id = hasValidId
      ? (entry.id as string).trim()
      : countForDate === 0
        ? `legacy-${entry.date}`
        : `legacy-${entry.date}-${countForDate}`;
    if (!hasValidId) {
      migrated = true;
    }

    const clean: LogEntry = {
      id,
      date: entry.date,
      amount: entry.amount,
      type,
      goalId,
    };

    if (goalTitle !== undefined) clean.goalTitle = goalTitle;
    if (isNonNegativeInt(entry.challengeBoxId)) {
      clean.challengeBoxId = entry.challengeBoxId;
    }
    if (entry.isBawi === true) clean.isBawi = true;
    if (isNonNegativeInt(entry.dailyMoney)) clean.dailyMoney = entry.dailyMoney;
    if (isNonNegativeInt(entry.commuteSpent)) clean.commuteSpent = entry.commuteSpent;
    if (isNonNegativeInt(entry.foodSpent)) clean.foodSpent = entry.foodSpent;
    if (isNonNegativeInt(entry.dailyNeeds)) clean.dailyNeeds = entry.dailyNeeds;
    const entryCatAmounts = sanitizeCategoryAmounts(entry.categoryAmounts);
    if (entryCatAmounts) clean.categoryAmounts = entryCatAmounts;
    if (isInt(entry.available)) clean.available = entry.available;
    const entryGfMode = sanitizeGuiltFreeMode(entry.guiltFreeMode);
    if (entryGfMode) clean.guiltFreeMode = entryGfMode;
    if (
      typeof entry.guiltFreePct === 'number' &&
      Number.isInteger(entry.guiltFreePct) &&
      entry.guiltFreePct >= 0 &&
      entry.guiltFreePct <= 100
    ) {
      clean.guiltFreePct = entry.guiltFreePct;
    }
    if (isNonNegativeInt(entry.guiltFree)) clean.guiltFree = entry.guiltFree;
    if (isNonNegativeInt(entry.recommendedHulog)) {
      clean.recommendedHulog = entry.recommendedHulog;
    }
    if (typeof entry.savedAt === 'string' && entry.savedAt.length > 0) {
      clean.savedAt = entry.savedAt;
    }

    byId.set(id, clean);
  }
  return { log: sortLogDescending(Array.from(byId.values())), migrated };
}

/**
 * Salvages valid fields rather than wiping the entire record if a single field,
 * goal, or log entry is malformed. Migrates legacy single `goal` -> `goals[]`,
 * legacy goal status `on_hold` -> `onHold`, and log entries without `type` -> `personal`.
 */
export function sanitizeAppDataWithMeta(
  raw: unknown,
  fallbackDate: string = today(),
): { data: AppData; migrated: boolean } {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { data: createDefaultAppData(), migrated: false };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) {
    return { data: createDefaultAppData(), migrated: false };
  }

  const dailyMoney = isNonNegativeInt(obj.dailyMoney) ? obj.dailyMoney : 0;
  const commuteSpent = isNonNegativeInt(obj.commuteSpent) ? obj.commuteSpent : 0;
  const foodSpent = isNonNegativeInt(obj.foodSpent) ? obj.foodSpent : 0;
  const dailyNeeds = isNonNegativeInt(obj.dailyNeeds) ? obj.dailyNeeds : 0;
  const guiltFreePct =
    typeof obj.guiltFreePct === 'number' &&
    Number.isFinite(obj.guiltFreePct) &&
    obj.guiltFreePct >= 0 &&
    obj.guiltFreePct <= 100
      ? Math.round(obj.guiltFreePct)
      : 30;

  const goalsResult = sanitizeGoalsSalvage(obj, fallbackDate);
  const logResult = sanitizeLogSalvage(obj.log);
  const theme = sanitizeThemeSettings(obj.theme) ?? undefined;
  const challenge = sanitizeChallenge(obj.challenge);
  const selectedCategories = sanitizeSelectedCategories(obj.selectedCategories);
  const categoryAmounts = sanitizeCategoryAmounts(obj.categoryAmounts);
  const guiltFreeMode = sanitizeGuiltFreeMode(obj.guiltFreeMode);
  const guiltFreeAmount = isNonNegativeInt(obj.guiltFreeAmount)
    ? obj.guiltFreeAmount
    : undefined;

  const data: AppData = {
    version: 1,
    dailyMoney,
    commuteSpent,
    foodSpent,
    dailyNeeds,
    guiltFreePct,
    goals: goalsResult.goals,
    log: logResult.log,
  };
  if (selectedCategories !== undefined) {
    data.selectedCategories = selectedCategories;
  }
  if (categoryAmounts !== undefined) {
    data.categoryAmounts = categoryAmounts;
  }
  if (guiltFreeMode !== undefined) {
    data.guiltFreeMode = guiltFreeMode;
  }
  if (guiltFreeAmount !== undefined) {
    data.guiltFreeAmount = guiltFreeAmount;
  }
  if (theme) {
    data.theme = theme;
  }
  if (challenge !== undefined) {
    data.challenge = challenge;
  }

  return {
    data,
    migrated: goalsResult.migrated || logResult.migrated,
  };
}

export function sanitizeAppData(
  raw: unknown,
  fallbackDate: string = today(),
): AppData {
  return sanitizeAppDataWithMeta(raw, fallbackDate).data;
}

export function isStrictAppData(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return false;
  if (!isNonNegativeInt(obj.dailyMoney)) return false;
  if (!Array.isArray(obj.log)) return false;
  return true;
}

function tryParseJson(
  text: string | null,
): { ok: true; value: unknown } | { ok: false } {
  if (!text) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

export function hasUserData(data: AppData): boolean {
  return (
    data.dailyMoney > 0 ||
    data.commuteSpent > 0 ||
    data.foodSpent > 0 ||
    data.dailyNeeds > 0 ||
    data.guiltFreePct !== 30 ||
    data.goals.length > 0 ||
    data.log.length > 0
  );
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export type LoadResult = {
  data: AppData;
  source: 'primary' | 'backup' | 'default';
  recoveredFromBackup: boolean;
  migrated: boolean;
};

export function loadAppDataWithMeta(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
  fallbackDate: string = today(),
): LoadResult {
  if (!storage) {
    return {
      data: createDefaultAppData(),
      source: 'default',
      recoveredFromBackup: false,
      migrated: false,
    };
  }

  let primaryText: string | null = null;
  let backupText: string | null = null;
  try {
    primaryText = storage.getItem(STORAGE_KEY);
  } catch {
    primaryText = null;
  }
  try {
    backupText = storage.getItem(STORAGE_BACKUP_KEY);
  } catch {
    backupText = null;
  }

  const parsedPrimary = tryParseJson(primaryText);
  if (parsedPrimary.ok && isStrictAppData(parsedPrimary.value)) {
    const res = sanitizeAppDataWithMeta(parsedPrimary.value, fallbackDate);
    return {
      data: res.data,
      source: 'primary',
      recoveredFromBackup: false,
      migrated: res.migrated,
    };
  }

  const parsedBackup = tryParseJson(backupText);
  if (parsedBackup.ok && isStrictAppData(parsedBackup.value)) {
    const res = sanitizeAppDataWithMeta(parsedBackup.value, fallbackDate);
    return {
      data: res.data,
      source: 'backup',
      recoveredFromBackup: true,
      migrated: res.migrated,
    };
  }

  if (parsedPrimary.ok) {
    const res = sanitizeAppDataWithMeta(parsedPrimary.value, fallbackDate);
    return {
      data: res.data,
      source: 'primary',
      recoveredFromBackup: false,
      migrated: res.migrated,
    };
  }

  return {
    data: createDefaultAppData(),
    source: 'default',
    recoveredFromBackup: false,
    migrated: false,
  };
}

export function loadAppData(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
  fallbackDate: string = today(),
): AppData {
  return loadAppDataWithMeta(storage, fallbackDate).data;
}

export function saveAppData(
  data: AppData,
  storage: Pick<Storage, 'setItem'> | null = getDefaultStorage(),
): boolean {
  if (!storage) return false;
  let serialized: string;
  try {
    serialized = JSON.stringify(data);
  } catch {
    return false;
  }

  let primaryOk = false;
  try {
    storage.setItem(STORAGE_KEY, serialized);
    primaryOk = true;
  } catch {
    primaryOk = false;
  }

  if (primaryOk) {
    try {
      storage.setItem(STORAGE_BACKUP_KEY, serialized);
    } catch {
      // Primary succeeded; ignore quota failure on redundant backup key
    }
  }

  return primaryOk;
}

function openMirrorDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveMirrorSnapshot(data: AppData): Promise<boolean> {
  const db = await openMirrorDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(
        { savedAt: new Date().toISOString(), data },
        IDB_KEY,
      );
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadMirrorSnapshot(
  fallbackDate: string = today(),
): Promise<AppData | null> {
  const db = await openMirrorDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        const record = req.result as { data?: unknown } | undefined;
        if (record && isStrictAppData(record.data)) {
          resolve(sanitizeAppData(record.data, fallbackDate));
          return;
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      const already =
        typeof navigator.storage.persisted === 'function'
          ? await navigator.storage.persisted()
          : false;
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Unsupported or blocked
  }
  return false;
}

export function getBackupFilename(todayIso: string = today()): string {
  return `ipunka-backup-${todayIso}.docx`;
}

export function upsertGoal(goals: Goal[], nextGoal: Goal): Goal[] {
  const index = goals.findIndex((goal) => goal.id === nextGoal.id);
  if (index === -1) {
    return [nextGoal, ...goals];
  }
  return goals.map((goal) => (goal.id === nextGoal.id ? nextGoal : goal));
}

export function deleteGoalById(goals: Goal[], id: string): Goal[] {
  return goals.filter((goal) => goal.id !== id);
}

export function setGoalStatus(
  goals: Goal[],
  id: string,
  status: GoalStatus,
): Goal[] {
  return goals.map((goal) => (goal.id === id ? { ...goal, status } : goal));
}

export function upsertLogEntry(log: LogEntry[], entry: LogEntry): LogEntry[] {
  const normalized: LogEntry = {
    ...entry,
    id: entry.id && entry.id.trim().length > 0 ? entry.id.trim() : createLogEntryId(),
    type:
      entry.type === 'challenge'
        ? 'challenge'
        : entry.type === 'goal' && entry.goalId
          ? 'goal'
          : 'personal',
    goalId: entry.type === 'goal' && entry.goalId ? entry.goalId : null,
    goalTitle:
      entry.type === 'goal' && entry.goalId
        ? entry.goalTitle ?? null
        : null,
  };
  const filtered = log.filter((item) => item.id !== normalized.id);
  return sortLogDescending([...filtered, normalized]);
}

export function deleteLogEntry(log: LogEntry[], idOrDate: string): LogEntry[] {
  const hasIdMatch = log.some((item) => item.id === idOrDate);
  if (hasIdMatch) {
    return log.filter((item) => item.id !== idOrDate);
  }
  return log.filter((item) => item.date !== idOrDate);
}

export function getSeenGoalToasts(
  storage: Pick<Storage, 'getItem'> | null = getDefaultStorage(),
): Record<string, string> {
  if (!storage) return {};
  try {
    const parsed = tryParseJson(storage.getItem(GOAL_TOASTS_SEEN_KEY));
    if (!parsed.ok || typeof parsed.value !== 'object' || parsed.value === null) {
      return {};
    }
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.value as Record<string, unknown>)) {
      if (typeof v === 'string' && isValidLocalDateISO(v)) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function markGoalToastsSeen(
  goalIds: string[],
  dateIso: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getDefaultStorage(),
): void {
  if (!storage || goalIds.length === 0) return;
  const current = getSeenGoalToasts(storage);
  for (const id of goalIds) {
    current[id] = dateIso;
  }
  try {
    storage.setItem(GOAL_TOASTS_SEEN_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage write failures for non-critical toast dedupe
  }
}
