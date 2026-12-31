import { useCallback, useEffect, useRef, useState } from 'react';
import { AlkansyaCard } from './components/AlkansyaCard.tsx';
import { BackupCard } from './components/BackupCard.tsx';
import {
  DailyCheckinCard,
  type IponDraftValues,
} from './components/DailyCheckinCard.tsx';
import { DailyLog } from './components/DailyLog.tsx';
import { GoalConfirmModal } from './components/GoalConfirmModal.tsx';
import { GoalDayToast, type GoalToastItem } from './components/GoalDayToast.tsx';
import { GoalGaugeCard } from './components/GoalGaugeCard.tsx';
import { GoalModal } from './components/GoalModal.tsx';
import { GoalSection } from './components/GoalSection.tsx';
import { IponChallengeCard } from './components/IponChallengeCard.tsx';
import { IponSummaryCard } from './components/IponSummaryCard.tsx';
import { LogDestinationModal } from './components/LogDestinationModal.tsx';
import { MyGoalsStrip } from './components/MyGoalsStrip.tsx';
import { StatusBanner } from './components/StatusBanner.tsx';
import { TopNav, type NavTab } from './components/TopNav.tsx';
import {
  GOAL_STATUS,
  calculateAppState,
  getPrimaryGoal,
  getUsualHulog,
  type AppData,
  type CategoryAmounts,
  type Goal,
  type GuiltFreeMode,
  type LogEntry,
} from './lib/calc.ts';
import {
  DEFAULT_SELECTED_CATEGORIES,
  type CategoryId,
} from './lib/categories.ts';
import {
  buildChallengeGrid,
  getChallengeProgress,
  type ChallengeBox,
} from './lib/challenge.ts';
import {
  BAWI_START_CENTAVOS,
  computeChallengeStreak,
  computeDailyStreak,
} from './lib/streaks.ts';
import { formatCentavos, today } from './lib/money.ts';
import {
  applyThemeToRoot,
  loadThemeSettings,
  saveThemeSettings,
  type ThemeSettings,
} from './lib/theme.ts';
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

function createFreshDraft(
  guiltFreePct = 0,
  guiltFreeMode: GuiltFreeMode = 'pct',
): IponDraftValues {
  return {
    dailyMoney: 0,
    categoryAmounts: {},
    guiltFreeMode,
    guiltFreePct,
    guiltFreeAmount: 0,
  };
}

function categoryMapsMatch(
  a: CategoryAmounts,
  b: CategoryAmounts,
  keys: readonly CategoryId[],
): boolean {
  for (const key of keys) {
    if ((a[key] ?? 0) !== (b[key] ?? 0)) return false;
  }
  return true;
}

function draftsMatch(
  a: IponDraftValues,
  b: AppData,
  selectedCategories: readonly CategoryId[],
): boolean {
  const bMap: CategoryAmounts = b.categoryAmounts ?? {
    commute: b.commuteSpent,
    food: b.foodSpent,
    other: b.dailyNeeds,
  };
  const bMode: GuiltFreeMode = b.guiltFreeMode === 'peso' ? 'peso' : 'pct';
  if (a.dailyMoney !== b.dailyMoney) return false;
  if (!categoryMapsMatch(a.categoryAmounts, bMap, selectedCategories)) return false;
  if (a.guiltFreeMode !== bMode) return false;
  if (a.guiltFreeMode === 'peso') {
    return a.guiltFreeAmount === (b.guiltFreeAmount ?? 0);
  }
  return a.guiltFreePct === b.guiltFreePct;
}

