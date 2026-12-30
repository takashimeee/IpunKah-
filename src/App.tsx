import { useCallback, useEffect, useRef, useState } from 'react';
import { BackupCard } from './components/BackupCard.tsx';
import {
  DailyCheckinCard,
  type IponDraftValues,
} from './components/DailyCheckinCard.tsx';
import { DailyLog } from './components/DailyLog.tsx';
import { ExpenseOverviewCard } from './components/ExpenseOverviewCard.tsx';
import { GoalConfirmModal } from './components/GoalConfirmModal.tsx';
import { GoalDayToast, type GoalToastItem } from './components/GoalDayToast.tsx';
import { GoalGaugeCard } from './components/GoalGaugeCard.tsx';
import { GoalModal } from './components/GoalModal.tsx';
import { GoalSection } from './components/GoalSection.tsx';
import { IponSummaryCard } from './components/IponSummaryCard.tsx';
import { LogDestinationModal } from './components/LogDestinationModal.tsx';
import { MyGoalsStrip } from './components/MyGoalsStrip.tsx';
import { StatusBanner } from './components/StatusBanner.tsx';
import { TopNav, type NavTab } from './components/TopNav.tsx';
import {
  GOAL_STATUS,
  calculateAppState,
  getPrimaryGoal,
  type AppData,
  type Goal,
  type LogEntry,
} from './lib/calc.ts';
import { formatCentavos, getTodayLocalISO } from './lib/money.ts';
import {
  createLogEntryId,
  deleteGoalById,
  deleteLogEntry,
  getSeenGoalToasts,
  hasUserData,
  loadAppDataWithMeta,
  loadMirrorSnapshot,
  markGoalToastsSeen,
  requestPersistentStorage,
  saveAppData,
  saveMirrorSnapshot,
  setGoalStatus,
  upsertGoal,
  upsertLogEntry,
} from './lib/storage.ts';

function createFreshDraft(guiltFreePct = 0): IponDraftValues {
  return {
    dailyMoney: 0,
    commuteSpent: 0,
    foodSpent: 0,
    dailyNeeds: 0,
    guiltFreePct,
  };
}

function draftsMatch(a: IponDraftValues, b: AppData): boolean {
  return (
    a.dailyMoney === b.dailyMoney &&
    a.commuteSpent === b.commuteSpent &&
    a.foodSpent === b.foodSpent &&
    a.dailyNeeds === b.dailyNeeds &&
    a.guiltFreePct === b.guiltFreePct
  );
}

