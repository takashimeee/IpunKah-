import { describe, expect, it } from 'vitest';
import { calculateAppState, type AppData } from './calc.ts';
import {
  addDaysLocalISO,
  diffCalendarDays,
  formatCentavos,
  formatLocalDateISO,
  parsePesosToCentavos,
} from './money.ts';

const TODAY = '2026-06-01';

function makeBaseData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 1,
    dailyMoney: 20_000, // ₱200.00
    commuteSpent: 0,
    foodSpent: 0,
    dailyNeeds: 0,
    guiltFreePct: 30,
    goal: {
      name: 'Emergency Fund',
      target: 500_000, // ₱5,000.00
      startingSaved: 0,
      targetDate: null,
    },
    log: [],
    ...overrides,
  };
}

describe('WORKFLOW required test cases', () => {
  it('base case: guiltFree ₱60, dailySavings ₱140, daysNeeded 36, on_track', () => {
    const res = calculateAppState(makeBaseData(), TODAY);
    expect(res.guiltFree).toBe(6_000);
    expect(res.dailySavings).toBe(14_000);
    expect(res.daysNeeded).toBe(36);
    expect(res.estimatedDate).toBe(addDaysLocalISO(TODAY, 36));
    expect(res.status).toBe('on_track');
  });

  it('targetDate = today + 50: required ₱100, on_track', () => {
    const base = makeBaseData();
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, targetDate: addDaysLocalISO(TODAY, 50) },
      },
      TODAY,
    );
    expect(res.required).toBe(10_000);
    expect(res.status).toBe('on_track');
  });

  it('targetDate = today + 30: required ₱166.67, maxGuiltFreePct 16, reduce_spending', () => {
    const base = makeBaseData();
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, targetDate: addDaysLocalISO(TODAY, 30) },
      },
      TODAY,
    );
    expect(res.required).toBe(16_667);
    expect(res.maxGuiltFreePct).toBe(16);
    expect(res.status).toBe('reduce_spending');
  });

  it('targetDate = today + 20: required ₱250, impossible, earliestDate = today + 25', () => {
    const base = makeBaseData();
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, targetDate: addDaysLocalISO(TODAY, 20) },
      },
      TODAY,
    );
    expect(res.required).toBe(25_000);
    expect(res.status).toBe('impossible');
    expect(res.earliestDate).toBe(addDaysLocalISO(TODAY, 25));
  });

  it('targetDate = today: date_passed', () => {
    const base = makeBaseData();
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, targetDate: TODAY },
      },
      TODAY,
    );
    expect(res.status).toBe('date_passed');
  });

  it('dailyNeeds ₱50: guiltFree ₱45, dailySavings ₱105, daysNeeded 48', () => {
    const res = calculateAppState(makeBaseData({ dailyNeeds: 5_000 }), TODAY);
    expect(res.guiltFree).toBe(4_500);
    expect(res.dailySavings).toBe(10_500);
    expect(res.daysNeeded).toBe(48);
    expect(res.status).toBe('on_track');
  });

  it('dailyNeeds ₱250: needs_exceed', () => {
    const res = calculateAppState(makeBaseData({ dailyNeeds: 25_000 }), TODAY);
    expect(res.status).toBe('needs_exceed');
  });

  it('guiltFreePct 100: no_savings', () => {
    const res = calculateAppState(makeBaseData({ guiltFreePct: 100 }), TODAY);
    expect(res.dailySavings).toBe(0);
    expect(res.daysNeeded).toBeNull();
    expect(res.status).toBe('no_savings');
  });

  it('startingSaved ₱5,000: remaining ₱0, completed', () => {
    const base = makeBaseData();
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, startingSaved: 500_000 },
      },
      TODAY,
    );
    expect(res.remaining).toBe(0);
    expect(res.status).toBe('completed');
  });
});

