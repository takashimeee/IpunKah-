import { describe, expect, it } from 'vitest';
import {
  GOAL_STATUS,
  GOAL_STATUS_META,
  GUILT_FREE_WARNING_THRESHOLD,
  calculateAppState,
  calculateTreat,
  getGoalLabel,
  getGoalLogEntries,
  getGoalLogTotal,
  getGuiltFreePreview,
  getLogTotals,
  getPrimaryGoal,
  type AppData,
  type Goal,
  type LogEntry,
} from './calc.ts';
import { CATEGORIES, LEGACY_OTHER_CATEGORY, getCategoryDisplay } from './categories.ts';
import {
  addDaysLocalISO,
  diffCalendarDays,
  formatCentavos,
  formatLocalDateISO,
  parsePesosToCentavos,
  today,
} from './money.ts';

const SAMPLE_DATE = '2026-06-01';

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'goal-1',
    name: 'Emergency Fund',
    target: 500_000, // ₱5,000.00
    startingSaved: 0,
    startDate: SAMPLE_DATE,
    targetDate: null,
    note: '',
    status: 'active',
    ...overrides,
  };
}

function makeBaseData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    dailyMoney: 20_000,
    commuteSpent: 0,
    foodSpent: 0,
    dailyNeeds: 0,
    guiltFreePct: 30,
    goals: [makeGoal()],
    log: [],
    ...overrides,
  };
}

