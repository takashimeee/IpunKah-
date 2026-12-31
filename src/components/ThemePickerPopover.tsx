import { useEffect, useId, useRef, useState } from 'react';
import {
  DEFAULT_THEME,
  THEME_PRESETS,
  computeThemeTokens,
  type ThemeSettings,
} from '../lib/theme.ts';
import { CheckIcon, PaletteIcon, ResetIcon } from './Icons.tsx';

type ThemePickerPopoverProps = {
  theme: ThemeSettings;
  onChangeTheme: (next: ThemeSettings) => void;
};

export function ThemePickerPopover({
  theme,
  onChangeTheme,
}: ThemePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const accentId = useId();
  const bgId = useId();

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const computed = computeThemeTokens(theme);

  return (
    <div className="theme-picker-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-btn theme-trigger-btn animate-interactive"
        aria-label="Theme & colors"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Theme & colors"
        onClick={() => setOpen((prev) => !prev)}
      >
        <PaletteIcon />
      </button>

      {open ? (
        <div
          className="theme-popover animate-tooltip"
          role="dialog"
          aria-label="Customize theme"
        >
          <div className="theme-popover-head">
            <span className="theme-popover-title">Theme</span>
            <span className="theme-contrast-badge tabular-nums">
              {computed.textContrast}:1 {computed.mode}
            </span>
          </div>

          <div className="theme-swatch-grid" role="group" aria-label="Theme presets">
            {THEME_PRESETS.map((preset) => {
              const isSelected = theme.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`theme-swatch-btn animate-interactive${isSelected ? ' is-selected' : ''}`}
                  aria-pressed={isSelected}
                  aria-label={`${preset.label} preset`}
                  title={preset.label}
                  onClick={() =>
                    onChangeTheme({
                      presetId: preset.id,
                      accent: preset.accent,
                      background: preset.background,
                    })
                  }
                >
                  <span
                    className="theme-swatch-preview"
                    style={{ background: preset.background }}
                    aria-hidden="true"
                  >
                    <span
                      className="theme-swatch-dot"
                      style={{ background: preset.accent }}
                    />
                    {isSelected ? (
                      <span className="theme-swatch-check">
                        <CheckIcon />
                      </span>
                    ) : null}
                  </span>
                  <span className="theme-swatch-label">{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="theme-custom-section">
            <label className="theme-color-row" htmlFor={accentId}>
              <span>Accent color</span>
              <span className="theme-color-control">
                <span className="theme-hex tabular-nums">{theme.accent}</span>
                <input
                  id={accentId}
                  type="color"
                  className="theme-color-input"
                  value={theme.accent}
                  onChange={(e) =>
                    onChangeTheme({
                      ...theme,
                      presetId: 'custom',
                      accent: e.target.value.toLowerCase(),
                    })
                  }
                />
              </span>
            </label>

            <label className="theme-color-row" htmlFor={bgId}>
              <span>Background color</span>
              <span className="theme-color-control">
                <span className="theme-hex tabular-nums">{theme.background}</span>
                <input
                  id={bgId}
                  type="color"
                  className="theme-color-input"
                  value={theme.background}
                  onChange={(e) =>
                    onChangeTheme({
                      ...theme,
                      presetId: 'custom',
                      background: e.target.value.toLowerCase(),
                    })
                  }
                />
              </span>
            </label>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm theme-reset-btn animate-interactive"
            onClick={() => onChangeTheme(DEFAULT_THEME)}
          >
            <ResetIcon />
            <span>Reset to default</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
