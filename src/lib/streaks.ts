import type { Goal, LogEntry } from './calc.ts';
import { addDaysLocalISO, diffCalendarDays } from './money.ts';

export const BAWI_START = 5; // ₱5
export const BAWI_STEP = 1; // +₱1 per extra missed day
export const SHIELD_EVERY = 7; // earn 1 shield every 7 streak days
export const SHIELD_MAX = 2; // hold up to 2 shields per track

export const BAWI_START_CENTAVOS = BAWI_START * 100;
export const BAWI_STEP_CENTAVOS = BAWI_STEP * 100;

export type TrackKind = 'daily' | 'goal' | 'challenge';
export type JarMood = 'glowing' | 'waiting' | 'cracked';
export type StampKind = 'saved' | 'shield' | 'missed' | 'held' | 'upcoming';

export type StreakLevel = {
  day: number;
  title: string;
};

export const STREAK_LEVELS: readonly StreakLevel[] = [
  { day: 1, title: 'Barya' },
  { day: 3, title: 'Tipid Starter' },
  { day: 7, title: 'Alkansya Keeper' },
  { day: 14, title: 'Ipon Tropa' },
  { day: 30, title: 'Baul Boss' },
  { day: 100, title: 'Ipon Legend' },
  { day: 365, title: 'Alamat ng Ipon' },
] as const;

export type DayStamp = {
  date: string;
  label: string;
  status: StampKind;
};