describe('calculation engine', () => {
  it('base case: guiltFree ₱60, dailySavings ₱140, daysNeeded 36, on_track', () => {
    const res = calculateAppState(makeBaseData(), SAMPLE_DATE);
    expect(res.guiltFree).toBe(6_000);
    expect(res.dailySavings).toBe(14_000);
    expect(res.daysNeeded).toBe(36);
    expect(res.estimatedDate).toBe(addDaysLocalISO(SAMPLE_DATE, 36));
    expect(res.status).toBe('on_track');
  });

  it('targetDate = +50 days: required ₱100, on_track', () => {
    const res = calculateAppState(
      makeBaseData({
        goals: [makeGoal({ targetDate: addDaysLocalISO(SAMPLE_DATE, 50) })],
      }),
      SAMPLE_DATE,
    );
    expect(res.required).toBe(10_000);
    expect(res.status).toBe('on_track');
  });

  it('targetDate = +30 days: required ₱166.67, maxGuiltFreePct 16, reduce_spending', () => {
    const res = calculateAppState(
      makeBaseData({
        goals: [makeGoal({ targetDate: addDaysLocalISO(SAMPLE_DATE, 30) })],
      }),
      SAMPLE_DATE,
    );
    expect(res.required).toBe(16_667);
    expect(res.maxGuiltFreePct).toBe(16);
    expect(res.status).toBe('reduce_spending');
  });

  it('targetDate = +20 days: required ₱250, impossible, earliestDate = +25 days', () => {
    const res = calculateAppState(
      makeBaseData({
        goals: [makeGoal({ targetDate: addDaysLocalISO(SAMPLE_DATE, 20) })],
      }),
      SAMPLE_DATE,
    );
    expect(res.required).toBe(25_000);
    expect(res.status).toBe('impossible');
    expect(res.earliestDate).toBe(addDaysLocalISO(SAMPLE_DATE, 25));
  });

  it('targetDate = current date: date_passed', () => {
    const res = calculateAppState(
      makeBaseData({
        goals: [makeGoal({ targetDate: SAMPLE_DATE })],
      }),
      SAMPLE_DATE,
    );
    expect(res.status).toBe('date_passed');
  });

  it('dailyNeeds ₱50: guiltFree ₱45, dailySavings ₱105, daysNeeded 48', () => {
    const res = calculateAppState(makeBaseData({ dailyNeeds: 5_000 }), SAMPLE_DATE);
    expect(res.guiltFree).toBe(4_500);
    expect(res.dailySavings).toBe(10_500);
    expect(res.daysNeeded).toBe(48);
    expect(res.status).toBe('on_track');
  });

  it('dailyNeeds ₱250: needs_exceed', () => {
    const res = calculateAppState(makeBaseData({ dailyNeeds: 25_000 }), SAMPLE_DATE);
    expect(res.status).toBe('needs_exceed');
  });

  it('guiltFreePct 100: no_savings', () => {
    const res = calculateAppState(makeBaseData({ guiltFreePct: 100 }), SAMPLE_DATE);
    expect(res.dailySavings).toBe(0);
    expect(res.daysNeeded).toBeNull();
    expect(res.status).toBe('no_savings');
  });

  it('startingSaved ₱5,000 or status completed -> completed', () => {
    const funded = calculateAppState(
      makeBaseData({ goals: [makeGoal({ startingSaved: 500_000 })] }),
      SAMPLE_DATE,
    );
    expect(funded.remaining).toBe(0);
    expect(funded.status).toBe('completed');

    const confirmed = calculateAppState(
      makeBaseData({ goals: [makeGoal({ target: 0, status: 'completed' })] }),
      SAMPLE_DATE,
    );
    expect(confirmed.progressPct).toBe(100);
    expect(confirmed.status).toBe('completed');
  });

  it('returns no_goal when goals list is empty', () => {
    const res = calculateAppState(makeBaseData({ goals: [] }), SAMPLE_DATE);
    expect(res.status).toBe('no_goal');
    expect(res.guiltFree).toBe(6_000);
    expect(res.dailySavings).toBe(14_000);
  });

  it('handles date-only active goal (target === 0)', () => {
    const res = calculateAppState(
      makeBaseData({
        goals: [makeGoal({ target: 0, targetDate: addDaysLocalISO(SAMPLE_DATE, 10) })],
      }),
      SAMPLE_DATE,
    );
    expect(res.status).toBe('on_track');
    expect(res.daysLeft).toBe(10);
    expect(res.required).toBeNull();
  });

  it('picks first active goal with target as primary', () => {
    const paused = makeGoal({ id: 'p', status: GOAL_STATUS.ON_HOLD, target: 100_000 });
    const dateOnly = makeGoal({ id: 'd', status: GOAL_STATUS.ACTIVE, target: 0 });
    const active = makeGoal({ id: 'a', status: GOAL_STATUS.ACTIVE, target: 300_000 });
    expect(getPrimaryGoal([paused, dateOnly, active])?.id).toBe('a');
  });

  it('counts only linked Goal Ipon entries toward a goal progress', () => {
    const goal = makeGoal({ id: 'goal-1', target: 100_000, startingSaved: 10_000 });
    const log: LogEntry[] = [
      { id: 'l1', date: '2026-06-01', amount: 25_000, type: 'personal', goalId: null },
      {
        id: 'l2',
        date: '2026-06-01',
        amount: 20_000,
        type: 'goal',
        goalId: 'goal-1',
        goalTitle: 'Emergency Fund',
      },
      {
        id: 'l3',
        date: '2026-06-02',
        amount: 15_000,
        type: 'goal',
        goalId: 'other-goal',
        goalTitle: 'Other',
      },
    ];
    const res = calculateAppState(makeBaseData({ goals: [goal], log }), SAMPLE_DATE);
    expect(res.logTotal).toBe(60_000);
    expect(res.goalLogTotal).toBe(20_000);
    expect(res.saved).toBe(30_000);
    expect(res.remaining).toBe(70_000);
    expect(res.progressPct).toBe(30);
  });

  it('computes Daily Money > Commute > Food > Daily Needs in series', () => {
    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 30_000,
        commuteSpent: 4_000,
        foodSpent: 10_000,
        dailyNeeds: 6_000,
        guiltFreePct: 20,
      }),
      SAMPLE_DATE,
    );
    expect(res.afterCommute).toBe(26_000);
    expect(res.afterFood).toBe(16_000);
    expect(res.totalOut).toBe(20_000);
    expect(res.available).toBe(10_000);
    expect(res.guiltFree).toBe(2_000);
    expect(res.dailySavings).toBe(8_000);
  });
});

