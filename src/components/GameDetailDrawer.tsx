import { makeFavoriteKey } from '../types/sports';
import type {
  FavoriteTeam,
  LiveGameSummaryPatch,
  NormalizedGame,
  PlayerSelectionTarget,
  TeamSelectionTarget,
  UserPick,
} from '../types/sports';
import { GameTelemetryTabs } from './GameTelemetryTabs';

interface GameDetailDrawerProps {
  game: NormalizedGame;
  favoriteKeys: Set<string>;
  noSpoiler?: boolean;
  isRevealed?: boolean;
  userPicks?: UserPick[];
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onOpenTeam?: (target: TeamSelectionTarget) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onTogglePick?: (pick: UserPick) => void;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
}

function getPeriodHeader(
  sport: NormalizedGame['sport'],
  leagueId: NormalizedGame['leagueId'],
  index: number,
): string {
  if (sport === 'baseball') {
    return String(index + 1);
  }
  if (sport === 'hockey') {
    if (index < 3) return `P${index + 1}`;
    if (index === 3) return 'OT';
    return 'SO';
  }
  if (leagueId === 'cbb') {
    if (index < 2) return `H${index + 1}`;
    return index === 2 ? 'OT' : `${index - 1}OT`;
  }
  if (index < 4) return `Q${index + 1}`;
  return index === 4 ? 'OT' : `${index - 3}OT`;
}

function formatUtcKickoff(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'TBD';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  })
    .format(new Date(ms))
    .toUpperCase()
    .concat(' UTC');
}

function formatLocalKickoff(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'TBD';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })
    .format(new Date(ms))
    .toUpperCase();
}

