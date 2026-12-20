import { describe, expect, it } from 'vitest';
import type { AppData } from './calc.ts';
import {
  DEFAULT_APP_DATA,
  STORAGE_KEY,
  deleteLogEntry,
  loadAppData,
  saveAppData,
  upsertLogEntry,
} from './storage.ts';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('storage load and save', () => {
  it('returns defaults when localStorage is empty', () => {
    const store = createMemoryStorage();
    expect(loadAppData(store)).toEqual(DEFAULT_APP_DATA);
  });

  it('recovers cleanly with defaults when stored JSON is broken or wrong shape', () => {
    const broken = createMemoryStorage({ [STORAGE_KEY]: '{not valid json' });
    expect(loadAppData(broken)).toEqual(DEFAULT_APP_DATA);

    const wrongVersion = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ version: 99, dailyMoney: 'bad' }),
    });
    expect(loadAppData(wrongVersion)).toEqual(DEFAULT_APP_DATA);

    const badGoal = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        ...DEFAULT_APP_DATA,
        goal: { name: 'Phone', target: 0, startingSaved: 0, targetDate: null },
      }),
    });
    expect(loadAppData(badGoal)).toEqual(DEFAULT_APP_DATA);
  });

  it('survives a save/load roundtrip', () => {
    const store = createMemoryStorage();
    const sample: AppData = {
      version: 1,
      dailyMoney: 30_000,
      commuteSpent: 4_000,
      foodSpent: 9_000,
      dailyNeeds: 10_000,
      guiltFreePct: 25,
      goal: {
        name: 'Laptop',
        target: 1_500_000,
        startingSaved: 50_000,
        targetDate: '2026-12-31',
      },
      log: [{ date: '2026-06-01', amount: 15_000 }],
    };
    expect(saveAppData(sample, store)).toBe(true);
    expect(loadAppData(store)).toEqual(sample);
  });

  it('defaults missing commuteSpent and foodSpent for older v1 stored records', () => {
    const legacyStore = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        dailyMoney: 25_000,
        dailyNeeds: 5_000,
        guiltFreePct: 30,
        goal: null,
        log: [],
      }),
    });
    expect(loadAppData(legacyStore)).toEqual({
      version: 1,
      dailyMoney: 25_000,
      commuteSpent: 0,
      foodSpent: 0,
      dailyNeeds: 5_000,
      guiltFreePct: 30,
      goal: null,
      log: [],
    });
  });

  it('does not crash when storage throws', () => {
    const throwingStorage = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('quota');
      },
    };
    expect(loadAppData(throwingStorage)).toEqual(DEFAULT_APP_DATA);
    expect(saveAppData(DEFAULT_APP_DATA, throwingStorage)).toBe(false);
  });
});

describe('daily log upsert and delete', () => {
  it('replaces an existing date when saving the same date', () => {
    const initial = [
      { date: '2026-06-02', amount: 10_000 },
      { date: '2026-06-01', amount: 5_000 },
    ];
    const updated = upsertLogEntry(initial, {
      date: '2026-06-01',
      amount: 12_500,
    });
    expect(updated).toEqual([
      { date: '2026-06-02', amount: 10_000 },
      { date: '2026-06-01', amount: 12_500 },
    ]);
  });

  it('deletes an entry by date', () => {
    const initial = [
      { date: '2026-06-02', amount: 10_000 },
      { date: '2026-06-01', amount: 5_000 },
    ];
    expect(deleteLogEntry(initial, '2026-06-02')).toEqual([
      { date: '2026-06-01', amount: 5_000 },
    ]);
  });
});