describe('log classification helpers & goal status constants', () => {
  it('uses exact shared status values active, onHold, completed', () => {
    expect(GOAL_STATUS).toEqual({
      ACTIVE: 'active',
      ON_HOLD: 'onHold',
      COMPLETED: 'completed',
    });
    expect(GOAL_STATUS_META.onHold.label).toBe('On hold');
  });

  it('keeps Personal + Goal totals equal to All total', () => {
    const log: LogEntry[] = [
      { id: '1', date: '2026-06-01', amount: 10_000, type: 'personal', goalId: null },
      {
        id: '2',
        date: '2026-06-02',
        amount: 15_000,
        type: 'goal',
        goalId: 'g1',
        goalTitle: 'Bike',
      },
      {
        id: '3',
        date: '2026-06-03',
        amount: 5_000,
        type: 'goal',
        goalId: 'g1',
        goalTitle: 'Bike',
      },
    ];
    const totals = getLogTotals(log);
    expect(totals.personalTotal).toBe(10_000);
    expect(totals.goalTotal).toBe(20_000);
    expect(totals.allTotal).toBe(totals.personalTotal + totals.goalTotal);
    expect(getGoalLogTotal(log, 'g1')).toBe(20_000);
    expect(getGoalLogEntries(log, 'g1').map((e) => e.date)).toEqual([
      '2026-06-03',
      '2026-06-02',
    ]);
  });

  it('labels deleted goals with their saved snapshot title', () => {
    const entry: LogEntry = {
      id: 'x',
      date: '2026-06-01',
      amount: 10_000,
      type: 'goal',
      goalId: 'deleted-id',
      goalTitle: 'Old Phone',
    };
    expect(getGoalLabel(entry, [])).toEqual({
      title: 'Old Phone',
      isDeleted: true,
    });
    expect(
      getGoalLabel(entry, [makeGoal({ id: 'deleted-id', name: 'Renamed Phone' })]),
    ).toEqual({
      title: 'Renamed Phone',
      isDeleted: false,
    });
  });
});

describe('guilt-free preview & warning threshold', () => {
  it('uses named threshold constant 30 and warns strictly above it', () => {
    expect(GUILT_FREE_WARNING_THRESHOLD).toBe(30);
    expect(getGuiltFreePreview(20_000, 20)).toEqual({
      pct: 20,
      amount: 4_000,
      shouldWarn: false,
    });
    expect(getGuiltFreePreview(20_000, 30).shouldWarn).toBe(false);
    expect(getGuiltFreePreview(20_000, 31)).toEqual({
      pct: 31,
      amount: 6_200,
      shouldWarn: true,
    });
    expect(getGuiltFreePreview(0, 80)).toEqual({
      pct: 80,
      amount: 0,
      shouldWarn: false,
    });
  });
});

describe('money parsing, formatting, and local dates', () => {
  it('parses valid peso inputs into exact centavos without float drift', () => {
    expect(parsePesosToCentavos('0')).toEqual({ ok: true, centavos: 0 });
    expect(parsePesosToCentavos('150')).toEqual({ ok: true, centavos: 15_000 });
    expect(parsePesosToCentavos('19.99')).toEqual({ ok: true, centavos: 1_999 });
    expect(parsePesosToCentavos('166.6')).toEqual({ ok: true, centavos: 16_660 });
    expect(parsePesosToCentavos(' 1234.56 ')).toEqual({ ok: true, centavos: 123_456 });
  });

  it('rejects empty, negative, non-numeric, and >2 decimal inputs', () => {
    expect(parsePesosToCentavos('').ok).toBe(false);
    expect(parsePesosToCentavos('   ').ok).toBe(false);
    expect(parsePesosToCentavos('-10').ok).toBe(false);
    expect(parsePesosToCentavos('abc').ok).toBe(false);
    expect(parsePesosToCentavos('12.345').ok).toBe(false);
    expect(parsePesosToCentavos('1e3').ok).toBe(false);
  });

  it('formats centavos as ₱1,234.56', () => {
    expect(formatCentavos(0)).toBe('₱0.00');
    expect(formatCentavos(123_456)).toBe('₱1,234.56');
    expect(formatCentavos(16_667)).toBe('₱166.67');
  });

  it('uses local calendar date arithmetic', () => {
    const localDate = new Date(2026, 5, 1, 23, 55, 0);
    expect(formatLocalDateISO(localDate)).toBe('2026-06-01');
    expect(addDaysLocalISO('2026-06-01', 30)).toBe('2026-07-01');
    expect(diffCalendarDays('2026-06-01', '2026-07-01')).toBe(30);
    expect(today(localDate)).toBe('2026-06-01');
  });
});

