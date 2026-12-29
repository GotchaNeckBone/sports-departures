import { useState } from 'react';
import {
  buildPickOptionsForGame,
  computeGameHeat,
  computeLineStatus,
  computeStarWatchBadges,
  evaluateUserPick,
  formatCardNoteOnly,
  isCrunchTime,
} from '../services/espnApi';
import { makeFavoriteKey } from '../types/sports';
import type {
  FavoriteTeam,
  LiveGameSummaryPatch,
  NormalizedGame,
  PlayerSelectionTarget,
  ScoreDelta,
  TeamSelectionTarget,
  UserPick,
} from '../types/sports';
import { GameDetailDrawer } from './GameDetailDrawer';
import { SplitFlapCell } from './SplitFlapCell';

interface GameRowProps {
  game: NormalizedGame;
  delta?: ScoreDelta;
  isExpanded: boolean;
  favoriteKeys: Set<string>;
  favoritePlayerIds?: Set<string>;
  favoritePlayerNames?: Set<string>;
  noSpoiler?: boolean;
  isRevealed?: boolean;
  userPicks?: UserPick[];
  onToggleExpand: (gameId: string) => void;
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onFullscreenGame?: (gameId: string) => void;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  onRevealGame?: (gameId: string) => void;
  onOpenTeam?: (target: TeamSelectionTarget) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onTogglePick?: (pick: UserPick) => void;
}

