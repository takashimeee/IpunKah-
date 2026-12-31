import ipunkaLogo from '../assets/IpunkaLogo.png';
import type { ThemeSettings } from '../lib/theme.ts';
import { IponIcon, LogIcon, TargetIcon } from './Icons.tsx';
import { ThemePickerPopover } from './ThemePickerPopover.tsx';

export type NavTab = 'ipon' | 'goal' | 'log';

type TopNavProps = {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeSettings;
  onChangeTheme: (next: ThemeSettings) => void;
};

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'ipon', label: 'Ipon', icon: <IponIcon /> },
  { id: 'goal', label: 'Goal', icon: <TargetIcon /> },
  { id: 'log', label: 'Log', icon: <LogIcon /> },
];

export function TopNav({
  activeTab,
  onSelectTab,
  theme,
  onChangeTheme,
}: TopNavProps) {
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <img
              src={ipunkaLogo}
              alt="Ipunka! logo"
              className="brand-logo"
            />
          </span>
          <div className="brand-copy">
            <span className="brand-name">Ipunka!</span>
            <span className="brand-motto">A saved peso is considered ipon</span>
          </div>
        </div>

        <nav className="desktop-nav" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`desktop-nav-btn animate-interactive${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="topbar-meta">
          <ThemePickerPopover theme={theme} onChangeTheme={onChangeTheme} />
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-btn animate-interactive${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
