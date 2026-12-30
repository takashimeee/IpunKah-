import { describe, expect, it } from 'vitest';
import { GOAL_STATUS, type AppData } from './calc.ts';
import {
  DEFAULT_APP_DATA,
  STORAGE_BACKUP_KEY,
  STORAGE_KEY,
  deleteGoalById,
  deleteLogEntry,
  getBackupFilename,
  getSeenGoalToasts,
  loadAppData,
  loadAppDataWithMeta,
  markGoalToastsSeen,
  saveAppData,
  setGoalStatus,
  upsertGoal,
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
    raw: map,
  };
}

describe('storage load and save', () => {
  it('returns defaults starting at ₱0 with no goals when localStorage is empty', () => {
    const store = createMemoryStorage();
    const loaded = loadAppData(store, '2026-12-30');
    expect(loaded).toEqual(DEFAULT_APP_DATA);
    expect(loaded.dailyMoney).toBe(0);
    expect(loaded.goals).toEqual([]);
  });

  it('recovers cleanly with defaults when stored JSON is broken or wrong version', () => {
    const broken = createMemoryStorage({ [STORAGE_KEY]: '{not valid json' });
    expect(loadAppData(broken)).toEqual(DEFAULT_APP_DATA);

    const wrongVersion = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ version: 99, dailyMoney: 'bad' }),
    });
    expect(loadAppData(wrongVersion)).toEqual(DEFAULT_APP_DATA);
  });

  it('migrates legacy single goal object and entries without type to personal', () => {
    const store = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        dailyMoney: 25_000,
        dailyNeeds: 5_000,
        guiltFreePct: 25,
        goal: {
          name: 'Laptop',
          target: 1_500_000,
          startingSaved: 50_000,
          targetDate: '2027-03-01',
        },
        log: [{ date: '2026-12-29', amount: 15_000 }],
      }),
    });

    const loadedMeta = loadAppDataWithMeta(store, '2026-12-30');
    expect(loadedMeta.migrated).toBe(true);
    const loaded = loadedMeta.data;
    expect(loaded.goals).toHaveLength(1);
    expect(loaded.goals[0].name).toBe('Laptop');
    expect(loaded.goals[0].target).toBe(1_500_000);
    expect(loaded.goals[0].startDate).toBe('2026-12-30');
    expect(loaded.goals[0].status).toBe(GOAL_STATUS.ACTIVE);
    expect(loaded.goals[0].note).toBe('');
    expect(loaded.log).toEqual([
      {
        id: 'legacy-2026-12-29',
        date: '2026-12-29',
        amount: 15_000,
        type: 'personal',
        goalId: null,
      },
    ]);
  });

  it('migrates legacy goal status on_hold to onHold', () => {
    const store = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        dailyMoney: 10_000,
        commuteSpent: 0,
        foodSpent: 0,
        dailyNeeds: 0,
        guiltFreePct: 30,
        goals: [
          {
            id: 'g-hold',
            name: 'Paused Goal',
            target: 0,
            startingSaved: 0,
            startDate: '2026-12-01',
            targetDate: null,
            note: '',
            status: 'on_hold',
          },
        ],
        log: [],
      }),
    });

    const loadedMeta = loadAppDataWithMeta(store, '2026-12-30');
    expect(loadedMeta.migrated).toBe(true);
    expect(loadedMeta.data.goals[0].status).toBe(GOAL_STATUS.ON_HOLD);
  });

  it('salvages valid detailed log fields and drops corrupt entries', () => {
    const store = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        dailyMoney: 30_000,
        commuteSpent: 4_000,
        foodSpent: 8_000,
        dailyNeeds: 2_000,
        guiltFreePct: 25,
        goals: [],
        log: [
          {
            id: 'log-1',
            date: '2026-12-30',
            amount: 12_000,
            type: 'personal',
            goalId: null,
            dailyMoney: 30_000,
            commuteSpent: 4_000,
            foodSpent: 8_000,
            dailyNeeds: 2_000,
            available: 16_000,
            guiltFreePct: 25,
            guiltFree: 4_000,
            recommendedHulog: 12_000,
          },
          { date: 'bad-date', amount: 5_000 },
          { date: '2026-12-28', amount: -100 },
        ],
      }),
    });

    expect(loadAppData(store)).toEqual({
      version: 1,
      dailyMoney: 30_000,
      commuteSpent: 4_000,
      foodSpent: 8_000,
      dailyNeeds: 2_000,
      guiltFreePct: 25,
      goals: [],
      log: [
        {
          id: 'log-1',
          date: '2026-12-30',
          amount: 12_000,
          type: 'personal',
          goalId: null,
          dailyMoney: 30_000,
          commuteSpent: 4_000,
          foodSpent: 8_000,
          dailyNeeds: 2_000,
          available: 16_000,
          guiltFreePct: 25,
          guiltFree: 4_000,
          recommendedHulog: 12_000,
        },
      ],
    });
  });

  it('survives a save/load roundtrip and recovers from rolling backup', () => {
    const store = createMemoryStorage();
    const sample: AppData = {
      version: 1,
      dailyMoney: 30_000,
      commuteSpent: 4_000,
      foodSpent: 9_000,
      dailyNeeds: 10_000,
      guiltFreePct: 25,
      goals: [
        {
          id: 'g-1',
          name: 'Bike',
          target: 800_000,
          startingSaved: 100_000,
          startDate: '2026-12-01',
          targetDate: '2027-02-01',
          note: 'For daily commute',
          status: GOAL_STATUS.ACTIVE,
        },
      ],
      log: [
        {
          id: 'l-1',
          date: '2026-12-30',
          amount: 12_000,
          type: 'goal',
          goalId: 'g-1',
          goalTitle: 'Bike',
        },
      ],
    };

    expect(saveAppData(sample, store)).toBe(true);
    expect(store.raw.has(STORAGE_BACKUP_KEY)).toBe(true);
    expect(loadAppData(store)).toEqual(sample);

    store.setItem(STORAGE_KEY, '{corrupted');
    const recovered = loadAppDataWithMeta(store);
    expect(recovered.recoveredFromBackup).toBe(true);
    expect(recovered.source).toBe('backup');
    expect(recovered.data).toEqual(sample);
  });

  it('uses .docx extension for backup filename', () => {
    expect(getBackupFilename('2026-12-30')).toBe('ipunka-backup-2026-12-30.docx');
  });
});

