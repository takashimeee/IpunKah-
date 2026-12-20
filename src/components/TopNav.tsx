import { BrandMarkIcon } from './Icons.tsx';

export type NavTab = 'overview' | 'expenses' | 'hulog' | 'log';

type TopNavProps = {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  todayIso: string;
};

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'hulog', label: 'Hulog' },
  { id: 'log', label: 'Daily Log' },
];

export function TopNav({ activeTab, onSelectTab, todayIso }: TopNavProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark">
          <BrandMarkIcon />
        </span>
        <span className="brand-name">Ipunka!</span>
      </div>

      <nav className="pill-nav" aria-label="Dashboard sections">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`pill-nav-btn animate-interactive${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="topbar-meta">
        <span className="date-chip tabular-nums" title="Local date">
          <span className="date-chip-dot" aria-hidden="true" />
          <span>{todayIso}</span>
        </span>
      </div>
    </header>
  );
}