describe('Phase 1: leftover-based treat, category sums, and clamping', () => {
  it('matches spec check: 200 daily, 120 spent, 20% -> leftover 80, treat 16, hulog 64', () => {
    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 20_000,
        commuteSpent: 5_000,
        foodSpent: 7_000,
        dailyNeeds: 0,
        guiltFreePct: 20,
      }),
      SAMPLE_DATE,
    );
    const preview = getGuiltFreePreview(res.available, 20);
    expect(res.totalOut).toBe(12_000);
    expect(res.available).toBe(8_000);
    expect(res.guiltFree).toBe(1_600);
    expect(preview.amount).toBe(1_600);
    expect(res.dailySavings).toBe(6_400);
  });

  it('clamps leftover to 0 when expenses exceed dailyMoney', () => {
    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 20_000,
        commuteSpent: 15_000,
        foodSpent: 10_000,
        dailyNeeds: 0,
        guiltFreePct: 30,
      }),
      SAMPLE_DATE,
    );
    expect(res.isOverBudget).toBe(true);
    expect(res.available).toBe(0);
    expect(res.guiltFree).toBe(0);
    expect(res.dailySavings).toBe(0);
    expect(res.status).toBe('needs_exceed');
  });

  it('supports peso mode treat and clamps when exceeding leftover', () => {
    const exact = calculateTreat(8_000, { mode: 'peso', pct: 0, pesoAmount: 2_500 });
    expect(exact.amount).toBe(2_500);
    expect(exact.clamped).toBe(false);

    const clamped = calculateTreat(8_000, { mode: 'peso', pct: 0, pesoAmount: 10_000 });
    expect(clamped.amount).toBe(8_000);
    expect(clamped.clamped).toBe(true);
    expect(clamped.shouldWarn).toBe(true);

    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 20_000,
        categoryAmounts: { commute: 5_000, food: 7_000 },
        guiltFreeMode: 'peso',
        guiltFreeAmount: 10_000,
      }),
      SAMPLE_DATE,
    );
    expect(res.available).toBe(8_000);
    expect(res.guiltFree).toBe(8_000);
    expect(res.treatClamped).toBe(true);
    expect(res.dailySavings).toBe(0);
  });

  it('sums arbitrary categoryAmounts cleanly and defines all 6 canonical categories + legacy Other', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([
      'commute',
      'food',
      'online_shopping',
      'utang',
      'school',
      'subscription',
    ]);
    expect(getCategoryDisplay('other')).toBe(LEGACY_OTHER_CATEGORY);
    expect(getCategoryDisplay('other').label).toBe('Other');

    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 50_000,
        categoryAmounts: {
          commute: 4_000,
          food: 10_000,
          online_shopping: 6_000,
          subscription: 5_000,
        },
        guiltFreePct: 20,
      }),
      SAMPLE_DATE,
    );
    expect(res.totalOut).toBe(25_000);
    expect(res.available).toBe(25_000);
    expect(res.guiltFree).toBe(5_000);
    expect(res.dailySavings).toBe(20_000);
  });
});
