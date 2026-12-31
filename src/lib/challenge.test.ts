import { describe, expect, it } from 'vitest';
import { DEFAULT_USUAL_HULOG, calculateAppState, getUsualHulog, type AppData } from './calc.ts';
import {
  CHALLENGE_MAX_BOX_PESOS,
  CHALLENGE_PAGE_SIZE,
  CHALLENGE_TARGETS,
  buildChallengeGrid,
  countBoxesForPair,
  getChallengeProgress,
  getChallengeRecommendations,
  suggestBoxesForHulog,
} from './challenge.ts';
import { getStatusCopy } from './statusCopy.ts';

describe('Ipon Challenge engine', () => {
  it('sums EXACTLY for every target and highest-box pair (all 21 pairs)', () => {
    for (const target of CHALLENGE_TARGETS) {
      for (const maxBox of CHALLENGE_MAX_BOX_PESOS) {
        const challenge = buildChallengeGrid(target, maxBox, '2026-12-31', () => 0.42);
        const sum = challenge.boxes.reduce((acc, b) => acc + b.amount, 0);
        expect(sum).toBe(target);
        expect(challenge.boxes.length).toBe(countBoxesForPair(target, maxBox));
        expect(challenge.boxes.every((b) => b.amount <= maxBox * 100)).toBe(true);
      }
    }
  });

  it('₱10,000 in ₱5 boxes produces exactly 2,000 boxes (paginated at 100/page)', () => {
    const challenge = buildChallengeGrid(1_000_000, 5, '2026-12-31');
    expect(challenge.boxes.length).toBe(2_000);
    expect(Math.ceil(challenge.boxes.length / CHALLENGE_PAGE_SIZE)).toBe(20);
  });

  it('recommends ₱5,000 at ₱64/day (16, 79, 157 days) and falls back to ₱1,000 if all > 100 days', () => {
    const at64 = getChallengeRecommendations(6_400);
    expect(at64.cards.map((c) => c.days)).toEqual([16, 79, 157]);
    expect(at64.recommendedTarget).toBe(500_000);

    const at5 = getChallengeRecommendations(500);
    expect(at5.recommendedTarget).toBe(100_000);
  });

  it('suggests open boxes totaling closest to hulog without going over (₱64 -> ₱50 + ₱10)', () => {
    const boxes = [
      { id: 0, amount: 500, crossedAt: null, logEntryId: null },
      { id: 1, amount: 1_000, crossedAt: null, logEntryId: null },
      { id: 2, amount: 2_000, crossedAt: null, logEntryId: null },
      { id: 3, amount: 5_000, crossedAt: null, logEntryId: null },
      { id: 4, amount: 10_000, crossedAt: null, logEntryId: null },
    ];
    const picked = suggestBoxesForHulog(boxes, 6_400);
    const amounts = picked.map((id) => boxes.find((b) => b.id === id)!.amount).sort((a, b) => b - a);
    expect(amounts).toEqual([5_000, 1_000]);
  });

  it('tracks progress and completion accurately', () => {
    const challenge = buildChallengeGrid(100_000, 500, '2026-12-31');
    expect(getChallengeProgress(challenge).saved).toBe(0);
    expect(getChallengeProgress(challenge).left).toBe(100_000);
    challenge.boxes.forEach((b) => {
      b.crossedAt = '2026-12-31';
    });
    const done = getChallengeProgress(challenge);
    expect(done.isComplete).toBe(true);
    expect(done.saved).toBe(100_000);
    expect(done.left).toBe(0);
    expect(done.pct).toBe(100);
  });
});

describe('Phase 4: usualHulog & encouraging pacing copy', () => {
  it('defaults usualHulog to ₱20 when no 7-day entries exist or average is 0', () => {
    expect(getUsualHulog([], '2026-12-31')).toBe(DEFAULT_USUAL_HULOG);
    expect(
      getUsualHulog(
        [
          {
            id: 'old',
            date: '2026-12-01',
            amount: 5_000,
            type: 'personal',
            goalId: null,
            recommendedHulog: 5_000,
          },
        ],
        '2026-12-31',
      ),
    ).toBe(2_000);
    expect(
      getUsualHulog(
        [
          {
            id: 'd1',
            date: '2026-12-30',
            amount: 6_000,
            type: 'personal',
            goalId: null,
            recommendedHulog: 6_000,
          },
          {
            id: 'd2',
            date: '2026-12-31',
            amount: 4_000,
            type: 'personal',
            goalId: null,
            recommendedHulog: 4_000,
          },
        ],
        '2026-12-31',
      ),
    ).toBe(5_000);
  });

  it('never says "impossible" and uses "Medyo mahirap ito" copy when steep', () => {
    const data: AppData = {
      version: 1,
      dailyMoney: 20_000,
      commuteSpent: 0,
      foodSpent: 0,
      dailyNeeds: 0,
      guiltFreePct: 30,
      goals: [
        {
          id: 'g1',
          name: 'Bike',
          target: 500_000,
          startingSaved: 0,
          startDate: '2026-12-31',
          targetDate: '2027-01-10',
          note: '',
          status: 'active',
        },
      ],
      log: [],
    };
    const calc = calculateAppState(data, '2026-12-31');
    const copy = getStatusCopy(calc, data.goals[0], 2_000);
    expect(copy.detail).toContain('Medyo mahirap ito:');
    expect(copy.detail.toLowerCase()).not.toContain('impossible');
    expect(copy.title.toLowerCase()).not.toContain('not possible');
  });
});
