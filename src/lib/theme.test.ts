import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  computeThemeTokens,
  contrastRatio,
  loadThemeSettings,
  saveThemeSettings,
} from './theme.ts';

describe('theme engine & WCAG contrast', () => {
  it('defines 5 presets including default Forest', () => {
    expect(THEME_PRESETS).toHaveLength(5);
    expect(THEME_PRESETS[0].id).toBe(DEFAULT_THEME.presetId);
  });

  it('guarantees >= 4.5:1 text and accent-ink contrast on all presets', () => {
    for (const preset of THEME_PRESETS) {
      const computed = computeThemeTokens({
        presetId: preset.id,
        accent: preset.accent,
        background: preset.background,
      });
      expect(computed.textContrast).toBeGreaterThanOrEqual(4.5);
      expect(computed.accentInkContrast).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(computed.vars['--text-muted'], computed.vars['--bg-card']),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(computed.vars['--lime-deep'], computed.vars['--bg-card']),
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('handles extreme very light and very dark custom themes readably', () => {
    const veryLight = computeThemeTokens({
      presetId: 'custom',
      accent: '#fde047',
      background: '#ffffff',
    });
    expect(veryLight.mode).toBe('light');
    expect(veryLight.textContrast).toBeGreaterThanOrEqual(4.5);
    expect(veryLight.accentInkContrast).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(veryLight.vars['--lime-deep'], veryLight.vars['--bg-card']),
    ).toBeGreaterThanOrEqual(4.5);

    const veryDark = computeThemeTokens({
      presetId: 'custom',
      accent: '#111827',
      background: '#000000',
    });
    expect(veryDark.mode).toBe('dark');
    expect(veryDark.textContrast).toBeGreaterThanOrEqual(4.5);
    expect(veryDark.accentInkContrast).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(veryDark.vars['--lime-deep'], veryDark.vars['--bg-card']),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('handles mid-tone custom backgrounds while keeping contrast >= 4.5:1', () => {
    for (const bg of ['#808080', '#ff6b6b', '#4f46e5', '#f59e0b']) {
      const computed = computeThemeTokens({
        presetId: 'custom',
        accent: '#a3e635',
        background: bg,
      });
      expect(computed.textContrast).toBeGreaterThanOrEqual(4.5);
      expect(computed.accentInkContrast).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('persists and restores theme settings cleanly', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    expect(loadThemeSettings(storage)).toEqual(DEFAULT_THEME);
    const custom = { presetId: 'custom', accent: '#38bdf8', background: '#0f172a' };
    saveThemeSettings(custom, storage);
    expect(loadThemeSettings(storage)).toEqual(custom);
  });
});
