import { useEffect, useId, useMemo, useState } from 'react';
import {
  CHALLENGE_MAX_BOX_PESOS,
  CHALLENGE_PAGE_SIZE,
  countBoxesForPair,
  getChallengeProgress,
  getChallengeRecommendations,
  suggestBoxesForHulog,
  type ChallengeBox,
  type IponChallenge,
} from '../lib/challenge.ts';
import { formatCentavos } from '../lib/money.ts';
import { CheckIcon, CloseIcon, UndoIcon } from './Icons.tsx';

type IponChallengeCardProps = {
  challenge: IponChallenge | null;
  usualHulog: number;
  suggestionHulog: number; // today's confirmed hulog if available, else usualHulog
  todayIso: string;
  onStartChallenge: (targetCentavos: number, maxBoxPesos: number) => void;
  onCrossBox: (box: ChallengeBox) => void;
  onUndoBox: (box: ChallengeBox) => void;
  onResetChallenge: () => void;
};

export function IponChallengeCard({
  challenge,
  usualHulog,
  suggestionHulog,
  todayIso,
  onStartChallenge,
  onCrossBox,
  onUndoBox,
  onResetChallenge,
}: IponChallengeCardProps) {
  const headingId = useId();
  const confirmHeadingId = useId();

  const recs = useMemo(
    () => getChallengeRecommendations(usualHulog),
    [usualHulog],
  );
  const [selectedTarget, setSelectedTarget] = useState<number>(
    recs.recommendedTarget,
  );
  const [maxBoxPesos, setMaxBoxPesos] = useState<number>(100);
  const [page, setPage] = useState(0);
  const [confirmBox, setConfirmBox] = useState<ChallengeBox | null>(null);

  useEffect(() => {
    if (!confirmBox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmBox(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmBox]);

  const previewBoxCount = useMemo(
    () => countBoxesForPair(selectedTarget, maxBoxPesos),
    [selectedTarget, maxBoxPesos],
  );

  const activeProgress = useMemo(
    () => (challenge ? getChallengeProgress(challenge) : null),
    [challenge],
  );

  const suggestedIds = useMemo(() => {
    if (!challenge || activeProgress?.isComplete) return new Set<number>();
    return new Set(suggestBoxesForHulog(challenge.boxes, suggestionHulog));
  }, [challenge, activeProgress?.isComplete, suggestionHulog]);

  const suggestedSummary = useMemo(() => {
    if (!challenge || suggestedIds.size === 0) return null;
    const boxes = challenge.boxes.filter((b) => suggestedIds.has(b.id));
    const total = boxes.reduce((s, b) => s + b.amount, 0);
    const parts = boxes
      .sort((a, b) => b.amount - a.amount)
      .map((b) => `₱${(b.amount / 100).toLocaleString('en-US')}`);
    return { total, text: parts.join(' + ') };
  }, [challenge, suggestedIds]);

  // Setup screen when no active challenge
  if (!challenge || !activeProgress) {
    return (
      <section className="card animate-card" aria-labelledby={headingId}>
        <div className="card-header">
          <div className="card-header-stack">
            <h2 id={headingId} className="card-title">
              Ipon Challenge
            </h2>
            <p className="card-subtitle tabular-nums">
              One active challenge at a time. Based on your usual hulog of{' '}
              <strong>{formatCentavos(usualHulog)}/day</strong>.
            </p>
          </div>
        </div>

        <div className="challenge-target-grid" role="radiogroup" aria-label="Challenge target">
          {recs.cards.map((card) => {
            const isSelected = selectedTarget === card.target;
            return (
              <button
                key={card.target}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`challenge-target-card animate-interactive${isSelected ? ' is-selected' : ''}`}
                onClick={() => setSelectedTarget(card.target)}
              >
                {card.isRecommended ? (
                  <span className="status-pill is-lime challenge-rec-pill">
                    Recommended for you
                  </span>
                ) : null}
                <strong className="challenge-target-amt tabular-nums">
                  {formatCentavos(card.target)}
                </strong>
                <span className="challenge-target-meta tabular-nums">
                  {formatCentavos(card.dailyAmount)}/day · {card.days}{' '}
                  {card.days === 1 ? 'day' : 'days'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="challenge-box-picker">
          <div className="challenge-box-picker-head">
            <span className="field-label">Highest box value</span>
            <span className="field-hint tabular-nums">
              <strong>{previewBoxCount.toLocaleString('en-US')}</strong>{' '}
              {previewBoxCount === 1 ? 'box' : 'boxes'} total
            </span>
          </div>
          <div className="challenge-denom-row" role="radiogroup" aria-label="Highest box value">
            {CHALLENGE_MAX_BOX_PESOS.map((denom) => {
              const isSelected = maxBoxPesos === denom;
              return (
                <button
                  key={denom}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`challenge-denom-btn tabular-nums animate-interactive${
                    isSelected ? ' is-selected' : ''
                  }`}
                  onClick={() => setMaxBoxPesos(denom)}
                >
                  ₱{denom}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary animate-interactive"
          onClick={() => {
            setPage(0);
            onStartChallenge(selectedTarget, maxBoxPesos);
          }}
        >
          Start {formatCentavos(selectedTarget)} Challenge ({previewBoxCount}{' '}
          {previewBoxCount === 1 ? 'box' : 'boxes'})
        </button>
      </section>
    );
  }

  const totalPages = Math.max(
    1,
    Math.ceil(challenge.boxes.length / CHALLENGE_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages - 1);
  const startIdx = safePage * CHALLENGE_PAGE_SIZE;
  const pageBoxes = challenge.boxes.slice(
    startIdx,
    startIdx + CHALLENGE_PAGE_SIZE,
  );

  return (
    <section className="card animate-card" aria-labelledby={headingId}>
      <div className="card-header">
        <div className="card-header-stack">
          <h2 id={headingId} className="card-title tabular-nums">
            Ipon Challenge · {formatCentavos(challenge.target)}
          </h2>
          <p className="card-subtitle tabular-nums">
            {activeProgress.crossedCount} / {activeProgress.totalCount} boxes
            crossed · Max box ₱{challenge.maxBoxPesos}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm animate-interactive"
          onClick={onResetChallenge}
        >
          {activeProgress.isComplete ? 'New challenge' : 'Change'}
        </button>
      </div>

      <div className="challenge-progress-block">
        <div className="progress-track" aria-hidden="true">
          <div
            className="progress-fill animate-progress-fill"
            style={{ width: `${activeProgress.pct}%` }}
          />
        </div>
        <div className="challenge-progress-stats tabular-nums">
          <span>
            Saved: <strong>{formatCentavos(activeProgress.saved)}</strong>
          </span>
          <span>
            Left: <strong>{formatCentavos(activeProgress.left)}</strong> (
            {activeProgress.pct}%)
          </span>
        </div>
      </div>

      {activeProgress.isComplete ? (
        <div className="challenge-complete-banner" role="status">
          <strong>Congratulations! Challenge completed!</strong>
          <p>
            You saved {formatCentavos(challenge.target)} box by box. Ready for a
            new Ipon Challenge?
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm animate-interactive"
            onClick={onResetChallenge}
          >
            Start a new challenge
          </button>
        </div>
      ) : (
        <>
          {suggestedSummary ? (
            <div className="challenge-suggest-banner tabular-nums" role="status">
              <span>
                Suggested for {formatCentavos(suggestionHulog)}:{' '}
                <strong>{suggestedSummary.text}</strong> (
                {formatCentavos(suggestedSummary.total)})
              </span>
            </div>
          ) : null}

          <div
            className="challenge-grid"
            role="list"
            aria-label="Ipon challenge boxes"
          >
            {pageBoxes.map((box) => {
              const isCrossed = box.crossedAt !== null;
              const isCrossedToday = box.crossedAt === todayIso;
              const isSuggested = !isCrossed && suggestedIds.has(box.id);
              const labelPesos = `₱${(box.amount / 100).toLocaleString('en-US')}`;

              return (
                <button
                  key={box.id}
                  type="button"
                  role="listitem"
                  disabled={isCrossed && !isCrossedToday}
                  className={`challenge-box-btn tabular-nums animate-interactive${
                    isCrossed ? ' is-crossed' : ''
                  }${isCrossedToday ? ' is-today' : ''}${
                    isSuggested ? ' is-suggested' : ''
                  }`}
                  aria-label={
                    isCrossedToday
                      ? `${labelPesos} crossed today. Tap to undo.`
                      : isCrossed
                        ? `${labelPesos} crossed on ${box.crossedAt}`
                        : `${labelPesos}${isSuggested ? ' (suggested)' : ''}. Tap to cross off.`
                  }
                  onClick={() => setConfirmBox(box)}
                >
                  <span className="challenge-box-amt">{labelPesos}</span>
                  {isCrossed ? (
                    <span className="challenge-box-badge" aria-hidden="true">
                      <CheckIcon />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="challenge-pagination">
              <button
                type="button"
                className="btn btn-ghost btn-sm animate-interactive"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Prev
              </button>
              <span className="field-hint tabular-nums">
                Page {safePage + 1} of {totalPages} ({startIdx + 1}–
                {Math.min(startIdx + CHALLENGE_PAGE_SIZE, challenge.boxes.length)}{' '}
                of {challenge.boxes.length})
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm animate-interactive"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}

      {confirmBox ? (
        <div
          className="modal-backdrop animate-panel"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmBox(null);
          }}
        >
          <div
            className="modal-dialog modal-dialog-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={confirmHeadingId}
          >
            <div className="modal-header">
              <div>
                <h2 id={confirmHeadingId} className="modal-title tabular-nums">
                  {confirmBox.crossedAt === todayIso
                    ? `Undo ${formatCentavos(confirmBox.amount)} box?`
                    : `Save ${formatCentavos(confirmBox.amount)}?`}
                </h2>
                <p className="card-subtitle">
                  {confirmBox.crossedAt === todayIso
                    ? 'This will uncross the box and remove today’s challenge log entry.'
                    : `Cross off this box and log ${formatCentavos(confirmBox.amount)} to Challenge for today (${todayIso}).`}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn animate-interactive"
                aria-label="Close"
                onClick={() => setConfirmBox(null)}
              >
                <CloseIcon />
              </button>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost animate-interactive"
                onClick={() => setConfirmBox(null)}
              >
                Cancel
              </button>
              {confirmBox.crossedAt === todayIso ? (
                <button
                  type="button"
                  className="btn btn-danger-solid animate-interactive"
                  onClick={() => {
                    onUndoBox(confirmBox);
                    setConfirmBox(null);
                  }}
                >
                  <UndoIcon />
                  Undo
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary animate-interactive"
                  onClick={() => {
                    onCrossBox(confirmBox);
                    setConfirmBox(null);
                  }}
                >
                  <CheckIcon />
                  Confirm save
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
