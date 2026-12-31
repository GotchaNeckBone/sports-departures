import { useEffect, useMemo, useRef, useState } from 'react';
import { computeGameHeat, formatBroadcastNote, isCrunchTime } from '../services/espnApi';
import type {
  LiveGameSummaryPatch,
  NormalizedGame,
  PlayerSelectionTarget,
  ScoreDelta,
} from '../types/sports';
import { GameTelemetryTabs } from './GameTelemetryTabs';
import { SplitFlapCell } from './SplitFlapCell';

type FullscreenLayout = 'single' | 'split' | 'quad';

interface GameFullscreenOverlayProps {
  game: NormalizedGame;
  delta?: ScoreDelta;
  games: NormalizedGame[];
  deltas: Record<string, ScoreDelta>;
  keepAwake: boolean;
  wakeLockSupported: boolean;
  noSpoiler?: boolean;
  revealedGameIds?: Set<string>;
  onToggleKeepAwake: () => void;
  onSelectGame: (gameId: string) => void;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onRevealGame?: (gameId: string) => void;
  onClose: () => void;
}

function FsTeamLogo({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt=""
      className="fids-gfs__logo"
      onError={() => setFailed(true)}
    />
  );
}

function getLatestTickerText(game: NormalizedGame): string | null {
  if (game.situation?.lastPlay) {
    return game.situation.lastPlay;
  }
  if (game.sport === 'soccer' && game.soccerEvents.length > 0) {
    const latest = game.soccerEvents[game.soccerEvents.length - 1];
    const kind =
      latest.type === 'red-card'
        ? 'RED CARD'
        : latest.type === 'own-goal'
          ? 'OWN GOAL'
          : latest.type === 'penalty'
            ? 'PENALTY'
            : 'GOAL';
    return `${latest.minute} ${kind} · ${latest.player}${latest.teamAbbr ? ` (${latest.teamAbbr})` : ''}`;
  }
  if (game.headline) return game.headline;
  return null;
}

function computeActionPriority(game: NormalizedGame, delta?: ScoreDelta): { score: number; reason: string } {
  if (game.state !== 'in') return { score: 0, reason: '' };
  let score = 10;
  let reason = 'LIVE';

  if (delta?.awayChanged || delta?.homeChanged) {
    score += 100;
    reason = delta.eventLabel ? `SCORE · ${delta.eventLabel}` : 'SCORE CHANGE';
  }
  if (game.situation?.isRedZone) {
    score += 75;
    if (score >= 75 && !delta?.awayChanged && !delta?.homeChanged) reason = 'RED ZONE';
  }
  if (isCrunchTime(game)) {
    score += 60;
    if (!delta?.awayChanged && !delta?.homeChanged && !game.situation?.isRedZone) {
      reason = 'CRUNCH TIME';
    }
  }
  if (game.situation?.powerPlay) {
    score += 35;
    if (reason === 'LIVE') reason = 'POWER PLAY';
  }
  if (game.sport === 'baseball' && (game.situation?.onSecond || game.situation?.onThird)) {
    score += 35;
    if (reason === 'LIVE') reason = 'SCORING POS';
  }
  return { score, reason };
}