describe('goals & toast helpers', () => {
  it('upserts, updates status, and deletes goals by id', () => {
    const g1 = {
      id: 'g1',
      name: 'First',
      target: 0,
      startingSaved: 0,
      startDate: '2026-12-30',
      targetDate: null,
      note: '',
      status: GOAL_STATUS.ACTIVE,
    };
    const g2 = { ...g1, id: 'g2', name: 'Second' };

    let list = upsertGoal([], g1);
    list = upsertGoal(list, g2);
    expect(list).toHaveLength(2);

    list = setGoalStatus(list, 'g1', GOAL_STATUS.ON_HOLD);
    expect(list.find((g) => g.id === 'g1')?.status).toBe(GOAL_STATUS.ON_HOLD);

    list = setGoalStatus(list, 'g1', GOAL_STATUS.COMPLETED);
    expect(list.find((g) => g.id === 'g1')?.status).toBe(GOAL_STATUS.COMPLETED);

    list = deleteGoalById(list, 'g2');
    expect(list.map((g) => g.id)).toEqual(['g1']);
  });

  it('records seen goal-day toasts once per goal per day', () => {
    const store = createMemoryStorage();
    expect(getSeenGoalToasts(store)).toEqual({});
    markGoalToastsSeen(['g1', 'g2'], '2026-12-30', store);
    expect(getSeenGoalToasts(store)).toEqual({
      g1: '2026-12-30',
      g2: '2026-12-30',
    });
  });
});

describe('daily log upsert and delete', () => {
  it('allows multiple entries on the same date when ids differ', () => {
    const initial = [
      {
        id: 'l-personal',
        date: '2026-06-01',
        amount: 10_000,
        type: 'personal' as const,
        goalId: null,
      },
    ];
    const added = upsertLogEntry(initial, {
      id: 'l-goal',
      date: '2026-06-01',
      amount: 5_000,
      type: 'goal',
      goalId: 'g-1',
      goalTitle: 'Bike',
    });
    expect(added).toHaveLength(2);
    expect(added.map((e) => e.id).sort()).toEqual(['l-goal', 'l-personal']);
  });

  it('updates an existing entry by id and deletes by id', () => {
    const initial = [
      {
        id: 'l-2',
        date: '2026-06-02',
        amount: 10_000,
        type: 'personal' as const,
        goalId: null,
      },
      {
        id: 'l-1',
        date: '2026-06-01',
        amount: 5_000,
        type: 'personal' as const,
        goalId: null,
      },
    ];
    const updated = upsertLogEntry(initial, {
      id: 'l-1',
      date: '2026-06-01',
      amount: 12_500,
      type: 'personal',
      goalId: null,
    });
    expect(updated.find((e) => e.id === 'l-1')?.amount).toBe(12_500);
    expect(deleteLogEntry(updated, 'l-2').map((e) => e.id)).toEqual(['l-1']);
  });
});

