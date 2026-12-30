import { useState } from 'react';
import { useGamePlayByPlay } from '../hooks/useGamePlayByPlay';
import { buildPickOptionsForGame } from '../services/espnApi';
import type {
  InjuryEntry,
  LastFiveEntry,
  LiveGameSummaryPatch,
  NormalizedGame,
  PlayerSelectionTarget,
  UserPick,
} from '../types/sports';
import { DriveChartPanel } from './DriveChartPanel';
import { FieldPositionBar } from './FieldPositionBar';
import { HighlightsPanel } from './HighlightsPanel';
import { PlayByPlayFeed } from './PlayByPlayFeed';
import { ScoringTimeline } from './ScoringTimeline';
import { ShotChartPanel } from './ShotChartPanel';
import { WinProbChart } from './WinProbChart';

type TelemetryTabId = 'plays' | 'drives' | 'shots' | 'box' | 'stats' | 'highlights' | 'matchup' | 'injuries';

interface GameTelemetryTabsProps {
  game: NormalizedGame;
  mode: 'drawer' | 'fullscreen' | 'split' | 'quad';
  noSpoiler?: boolean;
  isRevealed?: boolean;
  userPicks?: UserPick[];
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onTogglePick?: (pick: UserPick) => void;
}

function injuryPillClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('out') || s.includes('ir')) return 'fids-injury-pill fids-injury-pill--out';
  if (s.includes('doubt') || s.includes('quest')) return 'fids-injury-pill fids-injury-pill--q';
  return 'fids-injury-pill fids-injury-pill--dtd';
}

function shortInjuryStatus(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('out')) return 'OUT';
  if (s.includes('ir')) return 'IR';
  if (s.includes('doubt')) return 'DOUBT';
  if (s.includes('quest')) return 'Q';
  if (s.includes('day')) return 'DTD';
  return status.toUpperCase().slice(0, 8);
}