export type StreakState = {
  track: TrackKind;
  hasStarted: boolean;
  streak: number;
  bestStreak: number;
  savedDuringStreak: number; // centavos
  savedToday: boolean;
  missedDays: number;
  shields: number; // 0..SHIELD_MAX
  pendingBawi: number; // centavos
  isFrozen: boolean;
  isEnded: boolean;
  comebackBadge: boolean;
  mood: JarMood;
  level: StreakLevel | null;
  nextLevel: StreakLevel | null;
  jarFillCount: number; // 0..7
  jarTier: number; // upgrades every 7 streak days
  last7Days: DayStamp[];
  copy: string;
  bawiShortNote: string | null;
  challengeBawiPaidToday: boolean;
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function getShortDayLabel(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  return WEEKDAY_SHORT[new Date(y, m - 1, d).getDay()];
}

export function getLevelForStreak(streak: number): {
  level: StreakLevel | null;
  nextLevel: StreakLevel | null;
} {
  let current: StreakLevel | null = null;
  let next: StreakLevel | null = null;
  for (const lvl of STREAK_LEVELS) {
    if (streak >= lvl.day) {
      current = lvl;
    } else if (!next) {
      next = lvl;
    }
  }
  return { level: current, nextLevel: next };
}

function getBawiForMissedCount(missed: number): number {
  if (missed <= 0) return 0;
  return BAWI_START_CENTAVOS + (missed - 1) * BAWI_STEP_CENTAVOS;
}

type DayAgg = {
  totalSaved: number;
  maxRec: number;
  hasGridBox: boolean;
  hasBawiBox: boolean;
};

export function computeTrackStreak(params: {
  track: TrackKind;
  entries: readonly LogEntry[];
  todayIso: string;
  heldDates?: readonly string[];
  todayRecommendation?: number; // hulog (Daily) or needPerDay (Goal)
  todayLeftover?: number; // Daily only: never suggest more than leftover
}): StreakState {
  const {
    track,
    entries,
    todayIso,
    heldDates = [],
    todayRecommendation = 0,
    todayLeftover,
  } = params;

  const byDay = new Map<string, DayAgg>();
  for (const entry of entries) {
    if (entry.date > todayIso) continue;
    const isBawiBox = track === 'challenge' && entry.isBawi === true;
    const isGridBox = track === 'challenge' && entry.isBawi !== true;
    const prev = byDay.get(entry.date) ?? {
      totalSaved: 0,
      maxRec: 0,
      hasGridBox: false,
      hasBawiBox: false,
    };
    prev.totalSaved += Math.max(0, entry.amount);
    if (entry.recommendedHulog !== undefined && entry.recommendedHulog > prev.maxRec) {
      prev.maxRec = entry.recommendedHulog;
    }
    if (isGridBox) prev.hasGridBox = true;
    if (isBawiBox) prev.hasBawiBox = true;
    byDay.set(entry.date, prev);
  }

  const heldSet = new Set(heldDates.filter((d) => d <= todayIso));
  const savedDates = Array.from(byDay.keys()).sort();

  const emptyLast7: DayStamp[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysLocalISO(todayIso, i - 6);
    return {
      date,
      label: getShortDayLabel(date),
      status: 'upcoming',
    };
  });

  if (savedDates.length === 0) {
    return {
      track,
      hasStarted: false,
      streak: 0,
      bestStreak: 0,
      savedDuringStreak: 0,
      savedToday: false,
      missedDays: 0,
      shields: 0,
      pendingBawi: 0,
      isFrozen: false,
      isEnded: false,
      comebackBadge: false,
      mood: 'waiting',
      level: null,
      nextLevel: STREAK_LEVELS[0],
      jarFillCount: 0,
      jarTier: 0,
      last7Days: emptyLast7,
      copy: 'Start with any small hulog today!',
      bawiShortNote: null,
      challengeBawiPaidToday: false,
    };
  }

  const firstSaveDate = savedDates[0];
  const totalDays = diffCalendarDays(firstSaveDate, todayIso);

  let streak = 0;
  let bestStreak = 0;
  let savedDuringStreak = 0;
  let shields = 0;
  let pendingBawi = 0;
  let consecutiveMissed = 0;
  let isFrozen = false;
  let isEnded = false;
  let hasEndedPreviously = false;
  let heldPending = false;
  let savedToday = false;
  let challengeBawiPaidToday = false;

  const stampMap = new Map<string, StampKind>();

  const grantShieldIfEarned = () => {
    if (streak > 0 && streak % SHIELD_EVERY === 0 && shields < SHIELD_MAX) {
      shields += 1;
    }
  };

  for (let offset = 0; offset <= totalDays; offset++) {
    const date = addDaysLocalISO(firstSaveDate, offset);
    const isToday = date === todayIso;
    const agg = byDay.get(date);
    const isHeld = track === 'goal' && heldSet.has(date);

    // Check if there was ANY save on this day
    const hasQualifyingSave =
      track === 'challenge'
        ? Boolean(agg?.hasGridBox)
        : Boolean(agg && agg.totalSaved >= 0);

    if (hasQualifyingSave && agg) {
      if (isToday) savedToday = true;
      if (isToday && track === 'challenge' && agg.hasBawiBox) {
        challengeBawiPaidToday = true;
      }

      stampMap.set(date, 'saved');
      consecutiveMissed = 0;
      heldPending = false;

      if (isEnded) {
        // Fresh restart after an ended streak
        streak = 1;
        savedDuringStreak = agg.totalSaved;
        pendingBawi = 0;
        isFrozen = false;
        isEnded = false;
        grantShieldIfEarned();
      } else if (pendingBawi > 0) {
        const dayRec = isToday ? todayRecommendation : agg.maxRec;
        const cleared =
          track === 'challenge'
            ? agg.hasGridBox && agg.hasBawiBox
            : agg.totalSaved >= dayRec + pendingBawi;

        savedDuringStreak += agg.totalSaved;
        if (cleared) {
          pendingBawi = 0;
          isFrozen = false;
          streak += 1;
          grantShieldIfEarned();
        } else {
          // Smaller save recorded (day not missed), Bawi remains pending & count frozen
          isFrozen = true;
        }
      } else {
        streak += 1;
        savedDuringStreak += agg.totalSaved;
        isFrozen = false;
        grantShieldIfEarned();
      }

      if (streak > bestStreak) bestStreak = streak;
      continue;
    }

    // Track challenge Bawi box tapped alone (without grid box yet)
    if (track === 'challenge' && agg?.hasBawiBox && isToday) {
      challengeBawiPaidToday = true;
    }

    // Goal "Hold today": +₱5 Bawi, NOT covered by shield. Missing next day ends streak.
    if (isHeld) {
      stampMap.set(date, 'held');
      if (!isEnded) {
        if (heldPending) {
          // Missed/held again right after a hold -> keep strictness: only reset on next miss
        }
        pendingBawi = Math.max(pendingBawi, BAWI_START_CENTAVOS);
        isFrozen = true;
        heldPending = true;
      }
      continue;
    }

    // If today and no save yet, today is NOT counted as missed yet!
    if (isToday) {
      stampMap.set(date, 'upcoming');
      continue;
    }

    // Full past day with no save and no hold -> missed!
    if (isEnded) {
      stampMap.set(date, 'missed');
      continue;
    }

    // Goal missed the day right after a Hold -> streak ends & clears Bawi (no shield!)
    if (track === 'goal' && heldPending) {
      stampMap.set(date, 'missed');
      streak = 0;
      savedDuringStreak = 0;
      pendingBawi = 0;
      isFrozen = false;
      isEnded = true;
      hasEndedPreviously = true;
      heldPending = false;
      consecutiveMissed = 0;
      continue;
    }

    // Auto-use Salbabida shield for 1 missed day (NOT for Hold)
    if (shields > 0) {
      shields -= 1;
      stampMap.set(date, 'shield');
      consecutiveMissed = 0;
      continue;
    }

    // Unshielded missed day
    consecutiveMissed += 1;
    stampMap.set(date, 'missed');

    if (track === 'daily') {
      pendingBawi = getBawiForMissedCount(consecutiveMissed);
      isFrozen = true;
    } else {
      // Goal & Challenge: 1 missed day -> +₱5 Bawi; 2+ missed days -> streak ends, no Bawi
      if (consecutiveMissed === 1) {
        pendingBawi = BAWI_START_CENTAVOS;
        isFrozen = true;
      } else {
        streak = 0;
        savedDuringStreak = 0;
        pendingBawi = 0;
        isFrozen = false;
        isEnded = true;
        hasEndedPreviously = true;
        consecutiveMissed = 0;
      }
    }
  }

  const mood: JarMood =
    pendingBawi > 0 ? 'cracked' : savedToday ? 'glowing' : 'waiting';
  const { level, nextLevel } = getLevelForStreak(streak);
  const comebackBadge = hasEndedPreviously && streak >= 3;
  const jarFillCount = streak === 0 ? 0 : ((streak - 1) % 7) + 1;
  const jarTier = Math.floor(streak / 7);

  // Build 7-day stamp row ending today
  const last7Days: DayStamp[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysLocalISO(todayIso, i - 6);
    const status: StampKind = stampMap.get(date) ?? 'upcoming';
    return {
      date,
      label: getShortDayLabel(date),
      status,
    };
  });

  let bawiShortNote: string | null = null;
  if (
    track === 'daily' &&
    pendingBawi > 0 &&
    todayLeftover !== undefined &&
    todayLeftover < todayRecommendation + pendingBawi
  ) {
    bawiShortNote = 'Bawi pending, save what you can';
  }

  let copy = 'Kaya mo ’to — one small hulog keeps it going!';
  if (pendingBawi > 0) {
    copy =
      track === 'challenge'
        ? 'May konting Bawi box (+₱5) plus 1 grid box today to bounce back!'
        : bawiShortNote ?? 'Okay lang! Dagdagan lang ng Bawi today to clear it.';
  } else if (isEnded) {
    copy = 'Fresh start anytime — one save restarts your streak!';
  } else if (savedToday) {
    copy = comebackBadge
      ? 'Comeback strong! Galing mo today!'
      : 'Ang galing! Safe na ang alkansya mo today.';
  }

  return {
    track,
    hasStarted: true,
    streak,
    bestStreak,
    savedDuringStreak,
    savedToday,
    missedDays: consecutiveMissed,
    shields,
    pendingBawi,
    isFrozen,
    isEnded,
    comebackBadge,
    mood,
    level,
    nextLevel,
    jarFillCount,
    jarTier,
    last7Days,
    copy,
    bawiShortNote,
    challengeBawiPaidToday,
  };
}

export function computeDailyStreak(
  log: readonly LogEntry[],
  todayIso: string,
  todayRecommendation = 0,
  todayLeftover?: number,
): StreakState {
  return computeTrackStreak({
    track: 'daily',
    entries: log,
    todayIso,
    todayRecommendation,
    todayLeftover,
  });
}

export function computeGoalStreak(
  goal: Goal,
  log: readonly LogEntry[],
  todayIso: string,
  todayNeedPerDay = 0,
): StreakState {
  const goalEntries = log.filter(
    (e) => e.type === 'goal' && e.goalId === goal.id,
  );
  return computeTrackStreak({
    track: 'goal',
    entries: goalEntries,
    todayIso,
    heldDates: goal.heldDates ?? [],
    todayRecommendation: todayNeedPerDay,
  });
}

export function computeChallengeStreak(
  log: readonly LogEntry[],
  todayIso: string,
): StreakState {
  const challengeEntries = log.filter((e) => e.type === 'challenge');
  return computeTrackStreak({
    track: 'challenge',
    entries: challengeEntries,
    todayIso,
  });
}
