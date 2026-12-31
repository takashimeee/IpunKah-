import { describe, expect, it } from 'vitest';
import type { Goal, LogEntry } from './calc.ts';
import { addDaysLocalISO } from './money.ts';
import {
  BAWI_START,
  BAWI_STEP,
  SHIELD_EVERY,
  SHIELD_MAX,
  computeChallengeStreak,
  computeDailyStreak,
  computeGoalStreak,
} from './streaks.ts';

function personalEntry(date: string, amount: number, recommendedHulog = amount): LogEntry {
  return {
    id: `p-${date}-${amount}`,
    date,
    amount,
    type: 'personal',
    goalId: null,
    recommendedHulog,
  };
}

function goalEntry(date: string, goalId: string, amount: number, recommendedHulog = amount): LogEntry {
  return {
    id: `g-${date}-${amount}`,
    date,
    amount,
    type: 'goal',
    goalId,
    goalTitle: 'Bike',
    recommendedHulog,
  };
}

function challengeEntry(date: string, amount: number, isBawi = false): LogEntry {
  return {
    id: `c-${date}-${amount}-${isBawi ? 'b' : 'g'}`,
    date,
    amount,
    type: 'challenge',
    goalId: null,
    isBawi,
  };
}

const SAMPLE_GOAL: Goal = {
  id: 'g1',
  name: 'Bike',
  target: 500_000,
  startingSaved: 0,
  startDate: '2026-01-01',
  targetDate: '2026-06-01',
  note: '',
  status: 'active',
};