function InjuryColumn({
  abbr,
  color,
  entries,
}: {
  abbr: string;
  color?: string;
  entries: InjuryEntry[];
}) {
  return (
    <div className="fids-injuries-col">
      <div className="fids-injuries-col__head" style={{ borderLeftColor: color || '#303746' }}>
        {abbr} ({entries.length})
      </div>
      {entries.length > 0 ? (
        <ul className="fids-injuries-list">
          {entries.map((entry, idx) => (
            <li key={`${entry.player}-${idx}`} className="fids-injury-row">
              <span className={injuryPillClass(entry.status)}>
                {shortInjuryStatus(entry.status)}
              </span>
              <div className="fids-injury-row__body">
                <span className="fids-injury-row__player">
                  <strong>{entry.player}</strong>
                  {entry.position ? <span className="fids-injury-row__pos"> {entry.position}</span> : null}
                </span>
                {entry.detail && <span className="fids-injury-row__detail">{entry.detail}</span>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="fids-pbp__empty">No injuries reported.</div>
      )}
    </div>
  );
}

function LastFiveColumn({
  abbr,
  color,
  entries,
}: {
  abbr: string;
  color?: string;
  entries: LastFiveEntry[];
}) {
  return (
    <div className="fids-l5-col">
      <div className="fids-injuries-col__head" style={{ borderLeftColor: color || '#303746' }}>
        {abbr} LAST 5
      </div>
      {entries.length > 0 ? (
        <ul className="fids-l5-list">
          {entries.map((ev) => {
            const tone = ev.result === 'W' ? 'w' : ev.result === 'L' ? 'l' : 't';
            return (
              <li key={ev.id} className="fids-l5-row">
                <span className={`fids-form-pill fids-form-pill--${tone}`}>{ev.result}</span>
                <span className="fids-l5-date">{ev.dateLabel}</span>
                <span className="fids-l5-opp">
                  {ev.atVs} {ev.opponentAbbr}
                </span>
                <span className="fids-l5-score">{ev.score}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="fids-pbp__empty">No recent games.</div>
      )}
    </div>
  );
}

export function GameTelemetryTabs({
  game,
  mode,
  noSpoiler = false,
  isRevealed = false,
  userPicks = [],
  onLivePatch,
  onOpenPlayer,
  onTogglePick,
}: GameTelemetryTabsProps) {
  const feedData = useGamePlayByPlay(game, {
    enabled: true,
    livePollMs: 4_000,
    onLivePatch,
  });

  const isPre = game.state === 'pre';
  const masked = Boolean(noSpoiler && !isPre && !isRevealed);
  const awayInjCount = feedData.injuries?.away.length ?? 0;
  const homeInjCount = feedData.injuries?.home.length ?? 0;
  const totalInjCount = awayInjCount + homeInjCount;
  const hasStats = Boolean(
    (feedData.teamStats && feedData.teamStats.length > 0) ||
      (feedData.winProbSeries && feedData.winProbSeries.length >= 2),
  );
  const hasSplits = Boolean(
    game.away.homeRecord ||
      game.away.roadRecord ||
      game.home.homeRecord ||
      game.home.roadRecord ||
      game.away.confRecord ||
      game.home.confRecord,
  );
  const hasDrives = Boolean(!isPre && feedData.drives && feedData.drives.length > 0);
  const hasShots = Boolean(!isPre && feedData.shotChart && feedData.shotChart.length > 0);
  const hasHighlights = Boolean(!isPre && !masked && feedData.highlights && feedData.highlights.length > 0);
  const hasBetting = Boolean(feedData.bettingEdge);
  const hasMatchup = Boolean(feedData.matchupPreview || hasBetting || (isPre && hasSplits));
  const hasBox = Boolean(
    feedData.playerBoxScore &&
      (feedData.playerBoxScore.away.length > 0 || feedData.playerBoxScore.home.length > 0),
  );

  const tabs: Array<{ id: TelemetryTabId; label: string }> = [];
  if (!isPre) {
    tabs.push({ id: 'plays', label: 'PLAYS' });
    if (hasDrives && mode !== 'quad') {
      tabs.push({ id: 'drives', label: `DRIVES (${feedData.drives!.length})` });
    }
    if (hasShots && mode !== 'quad') {
      tabs.push({ id: 'shots', label: 'SHOTS' });
    }
    tabs.push({ id: 'box', label: game.sport === 'soccer' ? 'LINEUPS' : 'BOX SCORE' });
    tabs.push({ id: 'stats', label: 'TEAM STATS' });
    if (hasHighlights && mode !== 'quad') {
      tabs.push({ id: 'highlights', label: `HIGHLIGHTS (${feedData.highlights!.length})` });
    }
  }
  if (hasMatchup) {
    tabs.push({ id: 'matchup', label: 'MATCHUP' });
  }
  if (totalInjCount > 0) {
    tabs.push({ id: 'injuries', label: `INJURIES (${totalInjCount})` });
  }
  if (isPre && hasStats) {
    tabs.push({ id: 'stats', label: 'TEAM STATS' });
  }

  const defaultTab: TelemetryTabId = isPre
    ? hasMatchup
      ? 'matchup'
      : totalInjCount > 0
        ? 'injuries'
        : 'stats'
    : 'plays';

  const [selectedTab, setSelectedTab] = useState<TelemetryTabId | null>(null);
  const [boxSide, setBoxSide] = useState<'away' | 'home'>('away');

  if (tabs.length === 0) {
    if (isPre && feedData.isLoading) {
      return (
        <div className={`fids-tel fids-tel--${mode}`}>
          <div className="fids-pbp__empty">Loading matchup preview &amp; injury report...</div>
        </div>
      );
    }
    return null;
  }

  const activeTab: TelemetryTabId =
    selectedTab && tabs.some((t) => t.id === selectedTab) ? selectedTab : defaultTab;

  const isCompact = mode === 'split' || mode === 'quad';
  const showMetar = Boolean((mode === 'drawer' || mode === 'fullscreen') && feedData.metar?.rawCode);
  const showField = game.state === 'in' && Boolean(feedData.fieldPosition);
  const showRun = game.state === 'in' && Boolean(feedData.scoringRun);
  const showTimeline =
    !isPre &&
    mode !== 'quad' &&
    Boolean(feedData.scoringTimeline && feedData.scoringTimeline.length > 0);

  const activeBoxGroups =
    boxSide === 'away' ? feedData.playerBoxScore?.away ?? [] : feedData.playerBoxScore?.home ?? [];
  const activeBoxTeam = boxSide === 'away' ? game.away : game.home;
  const pickOptions = onTogglePick ? buildPickOptionsForGame(game) : [];

  return (
    <div className={`fids-tel fids-tel--${mode}`}>
      {showMetar && feedData.metar && (
        <div className="fids-metar-strip" title={feedData.metar.officials.length > 0 ? `Crew: ${feedData.metar.officials.join(', ')}` : undefined}>
          <span className="fids-metar-strip__code">{feedData.metar.rawCode}</span>
        </div>
      )}

      {showField && feedData.fieldPosition && (
        <FieldPositionBar game={game} field={feedData.fieldPosition} compact={isCompact} />
      )}

      {showRun && feedData.scoringRun && (
        <div className="fids-run-strip">
          <span
            className="fids-run-pill"
            style={{ borderLeftColor: feedData.scoringRun.teamColor || '#f5b82e' }}
          >
            HOT RUN &middot; {feedData.scoringRun.label}
          </span>
        </div>
      )}

      {tabs.length > 1 || feedData.isLiveStreaming ? (
        <div className="fids-tel-tabs" role="tablist" aria-label="Game telemetry sections">
          <div className="fids-tel-tabs__group">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`fids-tel-tab ${activeTab === tab.id ? 'fids-tel-tab--active' : ''}`}
                onClick={() => setSelectedTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {feedData.isLiveStreaming && (
            <span className="fids-tel-live" title="Streaming summary every 4s">
              <span className="fids-led fids-led--green" aria-hidden="true" />
              {mode === 'quad' ? '4S' : 'LIVE · 4S'}
            </span>
          )}
        </div>
      ) : null}

      <div className="fids-tel-body">
        {activeTab === 'plays' && (
          <PlayByPlayFeed
            game={game}
            mode={mode}
            feedData={feedData}
            timelineCount={showTimeline && feedData.scoringTimeline ? feedData.scoringTimeline.length : 0}
            timelineContent={
              showTimeline && feedData.scoringTimeline ? (
                <ScoringTimeline
                  game={game}
                  events={feedData.scoringTimeline}
                  totalPeriods={feedData.totalPeriods}
                  compact={isCompact}
                />
              ) : undefined
            }
          />
        )}

        {activeTab === 'drives' && feedData.drives && (
          <DriveChartPanel game={game} drives={feedData.drives} />
        )}

        {activeTab === 'shots' && feedData.shotChart && (
          <ShotChartPanel game={game} shots={feedData.shotChart} compact={isCompact} />
        )}

        {activeTab === 'highlights' && feedData.highlights && (
          <HighlightsPanel clips={feedData.highlights} compact={isCompact} />
        )}

        {activeTab === 'matchup' && (
          <div className="fids-matchup">
            {feedData.bettingEdge && (
              <div className="fids-betting-edge">
                <div className="fids-betting-edge__head">
                  <span>{feedData.bettingEdge.provider.toUpperCase()} &middot; LINE &amp; ATS EDGE</span>
                  {feedData.bettingEdge.edgeTeamAbbr && typeof feedData.bettingEdge.edgePct === 'number' && (
                    <span className="fids-edge-pill">
                      MODEL EDGE: {feedData.bettingEdge.edgeTeamAbbr} +{feedData.bettingEdge.edgePct}%
                    </span>
                  )}
                </div>

                <div className="fids-betting-edge__grid">
                  {(feedData.bettingEdge.openSpread || feedData.bettingEdge.currentSpread) && (
                    <div className="fids-edge-cell">
                      <span className="fids-edge-cell__lbl">SPREAD</span>
                      <span className="fids-edge-cell__val">
                        {feedData.bettingEdge.openSpread && feedData.bettingEdge.currentSpread
                          ? `${feedData.bettingEdge.openSpread} → ${feedData.bettingEdge.currentSpread}`
                          : feedData.bettingEdge.currentSpread || feedData.bettingEdge.openSpread}
                      </span>
                      {feedData.bettingEdge.spreadMove && (
                        <span className="fids-edge-cell__sub">{feedData.bettingEdge.spreadMove}</span>
                      )}
                    </div>
                  )}

                  {(feedData.bettingEdge.openTotal || feedData.bettingEdge.currentTotal) && (
                    <div className="fids-edge-cell">
                      <span className="fids-edge-cell__lbl">TOTAL (O/U)</span>
                      <span className="fids-edge-cell__val">
                        {feedData.bettingEdge.openTotal && feedData.bettingEdge.currentTotal
                          ? `${feedData.bettingEdge.openTotal} → ${feedData.bettingEdge.currentTotal}`
                          : feedData.bettingEdge.currentTotal || feedData.bettingEdge.openTotal}
                      </span>
                      {feedData.bettingEdge.totalMove && (
                        <span className="fids-edge-cell__sub">{feedData.bettingEdge.totalMove}</span>
                      )}
                    </div>
                  )}

                  {(feedData.bettingEdge.currentAwayML || feedData.bettingEdge.currentHomeML) && (
                    <div className="fids-edge-cell">
                      <span className="fids-edge-cell__lbl">MONEYLINE</span>
                      <span className="fids-edge-cell__val">
                        {game.away.abbr} {feedData.bettingEdge.currentAwayML ?? '—'} &middot;{' '}
                        {game.home.abbr} {feedData.bettingEdge.currentHomeML ?? '—'}
                      </span>
                      {typeof feedData.bettingEdge.awayImpliedPct === 'number' &&
                        typeof feedData.bettingEdge.homeImpliedPct === 'number' && (
                          <span className="fids-edge-cell__sub">
                            IMPLIED {feedData.bettingEdge.awayImpliedPct}% / {feedData.bettingEdge.homeImpliedPct}%
                          </span>
                        )}
                    </div>
                  )}

                  {(feedData.bettingEdge.awayAtsRecord || feedData.bettingEdge.homeAtsRecord) && (
                    <div className="fids-edge-cell">
                      <span className="fids-edge-cell__lbl">ATS RECORD</span>
                      <span className="fids-edge-cell__val">
                        {game.away.abbr} {feedData.bettingEdge.awayAtsRecord ?? '—'} &middot;{' '}
                        {game.home.abbr} {feedData.bettingEdge.homeAtsRecord ?? '—'}
                      </span>
                    </div>
                  )}
                </div>

                {onTogglePick && pickOptions.length > 0 && (
                  <div className="fids-betting-edge__picks">
                    {pickOptions.map((opt) => {
                      const active = userPicks.some((p) => p.id === opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`fids-chip ${active ? 'fids-chip--fav' : 'fids-chip--add'}`}
                          onClick={() =>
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
                            })
                          }
                        >
                          {active ? '✓ ' : '+ '}
                          {opt.selectionLabel}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {feedData.matchupPreview?.predictor && (
              <div className="fids-predictor">
                <div className="fids-predictor__head">
                  <span style={{ color: game.away.color || '#cbd5e1' }}>
                    {game.away.abbr} {feedData.matchupPreview.predictor.awayPct}%
                  </span>
                  <span className="fids-predictor__label">MATCHUP PREDICTOR</span>
                  <span style={{ color: game.home.color || '#f5b82e' }}>
                    {game.home.abbr} {feedData.matchupPreview.predictor.homePct}%
                  </span>
                </div>
                <div className="fids-statbar-track" aria-hidden="true">
                  <div
                    className="fids-statbar-fill"
                    style={{
                      width: `${feedData.matchupPreview.predictor.awayPct}%`,
                      backgroundColor: game.away.color || '#626b7c',
                    }}
                  />
                  <div
                    className="fids-statbar-fill"
                    style={{
                      width: `${feedData.matchupPreview.predictor.homePct}%`,
                      backgroundColor: game.home.color || '#f5b82e',
                    }}
                  />
                </div>
              </div>
            )}

            {hasSplits && (
              <div className="fids-splits-grid">
                <div className="fids-split-box" style={{ borderLeftColor: game.away.color || '#303746' }}>
                  <div className="fids-split-box__team">{game.away.abbr} SPLITS</div>
                  <div className="fids-split-box__vals">
                    <span>OVR <strong>{game.away.record ?? '—'}</strong></span>
                    {game.away.roadRecord && <span>ROAD <strong>{game.away.roadRecord}</strong></span>}
                    {game.away.homeRecord && <span>HOME <strong>{game.away.homeRecord}</strong></span>}
                    {game.away.confRecord && <span>CONF <strong>{game.away.confRecord}</strong></span>}
                  </div>
                </div>
                <div className="fids-split-box" style={{ borderLeftColor: game.home.color || '#303746' }}>
                  <div className="fids-split-box__team">{game.home.abbr} SPLITS</div>
                  <div className="fids-split-box__vals">
                    <span>OVR <strong>{game.home.record ?? '—'}</strong></span>
                    {game.home.homeRecord && <span>HOME <strong>{game.home.homeRecord}</strong></span>}
                    {game.home.roadRecord && <span>ROAD <strong>{game.home.roadRecord}</strong></span>}
                    {game.home.confRecord && <span>CONF <strong>{game.home.confRecord}</strong></span>}
                  </div>
                </div>
              </div>
            )}

            {(feedData.matchupPreview?.seriesSummary ||
              (feedData.matchupPreview?.h2hGames && feedData.matchupPreview.h2hGames.length > 0)) && (
              <div className="fids-h2h-box">
                <div className="fids-h2h-box__head">
                  <span>{feedData.matchupPreview?.seriesTitle?.toUpperCase() || 'HEAD-TO-HEAD'}</span>
                  {feedData.matchupPreview?.seriesSummary && (
                    <span className="fids-h2h-box__summary">
                      {feedData.matchupPreview.seriesSummary.toUpperCase()}
                    </span>
                  )}
                </div>
                {feedData.matchupPreview?.h2hGames && feedData.matchupPreview.h2hGames.length > 0 && (
                  <ul className="fids-h2h-list">
                    {feedData.matchupPreview.h2hGames.map((hg) => (
                      <li key={hg.id} className="fids-h2h-row">
                        <span className="fids-l5-date">{hg.dateLabel}</span>
                        <span className="fids-h2h-score">
                          <strong className={hg.winnerAbbr === hg.awayAbbr ? 'fids-h2h-win' : ''}>
                            {hg.awayAbbr} {hg.awayScore}
                          </strong>
                          <span className="fids-h2h-sep">@</span>
                          <strong className={hg.winnerAbbr === hg.homeAbbr ? 'fids-h2h-win' : ''}>
                            {hg.homeAbbr} {hg.homeScore}
                          </strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {feedData.matchupPreview?.lastFive && (
              <div className="fids-l5-grid">
                <LastFiveColumn
                  abbr={game.away.abbr}
                  color={game.away.color}
                  entries={feedData.matchupPreview.lastFive.away}
                />
                <LastFiveColumn
                  abbr={game.home.abbr}
                  color={game.home.color}
                  entries={feedData.matchupPreview.lastFive.home}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'box' && (
          <div className="fids-boxscore">
            {hasBox ? (
              <>
                <div className="fids-boxscore-subtabs" role="group" aria-label="Select team box score">
                  <button
                    type="button"
                    className={`fids-pbp__btn ${boxSide === 'away' ? 'fids-pbp__btn--active' : ''}`}
                    onClick={() => setBoxSide('away')}
                  >
                    <span
                      className="fids-boxscore-dot"
                      style={{ backgroundColor: game.away.color || '#626b7c' }}
                    />
                    {game.away.abbr} ({game.away.shortName})
                  </button>
                  <button
                    type="button"
                    className={`fids-pbp__btn ${boxSide === 'home' ? 'fids-pbp__btn--active' : ''}`}
                    onClick={() => setBoxSide('home')}
                  >
                    <span
                      className="fids-boxscore-dot"
                      style={{ backgroundColor: game.home.color || '#f5b82e' }}
                    />
                    {game.home.abbr} ({game.home.shortName})
                  </button>
                </div>

                {activeBoxGroups.length > 0 ? (
                  activeBoxGroups.map((group) => (
                    <div key={group.title} className="fids-boxscore-group">
                      {activeBoxGroups.length > 1 && (
                        <div className="fids-boxscore-group__title">{group.title}</div>
                      )}
                      <div className="fids-linescore-wrap">
                        <table className="fids-boxscore-table">
                          <thead>
                            <tr>
                              <th>PLAYER</th>
                              {group.columns.map((col) => (
                                <th key={col}>{col}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {group.rows.map((row) => {
                              const canOpenPlayer = Boolean(onOpenPlayer && /^\d+$/.test(row.id));
                              return (
                                <tr key={row.id} className={row.starter ? 'fids-boxscore-row--starter' : ''}>
                                  <td className="fids-boxscore-player">
                                    {canOpenPlayer ? (
                                      <button
                                        type="button"
                                        className="fids-team-link"
                                        onClick={() =>
                                          onOpenPlayer!({
                                            leagueId: game.leagueId,
                                            athleteId: row.id,
                                            name: row.name,
                                            teamAbbr: activeBoxTeam.abbr,
                                            teamColor: activeBoxTeam.color,
                                            position: row.position,
                                            jersey: row.jersey,
                                          })
                                        }
                                      >
                                        {row.name}
                                      </button>
                                    ) : (
                                      <span>{row.name}</span>
                                    )}
                                    {row.position && game.sport !== 'soccer' && (
                                      <span className="fids-boxscore-pos">{row.position}</span>
                                    )}
                                  </td>
                                  {row.stats.map((val, i) => (
                                    <td key={`${row.id}-${i}`}>{val}</td>
                                  ))}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                      {group.dnpNames && group.dnpNames.length > 0 && (
                        <div className="fids-boxscore-dnp">
                          <strong>DNP:</strong> {group.dnpNames.join(', ')}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="fids-pbp__empty">No player stats posted for this team yet.</div>
                )}
              </>
            ) : (
              <div className="fids-pbp__empty">
                {feedData.isLoading
                  ? 'Loading player box score...'
                  : 'Player box score is not available for this event yet.'}
              </div>
            )}
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="fids-teamstats">
            {feedData.winProbSeries && feedData.winProbSeries.length >= 2 && (
              <WinProbChart game={game} series={feedData.winProbSeries} compact={isCompact} />
            )}

            {feedData.teamStats && feedData.teamStats.length > 0 ? (
              <div className="fids-teamstats-list">
                <div className="fids-teamstats-head">
                  <span style={{ color: game.away.color || '#cbd5e1' }}>{game.away.abbr}</span>
                  <span>{isPre ? 'SEASON AVERAGES' : 'TEAM COMPARISON'}</span>
                  <span style={{ color: game.home.color || '#f5b82e' }}>{game.home.abbr}</span>
                </div>
                {feedData.teamStats.map((stat) => {
                  const hasNums =
                    typeof stat.awayNum === 'number' &&
                    typeof stat.homeNum === 'number' &&
                    stat.awayNum >= 0 &&
                    stat.homeNum >= 0;
                  const total = hasNums ? stat.awayNum! + stat.homeNum! : 0;
                  const awayPct = hasNums && total > 0 ? (stat.awayNum! / total) * 100 : 50;
                  const homePct = hasNums && total > 0 ? (stat.homeNum! / total) * 100 : 50;

                  let awayLeads = false;
                  let homeLeads = false;
                  if (hasNums && stat.awayNum !== stat.homeNum) {
                    if (stat.lowerIsBetter) {
                      awayLeads = stat.awayNum! < stat.homeNum!;
                      homeLeads = stat.homeNum! < stat.awayNum!;
                    } else {
                      awayLeads = stat.awayNum! > stat.homeNum!;
                      homeLeads = stat.homeNum! > stat.awayNum!;
                    }
                  }

                  return (
                    <div key={stat.name} className="fids-statbar-row">
                      <div className="fids-statbar-row__top">
                        <span className={`fids-statbar-val ${awayLeads ? 'fids-statbar-val--lead' : ''}`}>
                          {stat.awayValue}
                        </span>
                        <span className="fids-statbar-label">{stat.label}</span>
                        <span className={`fids-statbar-val ${homeLeads ? 'fids-statbar-val--lead' : ''}`}>
                          {stat.homeValue}
                        </span>
                      </div>
                      {hasNums && total > 0 && (
                        <div className="fids-statbar-track" aria-hidden="true">
                          <div
                            className="fids-statbar-fill fids-statbar-fill--away"
                            style={{
                              width: `${awayPct}%`,
                              backgroundColor: awayLeads
                                ? game.away.color || '#cbd5e1'
                                : 'rgba(148, 163, 184, 0.35)',
                            }}
                          />
                          <div
                            className="fids-statbar-fill fids-statbar-fill--home"
                            style={{
                              width: `${homePct}%`,
                              backgroundColor: homeLeads
                                ? game.home.color || '#f5b82e'
                                : 'rgba(148, 163, 184, 0.35)',
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              !feedData.winProbSeries && (
                <div className="fids-pbp__empty">
                  {feedData.isLoading ? 'Loading team stats...' : 'No team stats posted yet.'}
                </div>
              )
            )}
          </div>
        )}

        {activeTab === 'injuries' && feedData.injuries && (
          <div className="fids-injuries-grid">
            <InjuryColumn
              abbr={game.away.abbr}
              color={game.away.color}
              entries={feedData.injuries.away}
            />
            <InjuryColumn
              abbr={game.home.abbr}
              color={game.home.color}
              entries={feedData.injuries.home}
            />
          </div>
        )}
      </div>
    </div>
  );
}
