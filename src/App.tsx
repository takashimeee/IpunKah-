import { useEffect, useState } from 'react';
import { DailyBudgetForm } from './components/DailyBudgetForm.tsx';
import { DailyLog } from './components/DailyLog.tsx';
import { GoalProgressBar } from './components/GoalProgressBar.tsx';
import { GoalSection } from './components/GoalSection.tsx';
import { RecommendationCard } from './components/RecommendationCard.tsx';
import { SplitSummary } from './components/SplitSummary.tsx';
import { calculateAppState, type AppData } from './lib/calc.ts';
import { getTodayLocalISO } from './lib/money.ts';
import {
  deleteLogEntry,
  loadAppData,
  saveAppData,
  upsertLogEntry,
} from './lib/storage.ts';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const todayIso = getTodayLocalISO();
  const calc = calculateAppState(data, todayIso);

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1 className="app-title">Ipunka!</h1>
        <p className="app-subtitle">
          Split your daily pesos into needs, guilt-free spending, and savings.
        </p>
      </header>

      <DailyBudgetForm
        dailyMoney={data.dailyMoney}
        dailyNeeds={data.dailyNeeds}
        guiltFreePct={data.guiltFreePct}
        onChangeDailyMoney={(dailyMoney) => setData((prev) => ({ ...prev, dailyMoney }))}
        onChangeDailyNeeds={(dailyNeeds) => setData((prev) => ({ ...prev, dailyNeeds }))}
        onChangeGuiltFreePct={(guiltFreePct) =>
          setData((prev) => ({ ...prev, guiltFreePct }))
        }
      />

      <SplitSummary calc={calc} guiltFreePct={data.guiltFreePct} />

      <GoalSection
        goal={data.goal}
        onChangeGoal={(goal) => setData((prev) => ({ ...prev, goal }))}
      />

      <RecommendationCard calc={calc} goal={data.goal} />

      <GoalProgressBar calc={calc} goal={data.goal} />

      <DailyLog
        log={data.log}
        logTotal={calc.logTotal}
        onSaveEntry={(entry) =>
          setData((prev) => ({ ...prev, log: upsertLogEntry(prev.log, entry) }))
        }
        onDeleteEntry={(date) =>
          setData((prev) => ({ ...prev, log: deleteLogEntry(prev.log, date) }))
        }
      />
    </main>
  );
}