describe('Alkansya Streak constants & Daily checks', () => {
  it('exports exact spec constants', () => {
    expect(BAWI_START).toBe(5);
    expect(BAWI_STEP).toBe(1);
    expect(SHIELD_EVERY).toBe(7);
    expect(SHIELD_MAX).toBe(2);
  });

  it('Check 1: Save Jan 1–7 -> streak 7, 1 shield, level Alkansya Keeper', () => {
    const log = Array.from({ length: 7 }, (_, i) =>
      personalEntry(addDaysLocalISO('2026-01-01', i), 5_000),
    );
    const s = computeDailyStreak(log, '2026-01-07');
    expect(s.streak).toBe(7);
    expect(s.shields).toBe(1);
    expect(s.pendingBawi).toBe(0);
    expect(s.mood).toBe('glowing');
    expect(s.level?.title).toBe('Alkansya Keeper');
    expect(s.savedDuringStreak).toBe(35_000);
  });

  it('caps shields at SHIELD_MAX (2)', () => {
    const log = Array.from({ length: 21 }, (_, i) =>
      personalEntry(addDaysLocalISO('2026-01-01', i), 5_000),
    );
    const s = computeDailyStreak(log, '2026-01-21');
    expect(s.streak).toBe(21);
    expect(s.shields).toBe(2);
  });

  it('Check 2: No shield, last save Jan 3 -> open Jan 5 Bawi ₱5; open Jan 7 Bawi ₱7 (Goal ended)', () => {
    const log = [personalEntry('2026-01-03', 5_000)];
    const jan5 = computeDailyStreak(log, '2026-01-05');
    expect(jan5.pendingBawi).toBe(500);
    expect(jan5.isFrozen).toBe(true);
    expect(jan5.streak).toBe(1);
    expect(jan5.mood).toBe('cracked');

    const jan7 = computeDailyStreak(log, '2026-01-07');
    expect(jan7.pendingBawi).toBe(700);
    expect(jan7.isFrozen).toBe(true);
    expect(jan7.isEnded).toBe(false);
    expect(jan7.streak).toBe(1);

    const gLog = [goalEntry('2026-01-03', 'g1', 5_000)];
    const goalJan5 = computeGoalStreak(SAMPLE_GOAL, gLog, '2026-01-05');
    expect(goalJan5.pendingBawi).toBe(500);
    const goalJan7 = computeGoalStreak(SAMPLE_GOAL, gLog, '2026-01-07');
    expect(goalJan7.isEnded).toBe(true);
    expect(goalJan7.streak).toBe(0);
    expect(goalJan7.pendingBawi).toBe(0);
    expect(goalJan7.bestStreak).toBe(1);
  });

  it('Check 3: 1 shield + 1 missed day -> shield auto-used, no Bawi, streak safe', () => {
    const log = Array.from({ length: 7 }, (_, i) =>
      personalEntry(addDaysLocalISO('2026-01-01', i), 5_000),
    );
    // Miss Jan 8, open Jan 9
    const s = computeDailyStreak(log, '2026-01-09');
    expect(s.shields).toBe(0);
    expect(s.pendingBawi).toBe(0);
    expect(s.streak).toBe(7);
    expect(s.mood).toBe('waiting');
    expect(s.last7Days.find((d) => d.date === '2026-01-08')?.status).toBe('shield');
  });

  it('smaller save records the day as not missed but keeps Bawi pending & count frozen; paying >= rec + Bawi clears it', () => {
    const logPartial = [
      personalEntry('2026-01-03', 5_000, 5_000),
      // Missed Jan 4 (Bawi ₱5). On Jan 5 save only ₱5,000 (short of 5,000 + 500)
      personalEntry('2026-01-05', 5_000, 5_000),
    ];
    const partial = computeDailyStreak(logPartial, '2026-01-05', 5_000);
    expect(partial.savedToday).toBe(true);
    expect(partial.pendingBawi).toBe(500);
    expect(partial.isFrozen).toBe(true);
    expect(partial.streak).toBe(1);

    const logPaid = [
      personalEntry('2026-01-03', 5_000, 5_000),
      personalEntry('2026-01-05', 5_500, 5_000),
    ];
    const paid = computeDailyStreak(logPaid, '2026-01-05', 5_000);
    expect(paid.pendingBawi).toBe(0);
    expect(paid.isFrozen).toBe(false);
    expect(paid.streak).toBe(2);
  });

  it('Daily shows "Bawi pending, save what you can" when leftover < rec + Bawi', () => {
    const log = [personalEntry('2026-01-03', 5_000)];
    const s = computeDailyStreak(log, '2026-01-05', 5_000, 4_000);
    expect(s.bawiShortNote).toBe('Bawi pending, save what you can');
  });

  it('Goal Hold adds ₱5 Bawi (not shielded) and missing the next day ends the streak', () => {
    const heldGoal: Goal = { ...SAMPLE_GOAL, heldDates: ['2026-01-04'] };
    const log = [goalEntry('2026-01-03', 'g1', 5_000)];
    const onJan5 = computeGoalStreak(heldGoal, log, '2026-01-05');
    expect(onJan5.pendingBawi).toBe(500);
    expect(onJan5.last7Days.find((d) => d.date === '2026-01-04')?.status).toBe('held');

    const onJan6 = computeGoalStreak(heldGoal, log, '2026-01-06');
    expect(onJan6.isEnded).toBe(true);
    expect(onJan6.pendingBawi).toBe(0);
    expect(onJan6.streak).toBe(0);
  });

  it('Challenge Bawi clears ONLY when both Bawi box + >=1 grid box are logged today', () => {
    const onlyBawi = [
      challengeEntry('2026-01-03', 1_000),
      // Missed Jan 4
      challengeEntry('2026-01-05', 500, true),
    ];
    const s1 = computeChallengeStreak(onlyBawi, '2026-01-05');
    expect(s1.pendingBawi).toBe(500);
    expect(s1.challengeBawiPaidToday).toBe(true);

    const both = [
      challengeEntry('2026-01-03', 1_000),
      challengeEntry('2026-01-05', 500, true),
      challengeEntry('2026-01-05', 1_000, false),
    ];
    const s2 = computeChallengeStreak(both, '2026-01-05');
    expect(s2.pendingBawi).toBe(0);
    expect(s2.streak).toBe(2);
  });

  it('gives Comeback badge at 3 days after a previous streak ended', () => {
    const log = [
      goalEntry('2026-01-01', 'g1', 5_000),
      // Missed Jan 2 & Jan 3 -> ended
      goalEntry('2026-01-05', 'g1', 5_000),
      goalEntry('2026-01-06', 'g1', 5_000),
      goalEntry('2026-01-07', 'g1', 5_000),
    ];
    const s = computeGoalStreak(SAMPLE_GOAL, log, '2026-01-07');
    expect(s.streak).toBe(3);
    expect(s.comebackBadge).toBe(true);
    expect(s.level?.title).toBe('Tipid Starter');
  });
});