export default function App() {
  const [todayIso] = useState(() => getTodayLocalISO());
  const [initialLoad] = useState(() => loadAppDataWithMeta(undefined, todayIso));
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [activeTab, setActiveTab] = useState<NavTab>('ipon');
  const [lastSaveOk, setLastSaveOk] = useState(true);
  const [isPersistent, setIsPersistent] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<string | null>(() =>
    initialLoad.recoveredFromBackup
      ? 'Recovered your savings data automatically from the local backup copy.'
      : null,
  );

  // Confirm-before-calculate state (peso inputs always start at ₱0)
  const [draft, setDraft] = useState<IponDraftValues>(() =>
    createFreshDraft(initialLoad.data.guiltFreePct),
  );
  const [hasConfirmed, setHasConfirmed] = useState(false);

  // Modals: Goal editor, Log destination picker, Goal Confirm review
  const [goalModalTarget, setGoalModalTarget] = useState<Goal | null | undefined>(
    undefined,
  );
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [confirmingGoal, setConfirmingGoal] = useState<Goal | null>(null);

  // Toasts: goal-day due reminders (once per day) + action/success toasts
  const [goalToasts, setGoalToasts] = useState<GoalToastItem[]>(() => {
    const seen = getSeenGoalToasts();
    const due = initialLoad.data.goals.filter(
      (goal) =>
        goal.status === GOAL_STATUS.ACTIVE &&
        goal.targetDate === todayIso &&
        seen[goal.id] !== todayIso,
    );
    if (due.length > 0) {
      markGoalToastsSeen(
        due.map((g) => g.id),
        todayIso,
      );
    }
    return due.map((goal) => ({
      id: goal.id,
      kind: 'due',
      title: goal.name.trim() || 'Untitled Goal',
    }));
  });

  const dataRef = useRef<AppData>(initialLoad.data);

  const dismissToast = useCallback((id: string) => {
    setGoalToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: GoalToastItem) => {
    setGoalToasts((prev) => [
      ...prev.filter((item) => item.id !== toast.id),
      toast,
    ]);
  }, []);

  const enqueueDueGoalToasts = useCallback(
    (goals: Goal[]) => {
      const seen = getSeenGoalToasts();
      const newlyDue = goals.filter(
        (goal) =>
          goal.status === GOAL_STATUS.ACTIVE &&
          goal.targetDate === todayIso &&
          seen[goal.id] !== todayIso,
      );
      if (newlyDue.length === 0) return;
      markGoalToastsSeen(
        newlyDue.map((g) => g.id),
        todayIso,
      );
      setGoalToasts((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const additions: GoalToastItem[] = newlyDue
          .filter((goal) => !existingIds.has(goal.id))
          .map((goal) => ({
            id: goal.id,
            kind: 'due',
            title: goal.name.trim() || 'Untitled Goal',
          }));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    },
    [todayIso],
  );

  function updateData(updater: (prev: AppData) => AppData) {
    const next = updater(dataRef.current);
    dataRef.current = next;
    const ok = saveAppData(next);
    setLastSaveOk(ok);
    setData(next);
    void saveMirrorSnapshot(next);
    enqueueDueGoalToasts(next.goals);
  }

  useEffect(() => {
    dataRef.current = data;
    saveAppData(data);
    void saveMirrorSnapshot(data);
  }, [data]);

  useEffect(() => {
    let active = true;

    if (initialLoad.source === 'default') {
      void loadMirrorSnapshot(todayIso).then((mirror) => {
        if (!active || !mirror || !hasUserData(mirror)) return;
        if (hasUserData(dataRef.current)) return;
        dataRef.current = mirror;
        setData(mirror);
        setDraft(createFreshDraft(mirror.guiltFreePct));
        setHasConfirmed(false);
        const ok = saveAppData(mirror);
        setLastSaveOk(ok);
        enqueueDueGoalToasts(mirror.goals);
        setNotice(
          'Restored your savings data automatically from browser mirror storage.',
        );
      });
    }

    void requestPersistentStorage().then((granted) => {
      if (active) setIsPersistent(granted);
    });

    const flush = () => {
      saveAppData(dataRef.current);
      void saveMirrorSnapshot(dataRef.current);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enqueueDueGoalToasts, initialLoad.source, todayIso]);

  const primaryGoal = getPrimaryGoal(data.goals);
  const calc = calculateAppState(data, todayIso, primaryGoal);
  const isStale = hasConfirmed && !draftsMatch(draft, data);
  const isConfirmedFresh = hasConfirmed && !isStale && calc.dailyMoney > 0;
  const pendingHulog = Math.max(0, calc.dailySavings);

  const handleChangeDraft = (patch: Partial<IponDraftValues>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleConfirmIpon = () => {
    if (draft.dailyMoney <= 0) return;
    updateData((prev) => ({
      ...prev,
      dailyMoney: draft.dailyMoney,
      commuteSpent: draft.commuteSpent,
      foodSpent: draft.foodSpent,
      dailyNeeds: draft.dailyNeeds,
      guiltFreePct: draft.guiltFreePct,
    }));
    setHasConfirmed(true);
  };

  const saveIponEntry = (targetGoal: Goal | null) => {
    const amount = Math.max(0, calc.dailySavings);
    const goalTitle = targetGoal
      ? targetGoal.name.trim() || 'Untitled Goal'
      : null;
    const entry: LogEntry = {
      id: createLogEntryId(),
      date: todayIso,
      amount,
      type: targetGoal ? 'goal' : 'personal',
      goalId: targetGoal ? targetGoal.id : null,
      goalTitle,
      dailyMoney: calc.dailyMoney,
      commuteSpent: calc.commuteSpent,
      foodSpent: calc.foodSpent,
      dailyNeeds: calc.dailyNeeds,
      available: calc.available,
      guiltFreePct:
        calc.available > 0
          ? Math.round((calc.guiltFree * 100) / calc.available)
          : 0,
      guiltFree: calc.guiltFree,
      recommendedHulog: amount,
      savedAt: new Date().toISOString(),
    };

    updateData((prev) => ({
      ...prev,
      log: upsertLogEntry(prev.log, entry),
    }));

    setIsLogModalOpen(false);
    setDraft(createFreshDraft(dataRef.current.guiltFreePct));
    setHasConfirmed(false);

    pushToast({
      id: `saved-${entry.id}`,
      kind: 'success',
      title: goalTitle ?? 'Personal Ipon',
      message: targetGoal
        ? `Saved ${formatCentavos(amount)} to ${goalTitle}.`
        : `Saved ${formatCentavos(amount)} to Personal Ipon.`,
    });
  };

  const handleSaveGoal = (savedGoal: Goal) => {
    updateData((prev) => ({
      ...prev,
      goals: upsertGoal(prev.goals, savedGoal),
    }));
    setGoalModalTarget(undefined);
  };

  const handleUndoGoal = (goal: Goal) => {
    updateData((prev) => ({
      ...prev,
      goals: setGoalStatus(prev.goals, goal.id, GOAL_STATUS.ACTIVE),
    }));
    dismissToast(`completed-${goal.id}`);
  };

  const handleConfirmGoal = (goal: Goal) => {
    updateData((prev) => ({
      ...prev,
      goals: setGoalStatus(prev.goals, goal.id, GOAL_STATUS.COMPLETED),
    }));
    setConfirmingGoal(null);

    const title = goal.name.trim() || 'Untitled Goal';
    pushToast({
      id: `completed-${goal.id}`,
      kind: 'success',
      title,
      message: `Completed "${title}".`,
      actionLabel: 'Undo',
      onAction: () => handleUndoGoal(goal),
    });
  };

  const handleSetBackGoal = (goal: Goal, newTargetDate: string) => {
    updateData((prev) => ({
      ...prev,
      goals: upsertGoal(prev.goals, {
        ...goal,
        targetDate: newTargetDate,
        status: GOAL_STATUS.ACTIVE,
      }),
    }));
  };

  const handleToggleHoldGoal = (goal: Goal) => {
    const nextStatus =
      goal.status === GOAL_STATUS.ON_HOLD
        ? GOAL_STATUS.ACTIVE
        : GOAL_STATUS.ON_HOLD;
    updateData((prev) => ({
      ...prev,
      goals: setGoalStatus(prev.goals, goal.id, nextStatus),
    }));
  };

  const handleDeleteGoal = (goal: Goal) => {
    // Non-destructive: keep all Goal Ipon log entries linked to this goalId with saved goalTitle
    updateData((prev) => ({
      ...prev,
      goals: deleteGoalById(prev.goals, goal.id),
    }));
  };

  const handleImportData = (restored: AppData) => {
    updateData(() => restored);
    setDraft(createFreshDraft(restored.guiltFreePct));
    setHasConfirmed(false);
  };

  const openCreateGoalModal = () => {
    setActiveTab('goal');
    setGoalModalTarget(null);
  };

  const openCreateGoalFromPicker = () => {
    setIsLogModalOpen(false);
    setGoalModalTarget(null);
  };

  return (
    <div className="page-backdrop">
      <main className="app-shell animate-shell">
        <TopNav
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          todayIso={todayIso}
        />

        {!lastSaveOk ? (
          <div className="notice-strip is-danger" role="alert">
            <span>
              Browser storage is blocked or full. Export a .docx backup in the
              Log tab to keep your data safe.
            </span>
          </div>
        ) : notice ? (
          <div className="notice-strip" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm animate-interactive"
              onClick={() => setNotice(null)}
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Keep panels mounted with `hidden` so switching tabs preserves form drafts & search */}
        <div
          className="tab-panel animate-panel"
          hidden={activeTab !== 'ipon'}
          aria-hidden={activeTab !== 'ipon'}
        >
          <div className="ipon-grid">
            <div className="ipon-main-stack">
              <IponSummaryCard
                calc={calc}
                goal={primaryGoal}
                hasConfirmed={hasConfirmed}
                isStale={isStale}
                onLogIpon={() => setIsLogModalOpen(true)}
                onAddGoal={openCreateGoalModal}
              />

              <MyGoalsStrip
                goals={data.goals}
                onOpenGoalsTab={() => setActiveTab('goal')}
                onAddGoal={openCreateGoalModal}
              />
            </div>

            <DailyCheckinCard
              calc={calc}
              draft={draft}
              hasConfirmed={hasConfirmed}
              isStale={isStale}
              onChangeDraft={handleChangeDraft}
              onConfirm={handleConfirmIpon}
            />
          </div>
        </div>

        <div
          className="tab-panel animate-panel"
          hidden={activeTab !== 'goal'}
          aria-hidden={activeTab !== 'goal'}
        >
          <div className="goal-grid">
            <div className="goal-side-stack">
              <GoalGaugeCard
                calc={calc}
                goal={primaryGoal}
                onQuickAddGoal={() => setGoalModalTarget(null)}
              />
              <StatusBanner calc={calc} goal={primaryGoal} />
            </div>

            <div className="goal-side-stack">
              <GoalSection
                goals={data.goals}
                log={data.log}
                todayIso={todayIso}
                onAddGoal={() => setGoalModalTarget(null)}
                onEditGoal={(goal) => setGoalModalTarget(goal)}
                onRequestConfirmGoal={(goal) => setConfirmingGoal(goal)}
                onUndoGoal={handleUndoGoal}
                onSetBackGoal={handleSetBackGoal}
                onToggleHold={handleToggleHoldGoal}
                onDeleteGoal={handleDeleteGoal}
              />
              <ExpenseOverviewCard calc={calc} />
            </div>
          </div>
        </div>

        <div
          className="tab-panel animate-panel"
          hidden={activeTab !== 'log'}
          aria-hidden={activeTab !== 'log'}
        >
          <div className="log-grid">
            <DailyLog
              log={data.log}
              goals={data.goals}
              todayIso={todayIso}
              confirmedCalc={isConfirmedFresh ? calc : null}
              onSaveEntry={(entry) =>
                updateData((prev) => ({
                  ...prev,
                  log: upsertLogEntry(prev.log, entry),
                }))
              }
              onDeleteEntry={(idOrDate) =>
                updateData((prev) => ({
                  ...prev,
                  log: deleteLogEntry(prev.log, idOrDate),
                }))
              }
            />

            <div className="log-side-stack">
              <BackupCard
                data={data}
                todayIso={todayIso}
                isPersistent={isPersistent}
                lastSaveOk={lastSaveOk}
                onImportData={handleImportData}
              />
            </div>
          </div>
        </div>
      </main>

      {isLogModalOpen ? (
        <LogDestinationModal
          amount={pendingHulog}
          todayIso={todayIso}
          goals={data.goals}
          onSelectPersonal={() => saveIponEntry(null)}
          onSelectGoal={(goal) => saveIponEntry(goal)}
          onCreateGoal={openCreateGoalFromPicker}
          onClose={() => setIsLogModalOpen(false)}
        />
      ) : null}

      {confirmingGoal ? (
        <GoalConfirmModal
          goal={confirmingGoal}
          log={data.log}
          onConfirm={handleConfirmGoal}
          onClose={() => setConfirmingGoal(null)}
        />
      ) : null}

      {goalModalTarget !== undefined ? (
        <GoalModal
          goal={goalModalTarget}
          todayIso={todayIso}
          onSave={handleSaveGoal}
          onClose={() => setGoalModalTarget(undefined)}
        />
      ) : null}

      <GoalDayToast toasts={goalToasts} onDismiss={dismissToast} />
    </div>
  );
}
