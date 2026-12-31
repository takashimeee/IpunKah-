import { useEffect, useState } from 'react';
import { formatCentavos } from '../lib/money.ts';
import {
  BAWI_START_CENTAVOS,
  SHIELD_MAX,
  type StampKind,
  type StreakState,
} from '../lib/streaks.ts';

type AlkansyaCardProps = {
  title: string;
  state: StreakState;
  compact?: boolean;
  onPayChallengeBawi?: () => void;
  onUndoChallengeBawi?: () => void;
};

const STAMP_SYMBOL: Record<StampKind, string> = {
  saved: '✓',
  shield: '🛡',
  missed: '!',
  held: '⏸',
  upcoming: '·',
};

const STAMP_TITLE: Record<StampKind, string> = {
  saved: 'Saved',
  shield: 'Covered by Salbabida shield',
  missed: 'Missed day',
  held: 'Held today',
  upcoming: 'Upcoming / Today',
};

const TIER_TINT = [
  'var(--lime)',
  '#38bdf8',
  '#f59e0b',
  '#f472b6',
  '#2dd4bf',
] as const;

function JarSvg({
  fillCount,
  mood,
  tier,
  coinPulse,
}: {
  fillCount: number;
  mood: StreakState['mood'];
  tier: number;
  coinPulse: boolean;
}) {
  const fillPct = Math.min(1, Math.max(0, fillCount / 7));
  const fillHeight = Math.round(fillPct * 34);
  const fillY = 58 - fillHeight;
  const accent = TIER_TINT[tier % TIER_TINT.length];

  return (
    <div
      className={`alkansya-jar is-${mood}${coinPulse ? ' is-dropping' : ''}`}
      aria-hidden="true"
    >
      <svg width="56" height="66" viewBox="0 0 56 66" fill="none">
        {/* Coin dropping into jar on save */}
        <circle
          className="alkansya-coin"
          cx="28"
          cy="10"
          r="5"
          fill="#fbbf24"
          stroke="#b45309"
          strokeWidth="1.2"
        />
        {/* Jar lid */}
        <rect
          x="18"
          y="14"
          width="20"
          height="6"
          rx="2.5"
          fill={accent}
          opacity="0.9"
        />
        {/* Jar body */}
        <path
          d="M14 24c0-3 3-4 6-4h16c3 0 6 1 6 4l3 8v21c0 5-4 8-9 8H20c-5 0-9-3-9-8V32l3-8Z"
          fill="var(--bg-input)"
          stroke={mood === 'cracked' ? 'var(--orange)' : mood === 'glowing' ? accent : 'var(--border-strong)'}
          strokeWidth="2"
        />
        {/* Fill level inside jar */}
        <clipPath id={`jar-clip-${tier}-${fillCount}`}>
          <path d="M16 25c0-2 2-3 4-3h16c2 0 4 1 4 3l2.5 7v20c0 3.8-3 6.5-7 6.5H20.5c-4 0-7-2.7-7-6.5V32L16 25Z" />
        </clipPath>
        {fillHeight > 0 ? (
          <rect
            x="12"
            y={fillY}
            width="32"
            height={fillHeight + 4}
            fill={accent}
            opacity="0.34"
            clipPath={`url(#jar-clip-${tier}-${fillCount})`}
          />
        ) : null}
        {/* Crack overlay when Bawi pending */}
        {mood === 'cracked' ? (
          <path
            d="M31 24l-4 7 4 4-3 8"
            stroke="var(--orange)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {/* Subtle glass highlight */}
        <path
          d="M17 31v18"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export function AlkansyaCard({
  title,
  state,
  compact = false,
  onPayChallengeBawi,
  onUndoChallengeBawi,
}: AlkansyaCardProps) {
  const [showConfetti, setShowConfetti] = useState(false);
  const [prevLevelDay, setPrevLevelDay] = useState<number>(state.level?.day ?? 0);

  // Trigger confetti celebration when crossing into a new level milestone
  if ((state.level?.day ?? 0) > prevLevelDay) {
    setPrevLevelDay(state.level?.day ?? 0);
    if (prevLevelDay > 0 || state.streak === 1) {
      setShowConfetti(true);
    }
  } else if ((state.level?.day ?? 0) < prevLevelDay) {
    setPrevLevelDay(state.level?.day ?? 0);
  }

  useEffect(() => {
    if (!showConfetti) return;
    const t = window.setTimeout(() => setShowConfetti(false), 1800);
    return () => window.clearTimeout(t);
  }, [showConfetti]);

  return (
    <section
      className={`card alkansya-card${compact ? ' is-compact' : ''} is-mood-${state.mood} animate-card`}
      aria-label={`${title} streak`}
    >
      {showConfetti ? (
        <div className="alkansya-confetti" aria-hidden="true">
          <span /><span /><span /><span /><span /><span />
        </div>
      ) : null}

      <div className="alkansya-top">
        <JarSvg
          fillCount={state.jarFillCount}
          mood={state.mood}
          tier={state.jarTier}
          coinPulse={state.savedToday}
        />

        <div className="alkansya-summary">
          <div className="alkansya-title-row">
            <h3 className="alkansya-title">{title}</h3>
            <span className="status-pill is-lime tabular-nums">
              {state.streak}d{state.isFrozen ? ' · Frozen' : ''}
            </span>
            {state.comebackBadge ? (
              <span className="status-pill is-orange">Comeback</span>
            ) : null}
          </div>

          <p className="alkansya-level-line tabular-nums">
            {state.level ? (
              <strong>{state.level.title}</strong>
            ) : (
              <span>Unranked</span>
            )}
            {state.nextLevel ? (
              <span className="field-hint">
                {' '}
                · Next: {state.nextLevel.title} ({state.nextLevel.day}d)
              </span>
            ) : null}
          </p>

          <p className="alkansya-copy">{state.copy}</p>
        </div>
      </div>

      <div className="alkansya-metrics tabular-nums">
        <div className="alkansya-metric">
          <span>Saved in streak</span>
          <strong>{formatCentavos(state.savedDuringStreak)}</strong>
        </div>
        <div className="alkansya-metric">
          <span>Best streak</span>
          <strong>{state.bestStreak}d</strong>
        </div>
        <div className="alkansya-metric">
          <span>Salbabida</span>
          <strong>
            {state.shields}/{SHIELD_MAX}
          </strong>
        </div>
        {state.pendingBawi > 0 ? (
          <div className="alkansya-metric is-bawi">
            <span>Bawi pending</span>
            <strong>+{formatCentavos(state.pendingBawi)}</strong>
          </div>
        ) : null}
      </div>

      <div className="alkansya-stamps" role="list" aria-label="Last 7 days">
        {state.last7Days.map((day) => (
          <div
            key={day.date}
            role="listitem"
            title={`${day.date}: ${STAMP_TITLE[day.status]}`}
            className={`alkansya-stamp is-${day.status}`}
          >
            <span className="alkansya-stamp-icon" aria-hidden="true">
              {STAMP_SYMBOL[day.status]}
            </span>
            <span className="alkansya-stamp-day">{day.label}</span>
          </div>
        ))}
      </div>

      {state.track === 'challenge' &&
      (state.pendingBawi > 0 || state.challengeBawiPaidToday) &&
      onPayChallengeBawi ? (
        <div className="alkansya-bawi-box-row">
          <div className="field-hint">
            Separate bonus box (outside grid total). Pair with 1 grid box today to clear Bawi.
          </div>
          {state.challengeBawiPaidToday && onUndoChallengeBawi ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm animate-interactive"
              onClick={onUndoChallengeBawi}
            >
              Undo {formatCentavos(BAWI_START_CENTAVOS)} Bawi box
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm animate-interactive"
              onClick={onPayChallengeBawi}
            >
              Cross ₱5 Bawi box
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}