function renderLinescorePanel(
  game: NormalizedGame,
  onOpenPlayer?: (target: PlayerSelectionTarget) => void,
) {
  if (game.leaderboard && game.leaderboard.length > 0) {
    const isGolf = game.sport === 'golf';
    return (
      <div className="fids-panel">
        <h3 className="fids-panel__title">
          {isGolf ? 'LEADERBOARD (TOP 20)' : 'RUNNING ORDER (TOP 20)'}
        </h3>
        <div className="fids-linescore-wrap">
          <table className="fids-leaderboard-table">
            <thead>
              <tr>
                <th>POS</th>
                <th>{isGolf ? 'GOLFER' : 'DRIVER'}</th>
                <th>{isGolf ? 'TOT' : 'POS'}</th>
                {isGolf && <th>THRU</th>}
                {isGolf && <th className="fids-col-wide">RDS</th>}
              </tr>
            </thead>
            <tbody>
              {game.leaderboard.map((entry, idx) => {
                const canOpen = Boolean(onOpenPlayer && entry.athleteId && /^\d+$/.test(entry.athleteId));
                return (
                  <tr key={`${entry.pos}-${entry.name}-${idx}`}>
                    <td className="fids-standings-rank">{entry.pos}</td>
                    <td className="fids-standings-team">
                      {entry.flag && <img src={entry.flag} alt="" className="fids-standings-logo" />}
                      {canOpen ? (
                        <button
                          type="button"
                          className="fids-team-link"
                          onClick={() =>
                            onOpenPlayer!({
                              leagueId: game.leagueId,
                              athleteId: entry.athleteId!,
                              name: entry.name,
                            })
                          }
                        >
                          {entry.name}
                        </button>
                      ) : (
                        <span>{entry.name}</span>
                      )}
                    </td>
                    <td className="fids-standings-rec">{entry.score}</td>
                    {isGolf && <td>{entry.thru ?? '—'}</td>}
                    {isGolf && <td className="fids-col-wide">{entry.rounds?.join(' · ') ?? '—'}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const maxPeriods = Math.max(game.away.linescores.length, game.home.linescores.length);

  if (game.sport === 'soccer') {
    const hasEvents = game.soccerEvents.length > 0;
    const hasStats = game.away.stats.length > 0 || game.home.stats.length > 0;

    return (
      <div className="fids-panel">
        <h3 className="fids-panel__title">
          {game.state === 'pre' ? 'MATCH PREVIEW' : 'MATCH EVENTS & STATS'}
        </h3>

        {hasEvents ? (
          <div className="fids-events-list">
            {game.soccerEvents.map((ev, idx) => {
              const badgeText =
                ev.type === 'red-card'
                  ? 'RED'
                  : ev.type === 'own-goal'
                    ? 'OG'
                    : ev.type === 'penalty'
                      ? 'PEN'
                      : 'GOAL';
              const badgeClass =
                ev.type === 'red-card'
                  ? 'fids-event-item__badge fids-event-item__badge--red'
                  : ev.type === 'own-goal'
                    ? 'fids-event-item__badge fids-event-item__badge--og'
                    : 'fids-event-item__badge';

              return (
                <div key={`${ev.minute}-${ev.player}-${idx}`} className="fids-event-item">
                  <span className="fids-event-item__min">{ev.minute}</span>
                  <span className={badgeClass}>{badgeText}</span>
                  <span>
                    {ev.player}
                    {ev.teamAbbr ? ` (${ev.teamAbbr})` : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="fids-meta-list">
            <span className="fids-meta-label">STATUS</span>
            <span className="fids-meta-value">
              {game.state === 'pre'
                ? 'Kickoff scheduled — match events appear here once live.'
                : 'No goals or red cards recorded.'}
            </span>
            {game.odds && (
              <>
                <span className="fids-meta-label">LINE</span>
                <span className="fids-meta-value fids-meta-value--amber">{game.odds}</span>
              </>
            )}
          </div>
        )}

        {hasStats && (
          <div className="fids-stats-strip">
            {game.away.stats.length > 0 && (
              <span>
                <strong>{game.away.abbr}:</strong>{' '}
                {game.away.stats.map((s) => `${s.label} ${s.value}`).join(' · ')}
              </span>
            )}
            {game.home.stats.length > 0 && (
              <span>
                <strong>{game.home.abbr}:</strong>{' '}
                {game.home.stats.map((s) => `${s.label} ${s.value}`).join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  if (maxPeriods > 0) {
    const indices = Array.from({ length: maxPeriods }, (_, i) => i);
    const showRhe = game.sport === 'baseball';
    return (
      <div className="fids-panel">
        <h3 className="fids-panel__title">
          {showRhe ? 'INNING LINE SCORE' : 'PERIOD BREAKDOWN'}
        </h3>
        <div className="fids-linescore-wrap">
          <table className="fids-linescore">
            <thead>
              <tr>
                <th>TEAM</th>
                {indices.map((i) => (
                  <th key={i}>{getPeriodHeader(game.sport, game.leagueId, i)}</th>
                ))}
                <th>{showRhe ? 'R' : 'T'}</th>
                {showRhe && <th>H</th>}
                {showRhe && <th>E</th>}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="fids-linescore__team">
                  {game.away.rank ? `#${game.away.rank} ` : ''}
                  {game.away.abbr}
                </td>
                {indices.map((i) => (
                  <td key={i}>{game.away.linescores[i] ?? '—'}</td>
                ))}
                <td className="fids-linescore__total">
                  {game.state === 'pre' ? '—' : game.away.score}
                </td>
                {showRhe && <td>{game.away.hits ?? '—'}</td>}
                {showRhe && <td>{game.away.errors ?? '—'}</td>}
              </tr>
              <tr>
                <td className="fids-linescore__team">
                  {game.home.rank ? `#${game.home.rank} ` : ''}
                  {game.home.abbr}
                </td>
                {indices.map((i) => (
                  <td key={i}>{game.home.linescores[i] ?? '—'}</td>
                ))}
                <td className="fids-linescore__total">
                  {game.state === 'pre' ? '—' : game.home.score}
                </td>
                {showRhe && <td>{game.home.hits ?? '—'}</td>}
                {showRhe && <td>{game.home.errors ?? '—'}</td>}
              </tr>
            </tbody>
          </table>
        </div>

        {(game.away.stats.length > 0 || game.home.stats.length > 0) && (
          <div className="fids-stats-strip">
            {game.away.stats.length > 0 && (
              <span>
                <strong>{game.away.abbr}:</strong>{' '}
                {game.away.stats.map((s) => `${s.label} ${s.value}`).join(' · ')}
              </span>
            )}
            {game.home.stats.length > 0 && (
              <span>
                <strong>{game.home.abbr}:</strong>{' '}
                {game.home.stats.map((s) => `${s.label} ${s.value}`).join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fids-panel">
      <h3 className="fids-panel__title">PREGAME BRIEF</h3>
      <div className="fids-meta-list">
        <span className="fids-meta-label">START</span>
        <span className="fids-meta-value">{formatLocalKickoff(game.startTimeIso)}</span>
        <span className="fids-meta-label">UTC</span>
        <span className="fids-meta-value">{formatUtcKickoff(game.startTimeIso)}</span>
        <span className="fids-meta-label">RECORDS</span>
        <span className="fids-meta-value">
          {game.away.abbr} ({game.away.record ?? '—'}
          {game.away.roadRecord ? `, Road ${game.away.roadRecord}` : ''}) {game.neutralSite ? 'vs' : '@'}{' '}
          {game.home.abbr} ({game.home.record ?? '—'}
          {game.home.homeRecord ? `, Home ${game.home.homeRecord}` : ''})
        </span>
        {game.odds && (
          <>
            <span className="fids-meta-label">LINE</span>
            <span className="fids-meta-value fids-meta-value--amber">{game.odds}</span>
          </>
        )}
      </div>
    </div>
  );
}

export function GameDetailDrawer({
  game,
  favoriteKeys,
  noSpoiler = false,
  isRevealed = false,
  userPicks = [],
  onToggleFavorite,
  onOpenTeam,
  onOpenPlayer,
  onTogglePick,
  onLivePatch,
}: GameDetailDrawerProps) {
  const awayKey = makeFavoriteKey(game.leagueId, game.away.abbr);
  const homeKey = makeFavoriteKey(game.leagueId, game.home.abbr);
  const awayPinned = favoriteKeys.has(awayKey);
  const homePinned = favoriteKeys.has(homeKey);
  const hasLeaders = game.away.leaders.length > 0 || game.home.leaders.length > 0;

  return (
    <div className="fids-drawer" role="region" aria-label={`${game.away.displayName} vs ${game.home.displayName} details`}>
      <div className="fids-drawer__top">
        <div>
          <span className="fids-drawer__matchup">
            {game.away.rank ? `#${game.away.rank} ` : ''}
            {onOpenTeam ? (
              <button
                type="button"
                className="fids-team-link"
                onClick={() =>
                  onOpenTeam({
                    leagueId: game.leagueId,
                    teamId: game.away.id,
                    abbr: game.away.abbr,
                    displayName: game.away.displayName,
                    logo: game.away.logo,
                    color: game.away.color,
                  })
                }
              >
                {game.away.displayName}
              </button>
            ) : (
              game.away.displayName
            )}
            {game.away.record ? ` (${game.away.record})` : ''}
            {game.neutralSite ? ' VS ' : ' @ '}
            {game.home.rank ? `#${game.home.rank} ` : ''}
            {onOpenTeam ? (
              <button
                type="button"
                className="fids-team-link"
                onClick={() =>
                  onOpenTeam({
                    leagueId: game.leagueId,
                    teamId: game.home.id,
                    abbr: game.home.abbr,
                    displayName: game.home.displayName,
                    logo: game.home.logo,
                    color: game.home.color,
                  })
                }
              >
                {game.home.displayName}
              </button>
            ) : (
              game.home.displayName
            )}
            {game.home.record ? ` (${game.home.record})` : ''}
          </span>
          <span className="fids-drawer__status-detail">{game.statusDetail}</span>
        </div>

        <div className="fids-drawer__pins">
          <button
            type="button"
            className={`fids-chip ${awayPinned ? 'fids-chip--fav' : 'fids-chip--add'}`}
            onClick={() =>
              onToggleFavorite({
                leagueId: game.leagueId,
                abbr: game.away.abbr,
                name: game.away.displayName,
              })
            }
          >
            {awayPinned ? '★ PINNED ' : '☆ PIN '}
            {game.away.abbr}
          </button>
          <button
            type="button"
            className={`fids-chip ${homePinned ? 'fids-chip--fav' : 'fids-chip--add'}`}
            onClick={() =>
              onToggleFavorite({
                leagueId: game.leagueId,
                abbr: game.home.abbr,
                name: game.home.displayName,
              })
            }
          >
            {homePinned ? '★ PINNED ' : '☆ PIN '}
            {game.home.abbr}
          </button>
        </div>
      </div>

      <div className="fids-drawer__grid">
        {renderLinescorePanel(game, onOpenPlayer)}

        <div className="fids-panel">
          <h3 className="fids-panel__title">VENUE, BROADCAST &amp; TELEMETRY</h3>
          <div className="fids-meta-list">
            <span className="fids-meta-label">VENUE</span>
            <span className="fids-meta-value">
              {game.venue
                ? `${game.venue.name}${game.venue.location ? ` · ${game.venue.location}` : ''}`
                : 'TBD'}
              {game.venue?.indoor === true
                ? ' (Indoor)'
                : game.venue?.indoor === false
                  ? ' (Outdoor)'
                  : ''}
            </span>

            {game.venue?.attendance && (
              <>
                <span className="fids-meta-label">ATTEND</span>
                <span className="fids-meta-value">
                  {game.venue.attendance.toLocaleString()}
                </span>
              </>
            )}

            <span className="fids-meta-label">WHERE TO WATCH</span>
            <span className="fids-meta-value fids-meta-value--amber">
              {game.broadcasts.length > 0 ? game.broadcasts.join(' · ') : 'Local / TBD'}
            </span>

            {game.note && (
              <>
                <span className="fids-meta-label">NOTE</span>
                <span className="fids-meta-value">{game.note}</span>
              </>
            )}

            {game.state === 'in' && game.situation?.isRedZone && (
              <>
                <span className="fids-meta-label">ALERT</span>
                <span className="fids-meta-value fids-meta-value--red">
                  RED ZONE {game.situation.downDistance ? `· ${game.situation.downDistance}` : ''}
                </span>
              </>
            )}

            {game.state === 'in' && game.situation?.lastPlay && (
              <>
                <span className="fids-meta-label">LAST PLAY</span>
                <span className="fids-meta-value">{game.situation.lastPlay}</span>
              </>
            )}

            {game.headline && (
              <>
                <span className="fids-meta-label">RECAP</span>
                <span className="fids-meta-value">{game.headline}</span>
              </>
            )}

            {game.dkLine ? (
              <>
                <span className="fids-meta-label">DK LINE</span>
                <span className="fids-meta-value fids-meta-value--amber">
                  {game.dkLine.details}
                  {game.dkLine.awayML && game.dkLine.homeML
                    ? ` · ML ${game.away.abbr} ${game.dkLine.awayML} / ${game.home.abbr} ${game.dkLine.homeML}`
                    : ''}
                  {' '}(Start)
                </span>
              </>
            ) : (
              game.odds &&
              game.state === 'pre' && (
                <>
                  <span className="fids-meta-label">ODDS</span>
                  <span className="fids-meta-value fids-meta-value--amber">{game.odds}</span>
                </>
              )
            )}
          </div>

          {hasLeaders && (
            <div className="fids-leaders-grid">
              <div>
                <div className="fids-leader-col__head">{game.away.abbr} LEADERS</div>
                {game.away.leaders.length > 0 ? (
                  game.away.leaders.map((leader) => (
                    <div key={`${game.away.abbr}-${leader.category}`} className="fids-leader-row">
                      <span>{leader.category}: </span>
                      {onOpenPlayer && leader.athleteId ? (
                        <button
                          type="button"
                          className="fids-team-link"
                          onClick={() =>
                            onOpenPlayer({
                              leagueId: game.leagueId,
                              athleteId: leader.athleteId!,
                              name: leader.athlete,
                              teamAbbr: game.away.abbr,
                              teamColor: game.away.color,
                            })
                          }
                        >
                          <strong>{leader.athlete}</strong>
                        </button>
                      ) : (
                        <strong>{leader.athlete}</strong>
                      )}{' '}
                      ({leader.value})
                    </div>
                  ))
                ) : (
                  <div className="fids-leader-row">—</div>
                )}
              </div>
              <div>
                <div className="fids-leader-col__head">{game.home.abbr} LEADERS</div>
                {game.home.leaders.length > 0 ? (
                  game.home.leaders.map((leader) => (
                    <div key={`${game.home.abbr}-${leader.category}`} className="fids-leader-row">
                      <span>{leader.category}: </span>
                      {onOpenPlayer && leader.athleteId ? (
                        <button
                          type="button"
                          className="fids-team-link"
                          onClick={() =>
                            onOpenPlayer({
                              leagueId: game.leagueId,
                              athleteId: leader.athleteId!,
                              name: leader.athlete,
                              teamAbbr: game.home.abbr,
                              teamColor: game.home.color,
                            })
                          }
                        >
                          <strong>{leader.athlete}</strong>
                        </button>
                      ) : (
                        <strong>{leader.athlete}</strong>
                      )}{' '}
                      ({leader.value})
                    </div>
                  ))
                ) : (
                  <div className="fids-leader-row">—</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <GameTelemetryTabs
        game={game}
        mode="drawer"
        noSpoiler={noSpoiler}
        isRevealed={isRevealed}
        userPicks={userPicks}
        onOpenPlayer={onOpenPlayer}
        onTogglePick={onTogglePick}
        onLivePatch={onLivePatch}
      />
    </div>
  );
}
