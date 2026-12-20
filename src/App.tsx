import { useEffect, useState } from 'react';
import { DailyLog } from './components/DailyLog.tsx';
import { ExpenseOverviewCard } from './components/ExpenseOverviewCard.tsx';
import { GoalGaugeCard } from './components/GoalGaugeCard.tsx';
import { GoalSection } from './components/GoalSection.tsx';
import { PlusIcon } from './components/Icons.tsx';
import { KpiRow } from './components/KpiRow.tsx';
import { MoneyComputationCard } from './components/MoneyComputationCard.tsx';
import { RecommendedHulogCard } from './components/RecommendedHulogCard.tsx';
import { TopNav, type NavTab } from './components/TopNav.tsx';
import { calculateAppState, type AppData } from './lib/calc.ts';
import { getTodayLocalISO } from './lib/money.ts';
import {
  DEFAULT_GOAL,
  deleteLogEntry,
  loadAppData,
  saveAppData,
  upsertLogEntry,
} from './lib/storage.ts';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<NavTab>('overview');

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const todayIso = getTodayLocalISO();
  const calc = calculateAppState(data, todayIso);

  const handleQuickAddGoal = () => {
    setData((prev) => ({ ...prev, goal: prev.goal ?? DEFAULT_GOAL }));
  };

  return (
    <div className="page-backdrop">
      <main className="app-shell animate-shell">
        <TopNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          todayIso={todayIso}
        />

        <section className="hero-row" aria-label="Welcome">
          <div className="hero-copy">
            <h1 className="app-title">Welcome to Ipunka!</h1>
            <p className="app-subtitle">
              Track your daily money, commute &amp; food expenses, and recommended hulog for your piggy bank.
            </p>
          </div>
          <div className="hero-actions">
            {data.goal === null ? (
              <button
                type="button"
                className="btn btn-primary animate-interactive"
                onClick={handleQuickAddGoal}
              >
                <PlusIcon />
                Add goal
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline animate-interactive"
                onClick={() => setActiveTab('log')}
              >
                Log today&apos;s hulog
              </button>
            )}
          </div>
        </section>

        <div key={activeTab} className="animate-panel" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {activeTab === 'overview' ? (
            <>
              <div className="bento-top">
                <KpiRow calc={calc} />
                <MoneyComputationCard
                  calc={calc}
                  onChangeDailyMoney={(dailyMoney) =>
                    setData((prev) => ({ ...prev, dailyMoney }))
                  }
                  onChangeCommuteSpent={(commuteSpent) =>
                    setData((prev) => ({ ...prev, commuteSpent }))
                  }
                  onChangeFoodSpent={(foodSpent) =>
                    setData((prev) => ({ ...prev, foodSpent }))
                  }
                />
                <GoalGaugeCard
                  calc={calc}
                  goal={data.goal}
                  onQuickAddGoal={handleQuickAddGoal}
                />
              </div>

              <div className="bento-mid">
                <RecommendedHulogCard
                  calc={calc}
                  goal={data.goal}
                  guiltFreePct={data.guiltFreePct}
                  onChangeDailyNeeds={(dailyNeeds) =>
                    setData((prev) => ({ ...prev, dailyNeeds }))
                  }
                  onChangeGuiltFreePct={(guiltFreePct) =>
                    setData((prev) => ({ ...prev, guiltFreePct }))
                  }
                />
                <ExpenseOverviewCard calc={calc} />
              </div>

              <div className="bento-bottom">
                <GoalSection
                  goal={data.goal}
                  calc={calc}
                  onChangeGoal={(goal) => setData((prev) => ({ ...prev, goal }))}
                />
                <DailyLog
                  log={data.log}
                  logTotal={calc.logTotal}
                  todayIso={todayIso}
                  onSaveEntry={(entry) =>
                    setData((prev) => ({
                      ...prev,
                      log: upsertLogEntry(prev.log, entry),
                    }))
                  }
                  onDeleteEntry={(date) =>
                    setData((prev) => ({
                      ...prev,
                      log: deleteLogEntry(prev.log, date),
                    }))
                  }
                />
              </div>
            </>
          ) : null}

          {activeTab === 'expenses' ? (
            <>
              <KpiRow calc={calc} />
              <div className="bento-mid">
                <MoneyComputationCard
                  calc={calc}
                  onChangeDailyMoney={(dailyMoney) =>
                    setData((prev) => ({ ...prev, dailyMoney }))
                  }
                  onChangeCommuteSpent={(commuteSpent) =>
                    setData((prev) => ({ ...prev, commuteSpent }))
                  }
                  onChangeFoodSpent={(foodSpent) =>
                    setData((prev) => ({ ...prev, foodSpent }))
                  }
                />
                <ExpenseOverviewCard calc={calc} />
              </div>
            </>
          ) : null}

          {activeTab === 'hulog' ? (
            <>
              <div className="bento-mid">
                <RecommendedHulogCard
                  calc={calc}
                  goal={data.goal}
                  guiltFreePct={data.guiltFreePct}
                  onChangeDailyNeeds={(dailyNeeds) =>
                    setData((prev) => ({ ...prev, dailyNeeds }))
                  }
                  onChangeGuiltFreePct={(guiltFreePct) =>
                    setData((prev) => ({ ...prev, guiltFreePct }))
                  }
                />
                <GoalGaugeCard
                  calc={calc}
                  goal={data.goal}
                  onQuickAddGoal={handleQuickAddGoal}
                />
              </div>
              <GoalSection
                goal={data.goal}
                calc={calc}
                onChangeGoal={(goal) => setData((prev) => ({ ...prev, goal }))}
              />
            </>
          ) : null}

          {activeTab === 'log' ? (
            <div className="bento-bottom">
              <GoalGaugeCard
                calc={calc}
                goal={data.goal}
                onQuickAddGoal={handleQuickAddGoal}
              />
              <DailyLog
                log={data.log}
                logTotal={calc.logTotal}
                todayIso={todayIso}
                onSaveEntry={(entry) =>
                  setData((prev) => ({
                    ...prev,
                    log: upsertLogEntry(prev.log, entry),
                  }))
                }
                onDeleteEntry={(date) =>
                  setData((prev) => ({
                    ...prev,
                    log: deleteLogEntry(prev.log, date),
                  }))
                }
              />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