describe('additional status and formula checks', () => {
  it('returns no_goal when goal is null', () => {
    const res = calculateAppState(makeBaseData({ goal: null }), TODAY);
    expect(res.status).toBe('no_goal');
    expect(res.guiltFree).toBe(6_000);
    expect(res.dailySavings).toBe(14_000);
  });

  it('returns impossible with earliestDate null when available is 0 and targetDate is set', () => {
    const base = makeBaseData({ dailyMoney: 10_000, dailyNeeds: 10_000 });
    const res = calculateAppState(
      {
        ...base,
        goal: { ...base.goal!, targetDate: addDaysLocalISO(TODAY, 10) },
      },
      TODAY,
    );
    expect(res.status).toBe('impossible');
    expect(res.earliestDate).toBeNull();
  });

  it('sums log entries with startingSaved for remaining calculation', () => {
    const res = calculateAppState(
      makeBaseData({
        log: [
          { date: '2026-05-30', amount: 10_000 },
          { date: '2026-05-31', amount: 15_000 },
        ],
      }),
      TODAY,
    );
    expect(res.saved).toBe(25_000);
    expect(res.remaining).toBe(475_000);
  });

  it('caps progressPct at 99 until remaining reaches 0', () => {
    const base = makeBaseData();
    const almost = calculateAppState(
      { ...base, goal: { ...base.goal!, startingSaved: 499_999 } },
      TODAY,
    );
    expect(almost.progressPct).toBe(99);
    const done = calculateAppState(
      { ...base, goal: { ...base.goal!, startingSaved: 500_000 } },
      TODAY,
    );
    expect(done.progressPct).toBe(100);
  });

  it('computes Daily Money > Commute Spent > Food Spent > Daily Needs in series', () => {
    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 30_000, // ₱300
        commuteSpent: 4_000, // ₱40
        foodSpent: 10_000, // ₱100
        dailyNeeds: 6_000, // ₱60
        guiltFreePct: 20,
      }),
      TODAY,
    );
    expect(res.afterCommute).toBe(26_000);
    expect(res.afterFood).toBe(16_000);
    expect(res.totalExpenses).toBe(14_000);
    expect(res.totalOut).toBe(20_000);
    expect(res.available).toBe(10_000); // ₱100 left for split
    expect(res.guiltFree).toBe(2_000); // 20% of ₱100
    expect(res.dailySavings).toBe(8_000); // ₱80 Recommended Hulog
    expect(res.commuteSharePct).toBe(13);
    expect(res.foodSharePct).toBe(33);
    expect(res.needsSharePct).toBe(20);
    expect(res.status).toBe('on_track');
  });

  it('returns needs_exceed when commute + food + dailyNeeds exceed dailyMoney', () => {
    const res = calculateAppState(
      makeBaseData({
        dailyMoney: 20_000,
        commuteSpent: 8_000,
        foodSpent: 9_000,
        dailyNeeds: 5_000,
      }),
      TODAY,
    );
    expect(res.available).toBe(-2_000);
    expect(res.status).toBe('needs_exceed');
  });
});

describe('money parsing, formatting, and local dates', () => {
  it('parses valid peso inputs into exact centavos without float drift', () => {
    expect(parsePesosToCentavos('0')).toEqual({ ok: true, centavos: 0 });
    expect(parsePesosToCentavos('200')).toEqual({ ok: true, centavos: 20_000 });
    expect(parsePesosToCentavos('19.99')).toEqual({ ok: true, centavos: 1_999 });
    expect(parsePesosToCentavos('166.6')).toEqual({ ok: true, centavos: 16_660 });
    expect(parsePesosToCentavos(' 1234.56 ')).toEqual({ ok: true, centavos: 123_456 });
  });

  it('rejects empty, negative, non-numeric, and >2 decimal inputs', () => {
    expect(parsePesosToCentavos('').ok).toBe(false);
    expect(parsePesosToCentavos('   ').ok).toBe(false);
    expect(parsePesosToCentavos('-10').ok).toBe(false);
    expect(parsePesosToCentavos('-0.01').ok).toBe(false);
    expect(parsePesosToCentavos('abc').ok).toBe(false);
    expect(parsePesosToCentavos('12.34.56').ok).toBe(false);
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
  });
});
