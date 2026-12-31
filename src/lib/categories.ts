export type CategoryId =
  | 'commute'
  | 'food'
  | 'online_shopping'
  | 'utang'
  | 'school'
  | 'subscription';

export type LegacyCategoryId = 'other';

export type AnyCategoryId = CategoryId | LegacyCategoryId;

export type CategoryDef = {
  id: CategoryId;
  label: string;
  hint: string;
  icon: CategoryId;
  color: string;
  softColor: string;
  textColor: string;
  /** True for essential obligations where tips advise planning ahead instead of skipping. */
  isEssential: boolean;
};

/**
 * Single canonical category list used across Check-in, Log breakdown, charts, and tips.
 * Colors stay fixed across all themes for instant visual recognition.
 */
export const CATEGORIES: readonly CategoryDef[] = [
  {
    id: 'commute',
    label: 'Commute',
    hint: 'Fare & transport',
    icon: 'commute',
    color: '#9486ff',
    softColor: 'rgba(148, 134, 255, 0.16)',
    textColor: '#c7bfff',
    isEssential: true,
  },
  {
    id: 'food',
    label: 'Food',
    hint: 'Meals & snacks',
    icon: 'food',
    color: '#f28473',
    softColor: 'rgba(242, 132, 115, 0.16)',
    textColor: '#ffb3a8',
    isEssential: false,
  },
  {
    id: 'online_shopping',
    label: 'Online Shopping',
    hint: 'Cart & orders',
    icon: 'online_shopping',
    color: '#f472b6',
    softColor: 'rgba(244, 114, 182, 0.16)',
    textColor: '#fbcfe8',
    isEssential: false,
  },
  {
    id: 'utang',
    label: 'Utang',
    hint: 'Loans & payables',
    icon: 'utang',
    color: '#f59e0b',
    softColor: 'rgba(245, 158, 11, 0.16)',
    textColor: '#fcd34d',
    isEssential: true,
  },
  {
    id: 'school',
    label: 'School',
    hint: 'Tuition & supplies',
    icon: 'school',
    color: '#38bdf8',
    softColor: 'rgba(56, 189, 248, 0.16)',
    textColor: '#bae6fd',
    isEssential: true,
  },
  {
    id: 'subscription',
    label: 'Subscription',
    hint: 'Apps & plans',
    icon: 'subscription',
    color: '#2dd4bf',
    softColor: 'rgba(45, 212, 191, 0.16)',
    textColor: '#99f6e4',
    isEssential: false,
  },
] as const;

export const LEGACY_OTHER_CATEGORY = {
  id: 'other' as const,
  label: 'Other',
  hint: 'Legacy essentials',
  icon: 'other' as const,
  color: '#f4cf58',
  softColor: 'rgba(244, 207, 88, 0.16)',
  textColor: '#fae38e',
  isEssential: true,
} as const;

export const CATEGORY_BY_ID: Readonly<Record<CategoryId, CategoryDef>> =
  Object.fromEntries(CATEGORIES.map((cat) => [cat.id, cat])) as Record<
    CategoryId,
    CategoryDef
  >;

export const DEFAULT_SELECTED_CATEGORIES: readonly CategoryId[] = [
  'commute',
  'food',
];

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && value in CATEGORY_BY_ID;
}

export function getCategoryDisplay(id: AnyCategoryId) {
  if (id === 'other') return LEGACY_OTHER_CATEGORY;
  return CATEGORY_BY_ID[id];
}