export default function App() {
  const [todayIso] = useState(() => today());
  const [initialLoad] = useState(() => loadAppDataWithMeta(undefined, todayIso));
  const [data, setData] = useState<AppData>(initialLoad.data);
  const [theme, setTheme] = useState<ThemeSettings>(() =>
    initialLoad.data.theme ?? loadThemeSettings(),
  );
  const [activeTab, setActiveTab] = useState<NavTab>('ipon');
  const [lastSaveOk, setLastSaveOk] = useState(true);
  const [isPersistent, setIsPersistent] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<string | null>(() =>
    initialLoad.recoveredFromBackup
      ? 'Recovered your savings data automatically from the local backup copy.'
      : null,
  );

  // Confirm-before-calculate state (peso inputs always start at ₱0)
  const [selectedCategories, setSelectedCategories] = useState<CategoryId[]>(
    () =>
      initialLoad.data.selectedCategories !== undefined
        ? [...initialLoad.data.selectedCategories]
        : [...DEFAULT_SELECTED_CATEGORIES],
  );
  const [draft, setDraft] = useState<IponDraftValues>(() =>
    createFreshDraft(
      initialLoad.data.guiltFreePct,
      initialLoad.data.guiltFreeMode ?? 'pct',
    ),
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
    applyThemeToRoot(theme);
    saveThemeSettings(theme);
  }, [theme]);

  const handleChangeTheme = (nextTheme: ThemeSettings) => {
    setTheme(nextTheme);
    applyThemeToRoot(nextTheme);
    saveThemeSettings(nextTheme);
    updateData((prev) => ({ ...prev, theme: nextTheme }));
  };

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
  const usualHulog = getUsualHulog(data.log, todayIso);
  const isStale = hasConfirmed && !draftsMatch(draft, data, selectedCategories);
  const isConfirmedFresh = hasConfirmed && !isStale && calc.dailyMoney > 0;
  const pendingHulog = Math.max(0, calc.dailySavings);
  const suggestionHulog = isConfirmedFresh && pendingHulog > 0 ? pendingHulog : usualHulog;
  const dailyStreak = computeDailyStreak(
    data.log,
    todayIso,
    isConfirmedFresh ? pendingHulog : usualHulog,
    isConfirmedFresh ? calc.available : undefined,
  );
  const challengeStreak = computeChallengeStreak(data.log, todayIso);

  const handleChangeDraft = (patch: Partial<IponDraftValues>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleAddCategory = (id: CategoryId) => {
    setSelectedCategories((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      updateData((d) => ({ ...d, selectedCategories: next }));
      return next;
    });
    setDraft((prev) => ({
      ...prev,
      categoryAmounts: { ...prev.categoryAmounts, [id]: 0 },
    }));
  };

  const handleRemoveCategory = (id: CategoryId) => {
    setSelectedCategories((prev) => {
      const next = prev.filter((item) => item !== id);
      updateData((d) => ({ ...d, selectedCategories: next }));
      return next;
    });
    setDraft((prev) => {
      const nextMap = { ...prev.categoryAmounts };
      delete nextMap[id];
      return { ...prev, categoryAmounts: nextMap };
    });
  };

  const handleConfirmIpon = () => {
    if (draft.dailyMoney <= 0) return;
    const cleanedMap: CategoryAmounts = {};
    for (const id of selectedCategories) {
      cleanedMap[id] = Math.max(0, Math.round(draft.categoryAmounts[id] ?? 0));
    }
    updateData((prev) => ({
      ...prev,
      dailyMoney: draft.dailyMoney,
      selectedCategories,
      categoryAmounts: cleanedMap,
      commuteSpent: cleanedMap.commute ?? 0,
      foodSpent: cleanedMap.food ?? 0,
      dailyNeeds: 0,
      guiltFreeMode: draft.guiltFreeMode,
      guiltFreePct: draft.guiltFreePct,
      guiltFreeAmount: draft.guiltFreeAmount,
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
      categoryAmounts: { ...calc.categoryAmounts },
      available: calc.available,
      guiltFreeMode: data.guiltFreeMode ?? 'pct',
      guiltFreePct:
        calc.available > 0
          ? Math.round((calc.guiltFree * 100) / calc.available)
          : 0,
      guiltFree: calc.guiltFree,
      recommendedHulog: amount,
      savedAt: new Date().toISOString(),
    };

    const prevDailyCount = dataRef.current.log.length;
    const prevGoalCount = targetGoal
      ? dataRef.current.log.filter(
          (item) => item.type === 'goal' && item.goalId === targetGoal.id,
        ).length
      : 1;

    updateData((prev) => ({
      ...prev,
      log: upsertLogEntry(prev.log, entry),
    }));

    setIsLogModalOpen(false);
    setDraft(
      createFreshDraft(
        dataRef.current.guiltFreePct,
        dataRef.current.guiltFreeMode ?? 'pct',
      ),
    );
    setHasConfirmed(false);

    if (prevDailyCount === 0 || (targetGoal && prevGoalCount === 0)) {
      pushToast({
        id: `streak-start-${entry.id}`,
        kind: 'success',
        title: 'Alkansya Streak',
        message: 'Nasimulan mo na ang streak mo!',
      });
    } else {
      pushToast({
        id: `saved-${entry.id}`,
        kind: 'success',
        title: goalTitle ?? 'Personal Ipon',
        message: targetGoal
          ? `Saved ${formatCentavos(amount)} to ${goalTitle}.`
          : `Saved ${formatCentavos(amount)} to Personal Ipon.`,
      });
    }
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

  const handleHoldGoalToday = (goal: Goal) => {
    const held = goal.heldDates ?? [];
    const alreadyHeldToday = held.includes(todayIso);
    const nextHeld = alreadyHeldToday
      ? held.filter((d) => d !== todayIso)
      : [...held, todayIso].sort();
    const nextStatus =
      goal.status === GOAL_STATUS.ON_HOLD
        ? GOAL_STATUS.ACTIVE
        : goal.status;
    updateData((prev) => ({
      ...prev,
      goals: upsertGoal(prev.goals, {
        ...goal,
        status: nextStatus,
        heldDates: nextHeld,
      }),
    }));
  };

  const handleStartChallenge = (targetCentavos: number, maxBoxPesos: number) => {
    const nextChallenge = buildChallengeGrid(targetCentavos, maxBoxPesos, todayIso);
    updateData((prev) => ({
      ...prev,
      challenge: nextChallenge,
    }));
  };

  const handleCrossChallengeBox = (box: ChallengeBox) => {
    const prevChallengeCount = dataRef.current.log.filter(
      (item) => item.type === 'challenge' && item.isBawi !== true,
    ).length;
    const entryId = createLogEntryId();
    const entry: LogEntry = {
      id: entryId,
      date: todayIso,
      amount: box.amount,
      type: 'challenge',
      goalId: null,
      goalTitle: null,
      challengeBoxId: box.id,
      savedAt: new Date().toISOString(),
    };
    updateData((prev) => {
      if (!prev.challenge) return prev;
      const nextBoxes = prev.challenge.boxes.map((b) =>
        b.id === box.id ? { ...b, crossedAt: todayIso, logEntryId: entryId } : b,
      );
      const nextChallenge = { ...prev.challenge, boxes: nextBoxes };
      const progress = getChallengeProgress(nextChallenge);
      return {
        ...prev,
        challenge: {
          ...nextChallenge,
          completedAt: progress.isComplete ? todayIso : null,
        },
        log: upsertLogEntry(prev.log, entry),
      };
    });
    pushToast({
      id: `challenge-${entryId}`,
      kind: 'success',
      title: 'Ipon Challenge',
      message:
        prevChallengeCount === 0
          ? 'Nasimulan mo na ang streak mo!'
          : `Crossed off ${formatCentavos(box.amount)}!`,
    });
  };

  const handlePayChallengeBawi = () => {
    const entryId = createLogEntryId();
    const entry: LogEntry = {
      id: entryId,
      date: todayIso,
      amount: BAWI_START_CENTAVOS,
      type: 'challenge',
      goalId: null,
      goalTitle: null,
      isBawi: true,
      savedAt: new Date().toISOString(),
    };
    updateData((prev) => ({
      ...prev,
      log: upsertLogEntry(prev.log, entry),
    }));
    pushToast({
      id: `challenge-bawi-${entryId}`,
      kind: 'success',
      title: 'Bawi Box',
      message: `Saved bonus ${formatCentavos(BAWI_START_CENTAVOS)} Bawi box!`,
    });
  };

  const handleUndoChallengeBawi = () => {
    updateData((prev) => {
      const target = prev.log.find(
        (item) =>
          item.type === 'challenge' &&
          item.isBawi === true &&
          item.date === todayIso,
      );
      if (!target || !target.id) return prev;
      return {
        ...prev,
        log: deleteLogEntry(prev.log, target.id),
      };
    });
  };

  const handleUndoChallengeBox = (box: ChallengeBox) => {
    if (box.crossedAt !== todayIso) return;
    updateData((prev) => {
      if (!prev.challenge) return prev;
      const nextBoxes = prev.challenge.boxes.map((b) =>
        b.id === box.id ? { ...b, crossedAt: null, logEntryId: null } : b,
      );
      const nextLog = box.logEntryId
        ? deleteLogEntry(prev.log, box.logEntryId)
        : prev.log;
      return {
        ...prev,
        challenge: { ...prev.challenge, completedAt: null, boxes: nextBoxes },
        log: nextLog,
      };
    });
  };

  const handleResetChallenge = () => {
    updateData((prev) => ({
      ...prev,
      challenge: null,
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
    if (restored.theme) {
      setTheme(restored.theme);
      applyThemeToRoot(restored.theme);
      saveThemeSettings(restored.theme);
    }
    setSelectedCategories(
      restored.selectedCategories !== undefined
        ? [...restored.selectedCategories]
        : [...DEFAULT_SELECTED_CATEGORIES],
    );
    setDraft(
      createFreshDraft(restored.guiltFreePct, restored.guiltFreeMode ?? 'pct'),
    );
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
          theme={theme}
          onChangeTheme={handleChangeTheme}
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

              <AlkansyaCard
                title="Daily Streak"
                state={dailyStreak}
              />
            </div>

            <DailyCheckinCard
              calc={calc}
              draft={draft}
              selectedCategories={selectedCategories}
              hasConfirmed={hasConfirmed}
              isStale={isStale}
              onChangeDraft={handleChangeDraft}
              onAddCategory={handleAddCategory}
              onRemoveCategory={handleRemoveCategory}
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
              <StatusBanner calc={calc} goal={primaryGoal} usualHulog={usualHulog} />
            </div>

            <div className="goal-side-stack">
              <GoalSection
                goals={data.goals}
                log={data.log}
                todayIso={todayIso}
                usualHulog={usualHulog}
                onAddGoal={() => setGoalModalTarget(null)}
                onEditGoal={(goal) => setGoalModalTarget(goal)}
                onRequestConfirmGoal={(goal) => setConfirmingGoal(goal)}
                onUndoGoal={handleUndoGoal}
                onSetBackGoal={handleSetBackGoal}
                onHoldToday={handleHoldGoalToday}
                onDeleteGoal={handleDeleteGoal}
              />
              <IponChallengeCard
                challenge={data.challenge ?? null}
                usualHulog={usualHulog}
                suggestionHulog={suggestionHulog}
                todayIso={todayIso}
                onStartChallenge={handleStartChallenge}
                onCrossBox={handleCrossChallengeBox}
                onUndoBox={handleUndoChallengeBox}
                onResetChallenge={handleResetChallenge}
              />
              {data.challenge ? (
                <AlkansyaCard
                  title="Challenge Streak"
                  state={challengeStreak}
                  compact
                  onPayChallengeBawi={handlePayChallengeBawi}
                  onUndoChallengeBawi={handleUndoChallengeBawi}
                />
              ) : null}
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
