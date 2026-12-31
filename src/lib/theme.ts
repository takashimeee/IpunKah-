export type ThemeMode = 'dark' | 'light';

export type ThemeSettings = {
  presetId: string; // preset id or 'custom'
  accent: string; // #rrggbb
  background: string; // #rrggbb
};

export type ThemePreset = {
  id: string;
  label: string;
  accent: string;
  background: string;
};

export const THEME_STORAGE_KEY = 'ipunka_theme_v1';

export const THEME_PRESETS: readonly ThemePreset[] = [
  { id: 'forest', label: 'Forest', accent: '#a3e635', background: '#0b0e0c' },
  { id: 'mint', label: 'Mint Day', accent: '#15803d', background: '#f2f7f3' },
  { id: 'ocean', label: 'Ocean', accent: '#38bdf8', background: '#08111c' },
  { id: 'sand', label: 'Warm Sand', accent: '#c2410c', background: '#f7f1e7' },
  { id: 'plum', label: 'Plum', accent: '#f472b6', background: '#140c1d' },
] as const;

export const DEFAULT_THEME: ThemeSettings = {
  presetId: THEME_PRESETS[0].id,
  accent: THEME_PRESETS[0].accent,
  background: THEME_PRESETS[0].background,
};

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_PATTERN.test(value.trim());
}