function TeamLogo({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      className="fids-team-logo"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function BaseballDiamond({
  onFirst,
  onSecond,
  onThird,
  balls,
  strikes,
  outs,
}: {
  onFirst?: boolean;
  onSecond?: boolean;
  onThird?: boolean;
  balls?: number;
  strikes?: number;
  outs?: number;
}) {
  return (
    <div className="fids-diamond-wrap" aria-label="Bases and count">
      <svg className="fids-diamond" viewBox="0 0 28 24" aria-hidden="true">
        <polygon
          points="14,2 18,6 14,10 10,6"
          className={`fids-base ${onSecond ? 'fids-base--on' : ''}`}
        />
        <polygon
          points="21,9 25,13 21,17 17,13"
          className={`fids-base ${onFirst ? 'fids-base--on' : ''}`}
        />
        <polygon
          points="7,9 11,13 7,17 3,13"
          className={`fids-base ${onThird ? 'fids-base--on' : ''}`}
        />
      </svg>
      <div className="fids-count-info">
        {typeof balls === 'number' && typeof strikes === 'number' && (
          <span className="fids-count-bs">
            {balls}-{strikes}
          </span>
        )}
        {typeof outs === 'number' && (
          <span className="fids-outs-dots" title={`${outs} out${outs === 1 ? '' : 's'}`}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`fids-out-dot ${i < outs ? 'fids-out-dot--on' : ''}`}
              />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

export function GameRow({
  game,
  delta,
  isExpanded,
  favoriteKeys,
  favoritePlayerIds,
  favoritePlayerNames,
  noSpoiler = false,
  isRevealed = false,
  userPicks = [],
  onToggleExpand,
  onToggleFavorite,
  onFullscreenGame,
  onLivePatch,
  onRevealGame,
  onOpenTeam,
  onOpenPlayer,
  onTogglePick,
}: GameRowProps) {
  const [pinMenuOpen, setPinMenuOpen] = useState(false);
  const [pickMenuOpen, setPickMenuOpen] = useState(false);

  const awayFav = favoriteKeys.has(makeFavoriteKey(game.leagueId, game.away.abbr));
  const homeFav = favoriteKeys.has(makeFavoriteKey(game.leagueId, game.home.abbr));
  const anyFav = awayFav || homeFav;

  const masked = Boolean(noSpoiler && game.state !== 'pre' && !isRevealed);
  const heat = computeGameHeat(game, delta);
  const starWatchBadges = masked
    ? []
    : computeStarWatchBadges(game, favoritePlayerIds ?? new Set(), favoritePlayerNames);

  const awayScoreDisplay = game.state === 'pre' ? '—' : masked ? '••' : game.away.score;
  const homeScoreDisplay = game.state === 'pre' ? '—' : masked ? '••' : game.home.score;

  const awayLost = !masked && game.state === 'post' && game.home.winner === true && !game.away.winner;
  const homeLost = !masked && game.state === 'post' && game.away.winner === true && !game.home.winner;
  const crunchTime = !masked && isCrunchTime(game);

  const wrapperClasses = [
    'fids-row-wrapper',
    'fids-card-wrapper',
    isExpanded ? 'fids-card-wrapper--expanded' : '',
    game.state === 'in' ? 'fids-card-wrapper--live' : '',
    crunchTime ? 'fids-card-wrapper--crunch' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardClasses = [
    'fids-row',
    'fids-card',
    isExpanded ? 'fids-row--expanded' : '',
    masked
      ? ''
      : delta?.wentLive
        ? 'fids-row--live-pulse'
        : delta?.awayChanged || delta?.homeChanged
          ? 'fids-row--score-pulse'
          : '',
  ]
    .filter(Boolean)
    .join(' ');

  const ledClass =
    game.state === 'in'
      ? 'fids-led fids-led--green'
      : game.state === 'pre'
        ? 'fids-led fids-led--amber'
        : 'fids-led fids-led--silver';

  const statusHighlight =
    game.state === 'in' ? 'green' : game.state === 'pre' ? 'amber' : 'muted';

  const isRedZone = !masked && game.state === 'in' && Boolean(game.situation?.isRedZone);
  const isPowerPlay = !masked && game.state === 'in' && Boolean(game.situation?.powerPlay);
  const hasBaseballDiamond =
    !masked &&
    game.state === 'in' &&
    game.sport === 'baseball' &&
    game.situation != null &&
    (typeof game.situation.outs === 'number' ||
      game.situation.onFirst ||
      game.situation.onSecond ||
      game.situation.onThird);

  const tvText = game.broadcasts.slice(0, 2).join(' / ');
  const noteText = masked ? '' : formatCardNoteOnly(game);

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

  const gamePicks = userPicks.filter((p) => p.gameId === game.id);
  const pickOptions = pickMenuOpen ? buildPickOptionsForGame(game) : [];

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggleExpand(game.id);
    }
  };

  const isAthleteSport =
    game.sport === 'golf' ||
    game.sport === 'tennis' ||
    game.sport === 'combat' ||
    game.sport === 'racing';

  const openTeamProfile = (
    e: React.MouseEvent,
    team: NormalizedGame['away'] | NormalizedGame['home'],
  ) => {
    if (isAthleteSport) {
      if (onOpenPlayer && /^\d+$/.test(team.id)) {
        e.stopPropagation();
        onOpenPlayer({
          leagueId: game.leagueId,
          athleteId: team.id,
          name: team.displayName,
        });
      }
      return;
    }
    if (!onOpenTeam) return;
    e.stopPropagation();
    onOpenTeam({
      leagueId: game.leagueId,
      teamId: team.id,
      abbr: team.abbr,
      displayName: team.displayName,
      logo: team.logo,
      color: game.away.id === team.id ? game.away.color : game.home.color,
    });
  };

  return (
    <div className={wrapperClasses} data-game-id={game.id}>
      <div
        className={cardClasses}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => {
          setPinMenuOpen(false);
          setPickMenuOpen(false);
          onToggleExpand(game.id);
        }}
        onKeyDown={handleRowKeyDown}
      >
        <div className="fids-card__top">
          <div className="fids-cell-league">
            <button
              type="button"
              className={`fids-star-btn ${anyFav ? 'fids-star-btn--active' : ''}`}
              aria-label={`Pin favorite team from ${game.away.abbr} vs ${game.home.abbr}`}
              aria-expanded={pinMenuOpen}
              title={anyFav ? 'Manage pinned team(s)' : 'Pin a team to Favorites'}
              onClick={(e) => {
                e.stopPropagation();
                setPickMenuOpen(false);
                setPinMenuOpen((prev) => !prev);
              }}
            >
              {anyFav ? '★' : '☆'}
            </button>
            <SplitFlapCell value={game.leagueCode} variant="league" highlight="amber" />
            {game.neutralSite && <span className="fids-neutral-tag">NEUTRAL</span>}
            {heat && (
              <span
                className={`fids-heat-pill fids-heat-pill--${heat.tier}`}
                title={heat.reasons.join(' · ')}
              >
                {heat.label}
              </span>
            )}
            {crunchTime && !heat && <span className="fids-sit-tag fids-sit-tag--crunch">CRUNCH</span>}
            {isPowerPlay && <span className="fids-sit-tag fids-sit-tag--pp">PP</span>}
            {isRedZone && <span className="fids-sit-tag fids-sit-tag--rz">RZ</span>}
            {!masked && delta?.eventLabel && (
              <span key={delta.triggeredAt} className="fids-event-flash">
                {delta.eventLabel}
              </span>
            )}
          </div>

          <div className="fids-cell-status">
            <span className={ledClass} aria-hidden="true" />
            <SplitFlapCell
              value={masked ? (game.state === 'in' ? 'LIVE' : 'FINAL') : game.statusText}
              variant="status"
              highlight={statusHighlight}
              animate={Boolean(!masked && delta?.wentLive)}
              animKey={delta?.triggeredAt}
            />
            {onFullscreenGame && (
              <button
                type="button"
                className="fids-card-fs-btn"
                aria-label={`View ${game.away.abbr} vs ${game.home.abbr} fullscreen`}
                title="Open this game fullscreen"
                onClick={(e) => {
                  e.stopPropagation();
                  onFullscreenGame(game.id);
                }}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                  <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                </svg>
              </button>
            )}
          </div>
        </div>

        <div className="fids-card__body">
          <div
            className={`fids-card__team-row ${awayFav ? 'fids-team--fav' : ''} ${awayLost ? 'fids-team--loser' : ''}`}
          >
            <span
              className="fids-color-stripe"
              style={{ backgroundColor: game.away.color || '#303746' }}
              aria-hidden="true"
            />
            <button
              type="button"
              className="fids-team-btn"
              onClick={(e) => openTeamProfile(e, game.away)}
              title={`View ${game.away.displayName} schedule & form`}
            >
              <TeamLogo src={game.away.logo} alt="" />
              <div className="fids-card__team-meta">
                <span className="fids-card__team-main">
                  {awayHasPossession && <span className="fids-poss-dot" title="Possession" />}
                  {game.away.rank && <span className="fids-team__rank">#{game.away.rank}</span>}
                  <span className="fids-card__abbr">{game.away.abbr}</span>
                  <span className="fids-card__name">{game.away.shortName}</span>
                </span>
                <span className="fids-card__sub">
                  {game.away.record ? `(${game.away.record})` : 'AWAY'}
                </span>
              </div>
            </button>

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

          <div className="fids-card__divider" aria-hidden="true" />

          <div
            className={`fids-card__team-row ${homeFav ? 'fids-team--fav' : ''} ${homeLost ? 'fids-team--loser' : ''}`}
          >
            <span
              className="fids-color-stripe"
              style={{ backgroundColor: game.home.color || '#303746' }}
              aria-hidden="true"
            />
            <button
              type="button"
              className="fids-team-btn"
              onClick={(e) => openTeamProfile(e, game.home)}
              title={`View ${game.home.displayName} schedule & form`}
            >
              <TeamLogo src={game.home.logo} alt="" />
              <div className="fids-card__team-meta">
                <span className="fids-card__team-main">
                  {homeHasPossession && <span className="fids-poss-dot" title="Possession" />}
                  {game.home.rank && <span className="fids-team__rank">#{game.home.rank}</span>}
                  <span className="fids-card__abbr">{game.home.abbr}</span>
                  <span className="fids-card__name">{game.home.shortName}</span>
                </span>
                <span className="fids-card__sub">
                  {game.home.record ? `(${game.home.record})` : game.neutralSite ? 'VS' : 'HOME'}
                </span>
              </div>
            </button>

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

        {!masked && game.winProb && game.state === 'in' && (
          <div
            className="fids-winprob"
            title={`Win Probability: ${game.away.abbr} ${game.winProb.awayPct}% · ${game.home.abbr} ${game.winProb.homePct}%`}
          >
            <div
              className="fids-winprob__away"
              style={{
                width: `${game.winProb.awayPct}%`,
                backgroundColor: game.away.color || '#626b7c',
              }}
            />
            <div
              className="fids-winprob__home"
              style={{
                width: `${game.winProb.homePct}%`,
                backgroundColor: game.home.color || '#f5b82e',
              }}
            />
          </div>
        )}

        <div className="fids-card__footer" title={[tvText, noteText].filter(Boolean).join(' · ')}>
          <div className="fids-card__footer-left">
            {masked && onRevealGame && (
              <button
                type="button"
                className="fids-reveal-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onRevealGame(game.id);
                }}
              >
                REVEAL SCORE
              </button>
            )}
            {hasBaseballDiamond && game.situation && (
              <BaseballDiamond
                onFirst={game.situation.onFirst}
                onSecond={game.situation.onSecond}
                onThird={game.situation.onThird}
                balls={game.situation.balls}
                strikes={game.situation.strikes}
                outs={game.situation.outs}
              />
            )}
            {tvText && (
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
            {game.dkLine && (() => {
              const ls = masked ? null : computeLineStatus(game);
              return (
                <button
                  type="button"
                  className={`fids-dk-pill fids-dk-pill--interactive ${pickMenuOpen ? 'fids-dk-pill--open' : ''}`}
                  title="Click to track a personal pick on this locked DraftKings line"
                  aria-expanded={pickMenuOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!onTogglePick) return;
                    setPinMenuOpen(false);
                    setPickMenuOpen((prev) => !prev);
                  }}
                >
                  <span className="fids-dk-pill__tag">DK</span>
                  {game.dkLine.details}
                  {ls?.atsLabel && <span className="fids-dk-pill__status">{ls.atsLabel}</span>}
                  {ls?.ouLabel && <span className="fids-dk-pill__status">{ls.ouLabel}</span>}
                </button>
              );
            })()}
            {gamePicks.map((p) => {
              const ev = masked ? { status: 'pending' as const, label: 'MASKED' } : evaluateUserPick(p, game);
              return (
                <span key={p.id} className={`fids-pick-badge fids-pick-status--${ev.status}`}>
                  {p.selectionLabel} · {ev.label}
                </span>
              );
            })}
            {starWatchBadges.map((b) => (
              <span
                key={b.id}
                className={`fids-starwatch-pill fids-starwatch-pill--${b.kind}`}
              >
                {b.label}
              </span>
            ))}
            {noteText && (
              <span className={`fids-note-text ${isRedZone ? 'fids-note-text--rz' : ''}`}>
                {noteText}
              </span>
            )}
          </div>
          <span className="fids-card__expand-hint">
            <span>{isExpanded ? 'HIDE' : 'BOX SCORE'}</span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="fids-chevron"
              aria-hidden="true"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </div>

      {pinMenuOpen && (
        <div
          className="fids-pin-strip"
          onClick={(e) => e.stopPropagation()}
          role="group"
          aria-label="Quick pin team selector"
        >
          <span>PIN:</span>
          <button
            type="button"
            className={`fids-chip ${awayFav ? 'fids-chip--fav' : 'fids-chip--add'}`}
            onClick={() => {
              onToggleFavorite({
                leagueId: game.leagueId,
                abbr: game.away.abbr,
                name: game.away.displayName,
              });
              setPinMenuOpen(false);
            }}
          >
            {awayFav ? '★ ' : '☆ '}
            {game.away.abbr}
          </button>
          <button
            type="button"
            className={`fids-chip ${homeFav ? 'fids-chip--fav' : 'fids-chip--add'}`}
            onClick={() => {
              onToggleFavorite({
                leagueId: game.leagueId,
                abbr: game.home.abbr,
                name: game.home.displayName,
              });
              setPinMenuOpen(false);
            }}
          >
            {homeFav ? '★ ' : '☆ '}
            {game.home.abbr}
          </button>
          <button
            type="button"
            className="fids-link-btn"
            onClick={() => setPinMenuOpen(false)}
          >
            CLOSE
          </button>
        </div>
      )}

      {pickMenuOpen && onTogglePick && (
        <div
          className="fids-pick-strip"
          onClick={(e) => e.stopPropagation()}
          role="group"
          aria-label="Track personal pick"
        >
          <span>TRACK PICK:</span>
          {pickOptions.map((opt) => {
            const active = gamePicks.some((p) => p.id === opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                className={`fids-chip ${active ? 'fids-chip--fav' : 'fids-chip--add'}`}
                onClick={() => {
                  onTogglePick({
                    id: opt.id,
                    gameId: game.id,
                    leagueId: game.leagueId,
                    matchup: `${game.away.abbr} @ ${game.home.abbr}`,
                    kind: opt.kind,
                    selectionLabel: opt.selectionLabel,
                    lineValue: opt.lineValue,
                    odds: opt.odds,
                    createdAt: Date.now(),
                  });
                }}
              >
                {active ? '✓ ' : '+ '}
                {opt.selectionLabel}
              </button>
            );
          })}
          <button
            type="button"
            className="fids-link-btn"
            onClick={() => setPickMenuOpen(false)}
          >
            DONE
          </button>
        </div>
      )}

      {isExpanded && !masked && (
        <GameDetailDrawer
          game={game}
          favoriteKeys={favoriteKeys}
          noSpoiler={noSpoiler}
          isRevealed={isRevealed}
          userPicks={userPicks}
          onToggleFavorite={onToggleFavorite}
          onOpenTeam={onOpenTeam}
          onOpenPlayer={onOpenPlayer}
          onTogglePick={onTogglePick}
          onLivePatch={onLivePatch}
        />
      )}
    </div>
  );
}