function ScoreboardPanel({
  game,
  delta,
  panelMode,
  noSpoiler = false,
  isRevealed = false,
  showSwapButton = false,
  onSwap,
  onRevealGame,
  onOpenPlayer,
  onLivePatch,
}: {
  game: NormalizedGame;
  delta?: ScoreDelta;
  panelMode: 'fullscreen' | 'split' | 'quad';
  noSpoiler?: boolean;
  isRevealed?: boolean;
  showSwapButton?: boolean;
  onSwap?: () => void;
  onRevealGame?: (gameId: string) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
}) {
  const masked = Boolean(noSpoiler && game.state !== 'pre' && !isRevealed);
  const compact = panelMode !== 'fullscreen';

  const awayScoreDisplay = game.state === 'pre' ? '—' : masked ? '••' : game.away.score;
  const homeScoreDisplay = game.state === 'pre' ? '—' : masked ? '••' : game.home.score;

  const awayLost = !masked && game.state === 'post' && game.home.winner === true && !game.away.winner;
  const homeLost = !masked && game.state === 'post' && game.away.winner === true && !game.home.winner;
  const crunchTime = !masked && isCrunchTime(game);

  const ledClass =
    game.state === 'in'
      ? 'fids-led fids-led--green'
      : game.state === 'pre'
        ? 'fids-led fids-led--amber'
        : 'fids-led fids-led--silver';

  const statusHighlight =
    game.state === 'in' ? 'green' : game.state === 'pre' ? 'amber' : 'muted';

  const awayHasPossession =
    !masked &&
    game.state === 'in' &&
    Boolean(game.situation?.possessionTeamId) &&
    game.situation?.possessionTeamId === game.away.id;
  const homeHasPossession =
    !masked &&
    game.state === 'in' &&
    Boolean(game.situation?.possessionTeamId) &&
    game.situation?.possessionTeamId === game.home.id;

  const heat = computeGameHeat(game, delta);
  const tvText = game.broadcasts.slice(0, 2).join(' / ');
  const tickerText = masked ? null : getLatestTickerText(game);
  const noteText = masked
    ? tvText || 'SCORE MASKED'
    : formatBroadcastNote(game);

  const boardClasses = [
    'fids-gfs__board',
    panelMode === 'split' ? 'fids-gfs__board--split' : '',
    panelMode === 'quad' ? 'fids-gfs__board--quad' : '',
    crunchTime ? 'fids-gfs__board--crunch' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={boardClasses}>
      <div className="fids-gfs__panel-head">
        <div className="fids-gfs__league-group">
          <SplitFlapCell value={game.leagueCode} variant="league" highlight="amber" />
          <div className="fids-cell-status">
            <span className={ledClass} aria-hidden="true" />
            <SplitFlapCell
              value={masked ? (game.state === 'in' ? 'LIVE' : 'FINAL') : game.statusText}
              variant="status"
              highlight={statusHighlight}
              animate={Boolean(!masked && delta?.wentLive)}
              animKey={delta?.triggeredAt}
            />
          </div>
          {heat && panelMode !== 'quad' && (
            <span
              className={`fids-heat-pill fids-heat-pill--${heat.tier}`}
              title={heat.reasons.join(' · ')}
            >
              {heat.label}
            </span>
          )}
          {crunchTime && !heat && <span className="fids-sit-tag fids-sit-tag--crunch">CRUNCH</span>}
          {!masked && game.state === 'in' && game.situation?.isRedZone && (
            <span className="fids-sit-tag fids-sit-tag--rz">
              {panelMode === 'quad' ? 'RZ' : 'RED ZONE'}
            </span>
          )}
          {!masked && game.state === 'in' && game.situation?.powerPlay && (
            <span className="fids-sit-tag fids-sit-tag--pp">
              {panelMode === 'quad' ? 'PP' : 'POWER PLAY'}
            </span>
          )}
          {!masked && delta?.eventLabel && (
            <span key={delta.triggeredAt} className="fids-event-flash">
              {delta.eventLabel}
            </span>
          )}
        </div>

        <div className="fids-gfs__panel-head-right">
          {tvText && panelMode !== 'quad' && (
            <span
              className="fids-tv-pill"
              title={`Where to watch: ${game.broadcasts.join(' · ')}`}
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <polyline points="17 2 12 7 7 2" />
              </svg>
              {tvText}
            </span>
          )}
          {masked && onRevealGame && (
            <button
              type="button"
              className="fids-reveal-btn"
              onClick={() => onRevealGame(game.id)}
            >
              REVEAL
            </button>
          )}
          {game.dkLine && panelMode !== 'quad' && (
            <span className="fids-dk-pill">
              <span className="fids-dk-pill__tag">DK</span>
              {game.dkLine.details}
            </span>
          )}
          {showSwapButton && onSwap && (
            <button
              type="button"
              className="fids-gfs__swap-btn"
              onClick={onSwap}
              title="Swap game in this slot"
            >
              SWAP
            </button>
          )}
        </div>
      </div>

      <div
        className={`fids-gfs__team ${awayLost ? 'fids-gfs__team--loser' : ''}`}
        style={{ borderLeftColor: game.away.color || '#303746' }}
      >
        <div className="fids-gfs__team-id">
          <FsTeamLogo src={game.away.logo} />
          <div className="fids-gfs__team-text">
            <div className="fids-gfs__abbr-row">
              {awayHasPossession && <span className="fids-poss-dot" title="Possession" />}
              {game.away.rank && <span className="fids-gfs__rank">#{game.away.rank}</span>}
              <span className="fids-gfs__abbr">{game.away.abbr}</span>
            </div>
            {panelMode !== 'quad' && <span className="fids-gfs__name">{game.away.displayName}</span>}
            {game.away.record && panelMode !== 'quad' && (
              <span className="fids-gfs__record">({game.away.record})</span>
            )}
          </div>
        </div>

        <div className="fids-gfs__score-wrap">
          <SplitFlapCell
            value={awayScoreDisplay}
            prevValue={!masked && delta?.awayChanged ? delta.prevAwayScore : undefined}
            variant="score"
            highlight={
              game.state === 'pre' || masked
                ? 'muted'
                : game.away.winner
                  ? 'winner'
                  : awayLost
                    ? 'muted'
                    : 'default'
            }
            animate={Boolean(!masked && delta?.awayChanged)}
            animKey={delta?.triggeredAt}
          />
        </div>
      </div>

      <div className="fids-gfs__divider" aria-hidden="true" />

      <div
        className={`fids-gfs__team ${homeLost ? 'fids-gfs__team--loser' : ''}`}
        style={{ borderLeftColor: game.home.color || '#303746' }}
      >
        <div className="fids-gfs__team-id">
          <FsTeamLogo src={game.home.logo} />
          <div className="fids-gfs__team-text">
            <div className="fids-gfs__abbr-row">
              {homeHasPossession && <span className="fids-poss-dot" title="Possession" />}
              {game.home.rank && <span className="fids-gfs__rank">#{game.home.rank}</span>}
              <span className="fids-gfs__abbr">{game.home.abbr}</span>
            </div>
            {panelMode !== 'quad' && <span className="fids-gfs__name">{game.home.displayName}</span>}
            {game.home.record && panelMode !== 'quad' && (
              <span className="fids-gfs__record">({game.home.record})</span>
            )}
          </div>
        </div>

        <div className="fids-gfs__score-wrap">
          <SplitFlapCell
            value={homeScoreDisplay}
            prevValue={!masked && delta?.homeChanged ? delta.prevHomeScore : undefined}
            variant="score"
            highlight={
              game.state === 'pre' || masked
                ? 'muted'
                : game.home.winner
                  ? 'winner'
                  : homeLost
                    ? 'muted'
                    : 'default'
            }
            animate={Boolean(!masked && delta?.homeChanged)}
            animKey={delta?.triggeredAt}
          />
        </div>
      </div>

      {masked ? (
        <div className="fids-gfs__panel-foot">
          <span className="fids-spoiler-mask">NO-SPOILER ACTIVE · TAP REVEAL TO VIEW LIVE TELEMETRY</span>
        </div>
      ) : game.state !== 'pre' ? (
        <GameTelemetryTabs
          game={game}
          mode={panelMode}
          noSpoiler={noSpoiler}
          isRevealed={isRevealed}
          onOpenPlayer={onOpenPlayer}
          onLivePatch={onLivePatch}
        />
      ) : (
        <div className="fids-gfs__panel-foot">
          {tickerText ? (
            <div className="fids-gfs__ticker">
              <span className="fids-gfs__ticker-tag">LATEST</span>
              <span className="fids-gfs__ticker-text">{tickerText}</span>
            </div>
          ) : (
            <span className="fids-gfs__note">{noteText}</span>
          )}
          {game.venue?.name && !compact && (
            <span className="fids-gfs__venue">
              {game.venue.name}
              {game.venue.location ? ` · ${game.venue.location}` : ''}
            </span>
          )}
        </div>
      )}

      {!masked && game.state !== 'pre' && !compact && (game.venue?.name || noteText !== '—') && (
        <div className="fids-gfs__panel-foot fids-gfs__panel-foot--meta">
          <span className="fids-gfs__note">{noteText}</span>
          {game.venue?.name && (
            <span className="fids-gfs__venue">
              {game.venue.name}
              {game.venue.location ? ` · ${game.venue.location}` : ''}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const CYCLE_DURATION_OPTIONS = [5, 10, 15, 30, 60] as const;
const CYCLE_STORAGE_KEY = 'fids_autocycle_seconds';

function loadSavedCycleSeconds(): number {
  try {
    const raw = window.localStorage.getItem(CYCLE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : NaN;
    if (CYCLE_DURATION_OPTIONS.includes(parsed as (typeof CYCLE_DURATION_OPTIONS)[number])) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return 15;
}

export function GameFullscreenOverlay({
  game,
  delta,
  games,
  deltas,
  keepAwake,
  wakeLockSupported,
  noSpoiler = false,
  revealedGameIds,
  onToggleKeepAwake,
  onSelectGame,
  onLivePatch,
  onOpenPlayer,
  onRevealGame,
  onClose,
}: GameFullscreenOverlayProps) {
  const [layout, setLayout] = useState<FullscreenLayout>('single');
  const [extraGameIds, setExtraGameIds] = useState<string[]>([]);
  const [swapSlotIndex, setSwapSlotIndex] = useState<number | null>(null);
  const [autoCycle, setAutoCycle] = useState(false);
  const [cycleSeconds, setCycleSeconds] = useState<number>(loadSavedCycleSeconds);
  const [actionFollow, setActionFollow] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const touchStartXRef = useRef<number | null>(null);
  const lastJumpAtRef = useRef<number>(0);
  const bannerTimerRef = useRef<number | null>(null);
  const gamesRef = useRef(games);
  const currentIdxRef = useRef(0);
  const onSelectGameRef = useRef(onSelectGame);

  const currentIdx = Math.max(0, games.findIndex((g) => g.id === game.id));
  const hasMultiple = games.length > 1;
  const liveGamesCount = useMemo(
    () => games.reduce((sum, g) => sum + (g.state === 'in' ? 1 : 0), 0),
    [games],
  );

  useEffect(() => {
    gamesRef.current = games;
    currentIdxRef.current = currentIdx;
    onSelectGameRef.current = onSelectGame;
  }, [games, currentIdx, onSelectGame]);

  const handleChangeCycleSeconds = (nextSec: number) => {
    setCycleSeconds(nextSec);
    try {
      window.localStorage.setItem(CYCLE_STORAGE_KEY, String(nextSec));
    } catch {
      // ignore storage errors
    }
  };

  const goPrev = () => {
    if (!hasMultiple) return;
    const prevIdx = (currentIdx - 1 + games.length) % games.length;
    onSelectGame(games[prevIdx].id);
  };

  const goNext = () => {
    if (!hasMultiple) return;
    const nextIdx = (currentIdx + 1) % games.length;
    onSelectGame(games[nextIdx].id);
  };

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  // Configurable auto-cycle in single mode — reads latest state via refs so 5s refreshes never reset the timer
  useEffect(() => {
    if (!autoCycle || layout !== 'single' || !hasMultiple) return;
    const id = window.setInterval(() => {
      const list = gamesRef.current;
      if (list.length < 2) return;
      const nextIdx = (currentIdxRef.current + 1) % list.length;
      onSelectGameRef.current(list[nextIdx].id);
    }, cycleSeconds * 1000);
    return () => window.clearInterval(id);
  }, [autoCycle, cycleSeconds, layout, hasMultiple]);

  // Action Follow ("RedZone Mode") jumps to highest-action live game with 12s cooldown
  useEffect(() => {
    if (!actionFollow || layout !== 'single' || noSpoiler) return;
    const liveGames = games.filter((g) => g.state === 'in');
    if (liveGames.length < 2) return;

    const now = Date.now();
    if (now - lastJumpAtRef.current < 12_000) return;

    const currentPriority = computeActionPriority(game, deltas[game.id]);
    let bestGame: NormalizedGame | null = null;
    let bestInfo = { score: 0, reason: '' };

    for (const candidate of liveGames) {
      if (candidate.id === game.id) continue;
      const info = computeActionPriority(candidate, deltas[candidate.id]);
      if (info.score > bestInfo.score) {
        bestInfo = info;
        bestGame = candidate;
      }
    }

    const shouldJump =
      bestGame &&
      (game.state !== 'in' || bestInfo.score >= currentPriority.score + 20);

    if (shouldJump && bestGame) {
      lastJumpAtRef.current = now;
      const targetId = bestGame.id;
      const label = `ACTION JUMP · ${bestInfo.reason} (${bestGame.away.abbr} @ ${bestGame.home.abbr})`;
      const jumpTimer = window.setTimeout(() => {
        setActionBanner(label);
        onSelectGame(targetId);
        if (bannerTimerRef.current !== null) {
          window.clearTimeout(bannerTimerRef.current);
        }
        bannerTimerRef.current = window.setTimeout(() => {
          setActionBanner(null);
        }, 5_000);
      }, 0);
      return () => window.clearTimeout(jumpTimer);
    }
  }, [actionFollow, layout, noSpoiler, games, game, deltas, onSelectGame]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || !hasMultiple || layout !== 'single') return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const dx = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) < 55) return;
    if (dx > 0) goPrev();
    else goNext();
  };

  const pickBestExtras = (needed: number, existing: string[]): string[] => {
    const used = new Set<string>([game.id, ...existing]);
    const out = existing.filter((id) => id !== game.id && games.some((g) => g.id === id)).slice(0, needed);
    const ranked = games
      .filter((g) => !used.has(g.id))
      .sort((a, b) => {
        const score = (g: NormalizedGame) => (g.state === 'in' ? 2 : g.state === 'pre' ? 1 : 0);
        return score(b) - score(a);
      });
    for (const cand of ranked) {
      if (out.length >= needed) break;
      out.push(cand.id);
    }
    return out;
  };

  const applyLayout = (next: FullscreenLayout) => {
    setSwapSlotIndex(null);
    setLayout(next);
    if (next === 'single') {
      setExtraGameIds([]);
    } else if (next === 'split') {
      setAutoCycle(false);
      setActionFollow(false);
      setExtraGameIds((prev) => pickBestExtras(1, prev));
    } else if (next === 'quad') {
      setAutoCycle(false);
      setActionFollow(false);
      setExtraGameIds((prev) => pickBestExtras(3, prev));
    }
  };

  const slotGames: NormalizedGame[] = [game];
  if (layout === 'split' || layout === 'quad') {
    const maxExtras = layout === 'quad' ? 3 : 1;
    const extras = pickBestExtras(maxExtras, extraGameIds);
    for (const id of extras) {
      const found = games.find((g) => g.id === id);
      if (found) slotGames.push(found);
    }
  }

  const candidateGames =
    swapSlotIndex !== null
      ? games.filter((g) => g.id !== slotGames[swapSlotIndex]?.id)
      : games.filter((g) => g.id !== game.id);
  const panelMode: 'fullscreen' | 'split' | 'quad' =
    layout === 'quad' ? 'quad' : layout === 'split' ? 'split' : 'fullscreen';

  const handleAssignSlot = (pickedId: string) => {
    if (swapSlotIndex === null) return;
    const otherSlotIdx = slotGames.findIndex((g, idx) => idx !== swapSlotIndex && g.id === pickedId);
    const maxExtras = layout === 'quad' ? 3 : 1;

    if (swapSlotIndex === 0) {
      if (otherSlotIdx > 0) {
        const currentPrimaryId = game.id;
        setExtraGameIds((prev) => {
          const next = pickBestExtras(maxExtras, prev);
          next[otherSlotIdx - 1] = currentPrimaryId;
          return next;
        });
      }
      onSelectGame(pickedId);
    } else {
      const displacedId = slotGames[swapSlotIndex]?.id;
      if (otherSlotIdx === 0 && displacedId) {
        setExtraGameIds((prev) => {
          const next = pickBestExtras(maxExtras, prev);
          next[swapSlotIndex - 1] = pickedId;
          return next;
        });
        onSelectGame(displacedId);
      } else {
        setExtraGameIds((prev) => {
          const next = pickBestExtras(maxExtras, prev);
          if (otherSlotIdx > 0 && displacedId) {
            next[otherSlotIdx - 1] = displacedId;
          }
          next[swapSlotIndex - 1] = pickedId;
          return next;
        });
      }
    }
    setSwapSlotIndex(null);
  };

  return (
    <div
      className="fids-gfs"
      role="dialog"
      aria-modal="true"
      aria-label={`${game.away.displayName} vs ${game.home.displayName} fullscreen scoreboard`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="fids-gfs__top">
        <div className="fids-gfs__nav-group">
          {hasMultiple && layout === 'single' && (
            <>
              <button
                type="button"
                className="fids-gfs__ctrl"
                onClick={goPrev}
                aria-label="Previous game"
                title="Previous game (←)"
              >
                &lsaquo;
              </button>
              <span className="fids-gfs__counter">
                {currentIdx + 1} / {games.length}
              </span>
              <button
                type="button"
                className="fids-gfs__ctrl"
                onClick={goNext}
                aria-label="Next game"
                title="Next game (→)"
              >
                &rsaquo;
              </button>
            </>
          )}
          {layout !== 'single' && (
            <span className="fids-gfs__counter">
              {layout === 'quad' ? 'QUAD MULTIVIEW' : '2-GAME SPLIT'}
            </span>
          )}
        </div>

        <div className="fids-gfs__actions">
          {hasMultiple && layout === 'single' && (
            <div className="fids-gfs__cycle-group" role="group" aria-label="Auto-cycle controls">
              <button
                type="button"
                id="btn-gfs-autocycle"
                className={`fids-gfs__ctrl ${autoCycle ? 'fids-gfs__ctrl--active' : ''}`}
                onClick={() => {
                  setActionFollow(false);
                  setAutoCycle((prev) => !prev);
                }}
                aria-pressed={autoCycle}
                title={`Automatically cycle through games every ${cycleSeconds}s`}
              >
                {autoCycle ? `CYCLING ${cycleSeconds}S` : 'AUTO-CYCLE'}
              </button>
              <select
                id="select-gfs-cycle-seconds"
                className={`fids-gfs__cycle-select ${autoCycle ? 'fids-gfs__cycle-select--active' : ''}`}
                value={cycleSeconds}
                onChange={(e) => handleChangeCycleSeconds(Number(e.target.value))}
                aria-label="Auto-cycle duration"
                title="Auto-cycle duration"
              >
                {CYCLE_DURATION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}s
                  </option>
                ))}
              </select>
            </div>
          )}

          {liveGamesCount >= 2 && layout === 'single' && !noSpoiler && (
            <button
              type="button"
              id="btn-gfs-actionfollow"
              className={`fids-gfs__ctrl ${actionFollow ? 'fids-gfs__ctrl--active' : ''}`}
              onClick={() => {
                setAutoCycle(false);
                setActionFollow((prev) => !prev);
              }}
              aria-pressed={actionFollow}
              title="Auto-jump to Red Zone, Crunch Time, or scoring plays"
            >
              {actionFollow ? 'FOLLOWING ACTION' : 'ACTION FOLLOW'}
            </button>
          )}

          {wakeLockSupported && (
            <button
              type="button"
              id="btn-gfs-awake"
              className={`fids-gfs__ctrl ${keepAwake ? 'fids-gfs__ctrl--active' : ''}`}
              onClick={onToggleKeepAwake}
              aria-pressed={keepAwake}
              title={
                keepAwake
                  ? 'Screen auto-lock prevented (tap to release)'
                  : 'Prevent screen from dimming or sleeping'
              }
            >
              <span
                className={`fids-led ${keepAwake ? 'fids-led--green' : 'fids-led--silver'}`}
                aria-hidden="true"
              />
              {keepAwake ? 'AWAKE ON' : 'KEEP AWAKE'}
            </button>
          )}

          {games.length >= 2 && (
            <div className="fids-gfs__layout-switch" role="group" aria-label="Multiview layout">
              <button
                type="button"
                className={`fids-gfs__ctrl ${layout === 'single' ? 'fids-gfs__ctrl--active' : ''}`}
                onClick={() => applyLayout('single')}
              >
                SINGLE
              </button>
              <button
                type="button"
                id="btn-gfs-split"
                className={`fids-gfs__ctrl ${layout === 'split' ? 'fids-gfs__ctrl--active' : ''}`}
                onClick={() => applyLayout('split')}
              >
                2-SPLIT
              </button>
              {games.length >= 3 && (
                <button
                  type="button"
                  id="btn-gfs-quad"
                  className={`fids-gfs__ctrl ${layout === 'quad' ? 'fids-gfs__ctrl--active' : ''}`}
                  onClick={() => applyLayout('quad')}
                >
                  4-QUAD
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            id="btn-exit-game-fs"
            className="fids-gfs__close"
            onClick={onClose}
            aria-label="Exit fullscreen game view"
          >
            EXIT &times;
          </button>
        </div>
      </div>

      {actionBanner && (
        <div className="fids-gfs__action-banner" role="status">
          <span className="fids-led fids-led--amber" aria-hidden="true" />
          <span>{actionBanner}</span>
        </div>
      )}

      {swapSlotIndex !== null && candidateGames.length > 0 && (
        <div
          className="fids-gfs__picker-backdrop"
          onClick={() => setSwapSlotIndex(null)}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div
            className="fids-gfs__picker"
            role="dialog"
            aria-modal="true"
            aria-label={`Swap game for slot ${swapSlotIndex + 1}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="fids-gfs__picker-head">
              <span className="fids-gfs__picker-label">
                SWAP SLOT {swapSlotIndex + 1}
                {slotGames[swapSlotIndex]
                  ? ` · ${slotGames[swapSlotIndex].away.abbr} @ ${slotGames[swapSlotIndex].home.abbr}`
                  : ''}
              </span>
              <button
                type="button"
                className="fids-link-btn"
                onClick={() => setSwapSlotIndex(null)}
              >
                CLOSE &times;
              </button>
            </div>
            <div className="fids-gfs__picker-list">
              {candidateGames.map((cand) => {
                const existingSlot = slotGames.findIndex((g) => g.id === cand.id);
                return (
                  <button
                    key={cand.id}
                    type="button"
                    className={`fids-gfs__picker-item ${existingSlot >= 0 ? 'fids-gfs__picker-item--onslot' : ''}`}
                    onClick={() => handleAssignSlot(cand.id)}
                  >
                    <span className="fids-gfs__picker-league">{cand.leagueCode}</span>
                    <span className="fids-gfs__picker-matchup">
                      {cand.away.abbr} @ {cand.home.abbr}
                    </span>
                    <span className="fids-gfs__picker-meta">
                      {existingSlot >= 0
                        ? `SWAP W/ SLOT ${existingSlot + 1}`
                        : cand.state === 'in'
                          ? `LIVE · ${cand.statusText}`
                          : cand.statusText}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className={`fids-gfs__stage ${layout === 'split' ? 'fids-gfs__stage--split' : layout === 'quad' ? 'fids-gfs__stage--quad' : ''}`}>
        {slotGames.map((slotGame, idx) => (
          <ScoreboardPanel
            key={`${idx}-${slotGame.id}`}
            game={slotGame}
            delta={deltas[slotGame.id] ?? (idx === 0 ? delta : undefined)}
            panelMode={panelMode}
            noSpoiler={noSpoiler}
            isRevealed={Boolean(revealedGameIds?.has(slotGame.id))}
            showSwapButton={layout !== 'single' && games.length > 1}
            onSwap={() => setSwapSlotIndex(idx)}
            onRevealGame={onRevealGame}
            onOpenPlayer={onOpenPlayer}
            onLivePatch={onLivePatch}
          />
        ))}
      </div>

      <div className="fids-gfs__hint">
        {hasMultiple && layout === 'single' ? 'SWIPE OR USE ← / → TO SWITCH GAMES · ' : ''}
        PRESS ESC TO EXIT
      </div>
    </div>
  );
}