export function normalizeHex(hex: string, fallback: string): string {
  const trimmed = hex.trim();
  if (HEX_PATTERN.test(trimmed)) return trimmed.toLowerCase();
  return fallback.toLowerCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ];
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function mixHex(base: string, target: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const [r1, g1, b1] = hexToRgb(base);
  const [r2, g2, b2] = hexToRgb(target);
  return rgbToHex(
    r1 + (r2 - r1) * t,
    g1 + (g2 - g1) * t,
    b1 + (b2 - b1) * t,
  );
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_INK = '#0f1411';
const LIGHT_INK = '#f5f8f6';

export function getThemeMode(bgHex: string): ThemeMode {
  return relativeLuminance(bgHex) > 0.36 ? 'light' : 'dark';
}

export function pickReadableText(bgHex: string): string {
  const darkRatio = contrastRatio(DARK_INK, bgHex);
  const lightRatio = contrastRatio(LIGHT_INK, bgHex);
  return lightRatio >= darkRatio ? LIGHT_INK : DARK_INK;
}

/**
 * Ensures a foreground color hits at least `minRatio` (default 4.5:1) on `bgHex`
 * by blending toward pure black or white while preserving hue as much as possible.
 */
export function ensureContrastColor(
  fgHex: string,
  bgHex: string,
  minRatio = 4.5,
): string {
  if (contrastRatio(fgHex, bgHex) >= minRatio) return fgHex;

  const target = relativeLuminance(bgHex) > 0.36 ? '#000000' : '#ffffff';
  for (let i = 1; i <= 20; i++) {
    const candidate = mixHex(fgHex, target, i / 20);
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
  }
  return pickReadableText(bgHex);
}

export type ComputedTheme = {
  mode: ThemeMode;
  textContrast: number;
  accentInkContrast: number;
  vars: Record<string, string>;
};

export function computeThemeTokens(settings: ThemeSettings): ComputedTheme {
  const bg = normalizeHex(settings.background, DEFAULT_THEME.background);
  const accent = normalizeHex(settings.accent, DEFAULT_THEME.accent);
  const mode = getThemeMode(bg);
  const isLight = mode === 'light';

  // Layered surfaces with subtle depth
  const bgCard = isLight ? mixHex(bg, '#ffffff', 0.65) : mixHex(bg, '#ffffff', 0.045);
  const bgSubtle = isLight ? mixHex(bg, '#000000', 0.04) : mixHex(bg, '#ffffff', 0.085);
  const bgInput = isLight ? mixHex(bg, '#ffffff', 0.85) : mixHex(bg, '#000000', 0.2);
  const bgHover = isLight ? mixHex(bg, '#000000', 0.075) : mixHex(bg, '#ffffff', 0.125);
  const bgTrack = isLight ? mixHex(bg, '#000000', 0.12) : mixHex(bg, '#ffffff', 0.15);
  const bgPopover = isLight ? mixHex(bg, '#ffffff', 0.92) : mixHex(bg, '#141a16', 0.65);

  const textMain = ensureContrastColor(
    isLight ? '#111814' : '#f3f7f4',
    bgCard,
    4.5,
  );
  const rawMuted = isLight ? mixHex(textMain, bgCard, 0.34) : mixHex(textMain, bgCard, 0.32);
  const textMuted = ensureContrastColor(rawMuted, bgCard, 4.5);
  const rawSoft = isLight ? mixHex(textMain, bgCard, 0.4) : mixHex(textMain, bgCard, 0.38);
  const textSoft = ensureContrastColor(rawSoft, bgCard, 4.5);

  const accentHover = isLight ? mixHex(accent, '#000000', 0.1) : mixHex(accent, '#ffffff', 0.14);
  const accentInk = ensureContrastColor(pickReadableText(accent), accent, 4.5);
  const accentDeep = ensureContrastColor(accent, bgCard, 4.5);

  const ctaBg = isLight ? ensureContrastColor('#111814', bgCard, 7) : '#f7faf8';
  const ctaHover = isLight ? mixHex(ctaBg, '#ffffff', 0.14) : '#e3eae5';
  const ctaText = pickReadableText(ctaBg);

  const borderSoft = isLight ? 'rgba(15, 23, 18, 0.11)' : 'rgba(255, 255, 255, 0.09)';
  const borderStrong = isLight ? 'rgba(15, 23, 18, 0.22)' : 'rgba(255, 255, 255, 0.18)';
  const borderShell = rgba(accent, isLight ? 0.28 : 0.24);

  const glow1 = rgba(accent, isLight ? 0.14 : 0.2);
  const glow2 = rgba(mixHex(accent, isLight ? '#ffffff' : '#0b2f1c', 0.45), isLight ? 0.18 : 0.28);
  const gradEnd = isLight ? mixHex(bg, accent, 0.06) : mixHex(bg, '#000000', 0.22);
  const gradMid = isLight ? bg : mixHex(bg, accent, 0.05);
  const bgGradient = `radial-gradient(ellipse 85% 65% at 12% 0%, ${glow1} 0%, transparent 60%), radial-gradient(ellipse 80% 60% at 90% 100%, ${glow2} 0%, transparent 58%), linear-gradient(158deg, ${bg} 0%, ${gradMid} 48%, ${gradEnd} 100%)`;

  const statusGoodText = ensureContrastColor(isLight ? '#15803d' : '#86efac', bgCard, 4.5);
  const statusWarnText = ensureContrastColor(isLight ? '#a16207' : '#fcd34d', bgCard, 4.5);
  const statusDangerText = ensureContrastColor(isLight ? '#b91c1c' : '#fca5a5', bgCard, 4.5);
  const statusNeutralText = ensureContrastColor(isLight ? '#334155' : '#d5dde6', bgCard, 4.5);

  const vars: Record<string, string> = {
    '--bg-backdrop': gradEnd,
    '--bg-page': bg,
    '--bg-card': bgCard,
    '--bg-subtle': bgSubtle,
    '--bg-input': bgInput,
    '--bg-hover': bgHover,
    '--bg-track': bgTrack,
    '--bg-popover': bgPopover,
    '--bg-mobile-nav': rgba(bgCard, 0.94),
    '--toast-bg': bgPopover,
    '--bg-gradient': bgGradient,
    '--bg-backdrop-overlay': isLight ? 'rgba(15, 23, 18, 0.42)' : 'rgba(5, 8, 6, 0.72)',

    '--text-main': textMain,
    '--text-muted': textMuted,
    '--text-soft': textSoft,

    '--border-soft': borderSoft,
    '--border-strong': borderStrong,
    '--border-shell': borderShell,

    '--cta-bg': ctaBg,
    '--cta-hover': ctaHover,
    '--cta-text': ctaText,

    '--lime': accent,
    '--lime-hover': accentHover,
    '--lime-soft': rgba(accent, isLight ? 0.14 : 0.16),
    '--lime-deep': accentDeep,
    '--lime-ink': accentInk,

    // Readable text companions for fixed category colors
    '--seg-commute-text': ensureContrastColor('#9486ff', bgCard, 4.5),
    '--seg-food-text': ensureContrastColor('#f28473', bgCard, 4.5),
    '--seg-needs-text': ensureContrastColor('#f4cf58', bgCard, 4.5),
    '--seg-guilt-text': ensureContrastColor('#f47c2b', bgCard, 4.5),

    '--status-good-bg': isLight ? 'rgba(22, 163, 74, 0.12)' : 'rgba(34, 197, 94, 0.14)',
    '--status-good-border': isLight ? 'rgba(22, 163, 74, 0.34)' : 'rgba(74, 222, 128, 0.3)',
    '--status-good-text': statusGoodText,

    '--status-warn-bg': isLight ? 'rgba(217, 119, 6, 0.12)' : 'rgba(245, 158, 11, 0.14)',
    '--status-warn-border': isLight ? 'rgba(217, 119, 6, 0.36)' : 'rgba(251, 191, 36, 0.34)',
    '--status-warn-text': statusWarnText,

    '--status-danger-bg': isLight ? 'rgba(220, 38, 38, 0.1)' : 'rgba(239, 68, 68, 0.14)',
    '--status-danger-border': isLight ? 'rgba(220, 38, 38, 0.34)' : 'rgba(248, 113, 113, 0.36)',
    '--status-danger-text': statusDangerText,

    '--status-neutral-bg': isLight ? 'rgba(15, 23, 42, 0.07)' : 'rgba(148, 163, 184, 0.12)',
    '--status-neutral-border': isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148, 163, 184, 0.24)',
    '--status-neutral-text': statusNeutralText,

    '--shadow-canvas': isLight
      ? '0 24px 60px rgba(15, 23, 18, 0.14), 0 4px 16px rgba(15, 23, 18, 0.06)'
      : '0 28px 70px rgba(0, 0, 0, 0.62)',
    '--shadow-card': isLight
      ? '0 2px 10px rgba(15, 23, 18, 0.06), 0 1px 2px rgba(15, 23, 18, 0.04)'
      : '0 4px 16px rgba(0, 0, 0, 0.24)',
    '--shadow-card-hover': isLight
      ? '0 10px 26px rgba(15, 23, 18, 0.11)'
      : '0 10px 26px rgba(0, 0, 0, 0.38)',
    '--shadow-tooltip': isLight
      ? '0 10px 28px rgba(15, 23, 18, 0.16)'
      : '0 10px 28px rgba(0, 0, 0, 0.55)',
  };

  return {
    mode,
    textContrast: Number(contrastRatio(textMain, bgCard).toFixed(2)),
    accentInkContrast: Number(contrastRatio(accentInk, accent).toFixed(2)),
    vars,
  };
}

export function sanitizeThemeSettings(raw: unknown): ThemeSettings | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (!isValidHexColor(obj.accent) || !isValidHexColor(obj.background)) {
    return null;
  }
  const presetId =
    typeof obj.presetId === 'string' && obj.presetId.trim().length > 0
      ? obj.presetId.trim()
      : 'custom';
  return {
    presetId,
    accent: obj.accent.toLowerCase(),
    background: obj.background.toLowerCase(),
  };
}

export function loadThemeSettings(
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): ThemeSettings {
  if (!storage) return DEFAULT_THEME;
  try {
    const raw = storage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeThemeSettings(parsed) ?? DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveThemeSettings(
  settings: ThemeSettings,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage write failure for theme preference
  }
}

export function applyThemeToRoot(settings: ThemeSettings): ComputedTheme {
  const computed = computeThemeTokens(settings);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.colorScheme = computed.mode;
    root.dataset.themeMode = computed.mode;
    for (const [key, value] of Object.entries(computed.vars)) {
      root.style.setProperty(key, value);
    }
  }
  return computed;
}
