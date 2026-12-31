export const CHALLENGE_TARGETS = [100_000, 500_000, 1_000_000] as const; // ₱1,000, ₱5,000, ₱10,000 in centavos
export const CHALLENGE_MAX_BOX_PESOS = [5, 10, 20, 50, 100, 200, 500] as const;
export const CHALLENGE_PAGE_SIZE = 100;
export const CHALLENGE_RECOMMENDED_MAX_DAYS = 100;

export type ChallengeMaxBoxPesos = (typeof CHALLENGE_MAX_BOX_PESOS)[number];

export type ChallengeBox = {
  id: number; // 0-indexed stable box id
  amount: number; // centavos
  crossedAt: string | null; // YYYY-MM-DD local date when crossed off
  logEntryId: string | null;
};

export type IponChallenge = {
  id: string;
  target: number; // centavos
  maxBoxPesos: number; // 5..500
  createdAt: string; // YYYY-MM-DD
  completedAt: string | null; // YYYY-MM-DD
  boxes: ChallengeBox[];
};

export type ChallengeRecommendation = {
  target: number;
  dailyAmount: number;
  days: number;
  isRecommended: boolean;
};

export function getAllowedBoxValues(maxBoxPesos: number): number[] {
  return CHALLENGE_MAX_BOX_PESOS.filter((v) => v <= maxBoxPesos).map(
    (v) => v * 100,
  );
}

/**
 * Cards for ₱1,000, ₱5,000, ₱10,000.
 * "Recommended for you" = largest that finishes within 100 days, else ₱1,000.
 */
export function getChallengeRecommendations(
  usualHulogCentavos: number,
): { cards: ChallengeRecommendation[]; recommendedTarget: number } {
  const safeDaily = Math.max(1, Math.round(usualHulogCentavos));
  const rawCards = CHALLENGE_TARGETS.map((target) => ({
    target,
    dailyAmount: safeDaily,
    days: Math.ceil(target / safeDaily),
  }));

  const withinCap = rawCards.filter(
    (card) => card.days <= CHALLENGE_RECOMMENDED_MAX_DAYS,
  );
  const recommendedTarget =
    withinCap.length > 0
      ? withinCap[withinCap.length - 1].target
      : CHALLENGE_TARGETS[0];

  return {
    recommendedTarget,
    cards: rawCards.map((card) => ({
      ...card,
      isRecommended: card.target === recommendedTarget,
    })),
  };
}

/**
 * Cycle allowed values from small to large, taking each if it fits the remainder,
 * otherwise the largest that fits, until 0. Returns unshuffled centavo amounts.
 */
export function generateChallengeAmounts(
  targetCentavos: number,
  maxBoxPesos: number,
): number[] {
  const allowed = getAllowedBoxValues(maxBoxPesos);
  if (allowed.length === 0) {
    throw new Error(`Invalid highest box value: ${maxBoxPesos}`);
  }
  const target = Math.max(0, Math.round(targetCentavos));
  if (target === 0) return [];

  const amounts: number[] = [];
  let remainder = target;
  let idx = 0;

  while (remainder > 0) {
    const candidate = allowed[idx % allowed.length];
    if (candidate <= remainder) {
      amounts.push(candidate);
      remainder -= candidate;
    } else {
      let largestFit = 0;
      for (let i = allowed.length - 1; i >= 0; i--) {
        if (allowed[i] <= remainder) {
          largestFit = allowed[i];
          break;
        }
      }
      if (largestFit <= 0) {
        throw new Error(
          `Target ${targetCentavos} cannot be formed from boxes up to ₱${maxBoxPesos}`,
        );
      }
      amounts.push(largestFit);
      remainder -= largestFit;
    }
    idx += 1;
  }

  return amounts;
}

export function countBoxesForPair(
  targetCentavos: number,
  maxBoxPesos: number,
): number {
  return generateChallengeAmounts(targetCentavos, maxBoxPesos).length;
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

export function createChallengeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `challenge-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function buildChallengeGrid(
  targetCentavos: number,
  maxBoxPesos: number,
  createdAt: string,
  rng: () => number = Math.random,
): IponChallenge {
  const amounts = generateChallengeAmounts(targetCentavos, maxBoxPesos);
  const sum = amounts.reduce((a, b) => a + b, 0);
  if (sum !== targetCentavos) {
    throw new Error(`Challenge grid sum mismatch: ${sum} !== ${targetCentavos}`);
  }
  shuffleInPlace(amounts, rng);
  return {
    id: createChallengeId(),
    target: targetCentavos,
    maxBoxPesos,
    createdAt,
    completedAt: null,
    boxes: amounts.map((amount, id) => ({
      id,
      amount,
      crossedAt: null,
      logEntryId: null,
    })),
  };
}

export function getChallengeProgress(challenge: IponChallenge): {
  saved: number;
  left: number;
  crossedCount: number;
  totalCount: number;
  pct: number;
  isComplete: boolean;
} {
  let saved = 0;
  let crossedCount = 0;
  for (const box of challenge.boxes) {
    if (box.crossedAt !== null) {
      saved += box.amount;
      crossedCount += 1;
    }
  }
  const left = Math.max(0, challenge.target - saved);
  const totalCount = challenge.boxes.length;
  const pct =
    challenge.target > 0
      ? left === 0
        ? 100
        : Math.min(99, Math.floor((saved / challenge.target) * 100))
      : 0;
  return {
    saved,
    left,
    crossedCount,
    totalCount,
    pct,
    isComplete: totalCount > 0 && crossedCount === totalCount,
  };
}

/**
 * Highlights open boxes totaling as close to `hulogCentavos` as possible without
 * going over (e.g. ₱64 -> ₱50 + ₱10). Prefers larger box denominations on ties so
 * fewer boxes are highlighted.
 */
export function suggestBoxesForHulog(
  boxes: readonly ChallengeBox[],
  hulogCentavos: number,
): number[] {
  const budget = Math.floor(Math.max(0, hulogCentavos));
  const open = boxes
    .filter((b) => b.crossedAt === null && b.amount <= budget && b.amount > 0)
    .sort((a, b) => b.amount - a.amount || a.id - b.id);

  if (open.length === 0 || budget < 500) return [];

  // All box values are multiples of 500 centavos (₱5); scale down for compact DP.
  const unit = 500;
  const cap = Math.floor(budget / unit);
  if (cap <= 0) return [];

  // Fast greedy with fewest-boxes preference is optimal for canonical peso sets
  // when all denominations exist, and DP guarantees optimality even when some are crossed off.
  if (cap <= 1000 && open.length <= 2000) {
    // Count how many boxes of each denomination exist to keep DP tiny
    const byAmount = new Map<number, ChallengeBox[]>();
    for (const box of open) {
      const list = byAmount.get(box.amount);
      if (list) list.push(box);
      else byAmount.set(box.amount, [box]);
    }
    const sortedDenoms = Array.from(byAmount.keys()).sort((a, b) => b - a);
    // Keep only enough boxes of each denom to possibly fill cap
    const dp: (number | null)[] = new Array(cap + 1).fill(null);
    const parentAmt: number[] = new Array(cap + 1).fill(-1);
    const parentBox: (ChallengeBox | null)[] = new Array(cap + 1).fill(null);
    dp[0] = 0; // tracks box count for tie-breaking (fewer boxes wins)

    for (const denom of sortedDenoms) {
      const u = denom / unit;
      if (!Number.isInteger(u) || u <= 0) continue;
      const list = byAmount.get(denom)!;
      const usable = Math.min(list.length, Math.floor(cap / u));
      for (let k = 0; k < usable; k++) {
        const box = list[k];
        for (let s = cap; s >= u; s--) {
          const prev = dp[s - u];
          if (prev === null) continue;
          const nextCount = prev + 1;
          if (dp[s] === null || nextCount < dp[s]!) {
            dp[s] = nextCount;
            parentAmt[s] = s - u;
            parentBox[s] = box;
          }
        }
      }
    }

    let bestSum = 0;
    for (let s = cap; s >= 1; s--) {
      if (dp[s] !== null) {
        bestSum = s;
        break;
      }
    }
    if (bestSum === 0) return [];

    const picked: number[] = [];
    let cur = bestSum;
    while (cur > 0) {
      const box = parentBox[cur];
      if (!box) break;
      picked.push(box.id);
      cur = parentAmt[cur];
    }
    return picked;
  }

  // Fallback greedy for unusually huge hulog amounts
  const picked: number[] = [];
  let rem = budget;
  for (const box of open) {
    if (box.amount <= rem) {
      picked.push(box.id);
      rem -= box.amount;
    }
    if (rem < 500) break;
  }
  return picked;
}
