import { Fragment, useEffect, useState } from 'react';
import { LEAGUE_BY_ID } from '../config/leagues';
import { PLAYOFF_SUPPORTED_LEAGUES } from '../services/playoffsApi';
import {
  COLLEGE_LEAGUES_WITH_BOTH,
  RANKINGS_SUPPORTED_LEAGUES,
  fetchLeagueTableOrRankings,
  getPlayoffCutLine,
} from '../services/standingsApi';
import type { BoardRankingsData } from '../services/standingsApi';
import { makeFavoriteKey } from '../types/sports';
import type { FavoriteTeam, LeagueId, TeamSelectionTarget } from '../types/sports';
import { PlayoffPictureView } from './PlayoffPictureView';

interface RankingsDrawerProps {
  initialLeague?: LeagueId;
  favoriteKeys: Set<string>;
  noSpoiler?: boolean;
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onOpenTeam: (target: TeamSelectionTarget) => void;
  onClose: () => void;
}

export function RankingsDrawer({
  initialLeague = 'cbb',
  favoriteKeys,
  noSpoiler = false,
  onToggleFavorite,
  onOpenTeam,
  onClose,
}: RankingsDrawerProps) {
  const defaultLeague = RANKINGS_SUPPORTED_LEAGUES.includes(initialLeague) ? initialLeague : 'cbb';
  const [leagueId, setLeagueId] = useState<LeagueId>(defaultLeague);
  const [subMode, setSubMode] = useState<'rankings' | 'standings' | 'playoffs'>('rankings');
  const [selectedConf, setSelectedConf] = useState<string>('ALL');
  const [data, setData] = useState<BoardRankingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supportsBoth = COLLEGE_LEAGUES_WITH_BOTH.includes(leagueId);
  const supportsPlayoffs = PLAYOFF_SUPPORTED_LEAGUES.includes(leagueId);
  const showingPlayoffs = supportsPlayoffs && subMode === 'playoffs';
  const effectiveMode: 'rankings' | 'standings' | undefined = supportsBoth
    ? subMode === 'standings'
      ? 'standings'
      : 'rankings'
    : undefined;

  useEffect(() => {
    if (showingPlayoffs) return;
    let active = true;
    const load = async () => {
      try {
        const result = await fetchLeagueTableOrRankings(leagueId, effectiveMode);
        if (active) {
          setData(result);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load standings.');
          setData(null);
          setLoading(false);
        }
      }
    };
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void load();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [leagueId, effectiveMode, showingPlayoffs]);

  const handleSelectLeague = (id: LeagueId) => {
    if (id === leagueId) return;
    setLeagueId(id);
    setSubMode(COLLEGE_LEAGUES_WITH_BOTH.includes(id) ? 'rankings' : 'standings');
    setSelectedConf('ALL');
  };

  const handleSelectSubMode = (mode: 'rankings' | 'standings' | 'playoffs') => {
    if (mode === subMode) return;
    setSubMode(mode);
    setSelectedConf('ALL');
  };

  const statHeader =
    data?.isSoccer ? 'PTS' : leagueId === 'nhl' ? 'PTS' : 'PCT';

  const visibleGroups =
    data?.mode === 'standings'
      ? data.isCollege && selectedConf !== 'ALL'
        ? data.groups.filter((g) => g.name === selectedConf)
        : data.groups
      : [];

  return (
    <div
      className="fids-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Rankings and standings"
      onClick={onClose}
    >
      <div className="fids-rankings-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="fids-rankings-drawer__head">
          <div className="fids-rankings-drawer__title">
            {showingPlayoffs
              ? leagueId === 'cfb'
                ? 'CFP 12-TEAM BRACKET & BOWLS'
                : `${LEAGUE_BY_ID[leagueId].fidsCode} PLAYOFF PICTURE`
              : data?.title ?? `${LEAGUE_BY_ID[leagueId].fidsCode} RANKINGS & STANDINGS`}
          </div>
          <button type="button" className="fids-gfs__close" onClick={onClose}>
            CLOSE &times;
          </button>
        </div>

        <div className="fids-rankings-drawer__tabs">
          {RANKINGS_SUPPORTED_LEAGUES.map((id) => (
            <button
              key={id}
              type="button"
              className={`fids-tab ${leagueId === id ? 'fids-tab--active' : ''}`}
              onClick={() => handleSelectLeague(id)}
            >
              {LEAGUE_BY_ID[id].fidsCode}
            </button>
          ))}
        </div>

        {(supportsBoth || supportsPlayoffs) && (
          <div className="fids-standings-subbar">
            <div className="fids-pbp__filter-group" role="group" aria-label="Table view">
              {supportsBoth ? (
                <>
                  <button
                    type="button"
                    className={`fids-pbp__btn ${subMode === 'rankings' ? 'fids-pbp__btn--active' : ''}`}
                    onClick={() => handleSelectSubMode('rankings')}
                  >
                    AP TOP 25
                  </button>
                  <button
                    type="button"
                    className={`fids-pbp__btn ${subMode === 'standings' ? 'fids-pbp__btn--active' : ''}`}
                    onClick={() => handleSelectSubMode('standings')}
                  >
                    CONFERENCES
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={`fids-pbp__btn ${subMode !== 'playoffs' ? 'fids-pbp__btn--active' : ''}`}
                  onClick={() => handleSelectSubMode('standings')}
                >
                  STANDINGS
                </button>
              )}

              {supportsPlayoffs && (
                <button
                  type="button"
                  id="btn-rankings-playoffs"
                  className={`fids-pbp__btn ${showingPlayoffs ? 'fids-pbp__btn--active' : ''}`}
                  onClick={() => handleSelectSubMode('playoffs')}
                >
                  {leagueId === 'cfb' ? 'CFP BRACKET & BOWLS' : 'PLAYOFF PICTURE'}
                </button>
              )}
            </div>

            {!showingPlayoffs && subMode === 'standings' && data?.mode === 'standings' && data.groups.length > 1 && (
              <select
                className="fids-conf-select"
                aria-label="Filter conference"
                value={selectedConf}
                onChange={(e) => setSelectedConf(e.target.value)}
              >
                <option value="ALL">ALL CONFERENCES ({data.groups.length})</option>
                {data.groups.map((g) => (
                  <option key={g.name} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <div className="fids-rankings-drawer__body">
          {showingPlayoffs && (
            <PlayoffPictureView leagueId={leagueId} noSpoiler={noSpoiler} />
          )}

          {!showingPlayoffs && loading && <div className="fids-empty">LOADING {LEAGUE_BY_ID[leagueId].fidsCode}...</div>}
          {!showingPlayoffs && !loading && error && <div className="fids-empty">UNAVAILABLE: {error}</div>}

          {!showingPlayoffs && !loading && !error && data?.mode === 'rankings' && (
            <table className="fids-standings-table">
              <thead>
                <tr>
                  <th className="fids-standings-pin-col" aria-label="Pin" />
                  <th>#</th>
                  <th>TEAM</th>
                  <th>REC</th>
                </tr>
              </thead>
              <tbody>
                {data.rankings.map((r) => {
                  const isFav = favoriteKeys.has(makeFavoriteKey(leagueId, r.abbr));
                  return (
                    <tr key={`${r.rank}-${r.abbr}`}>
                      <td className="fids-standings-pin-col">
                        <button
                          type="button"
                          className={`fids-star-btn fids-star-btn--sm ${isFav ? 'fids-star-btn--active' : ''}`}
                          aria-label={`${isFav ? 'Unpin' : 'Pin'} ${r.team}`}
                          onClick={() =>
                            onToggleFavorite({ leagueId, abbr: r.abbr, name: r.team })
                          }
                        >
                          {isFav ? '★' : '☆'}
                        </button>
                      </td>
                      <td className="fids-standings-rank">{r.rank}</td>
                      <td className="fids-standings-team">
                        {r.logo && <img src={r.logo} alt="" className="fids-standings-logo" />}
                        <button
                          type="button"
                          className="fids-team-link"
                          onClick={() =>
                            onOpenTeam({
                              leagueId,
                              teamId: r.teamId,
                              abbr: r.abbr,
                              displayName: r.team,
                              logo: r.logo,
                            })
                          }
                        >
                          {r.team}
                        </button>
                      </td>
                      <td className="fids-standings-rec">{r.record || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {!showingPlayoffs && !loading && !error && data?.mode === 'standings' && (
            <div className="fids-standings-groups">
              {visibleGroups.map((group) => {
                const colSpan = 5 + (data.isSoccer ? 1 : 1) + 2;
                return (
                  <div key={group.name || 'table'} className="fids-standings-group">
                    {visibleGroups.length > 1 && group.name && (
                      <div className="fids-standings-group__title">{group.name.toUpperCase()}</div>
                    )}
                    <table className="fids-standings-table">
                      <thead>
                        <tr>
                          <th className="fids-standings-pin-col" aria-label="Pin" />
                          <th>#</th>
                          <th>TEAM</th>
                          <th>REC</th>
                          {data.isSoccer ? (
                            <th className="fids-standings-gd">GD</th>
                          ) : (
                            <th className="fids-col-wide">DIFF</th>
                          )}
                          <th className="fids-col-wide">{data.isCollege ? 'CONF' : 'L10'}</th>
                          <th className="fids-col-wide">STRK</th>
                          <th>{statHeader}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.entries.map((entry) => {
                          const isFav = favoriteKeys.has(makeFavoriteKey(leagueId, entry.abbr));
                          const cutLine = !data.isCollege
                            ? getPlayoffCutLine(leagueId, entry.rank, group.entries.length)
                            : null;
                          return (
                            <Fragment key={`${group.name}-${entry.rank}-${entry.abbr}`}>
                              <tr>
                                <td className="fids-standings-pin-col">
                                  <button
                                    type="button"
                                    className={`fids-star-btn fids-star-btn--sm ${isFav ? 'fids-star-btn--active' : ''}`}
                                    aria-label={`${isFav ? 'Unpin' : 'Pin'} ${entry.team}`}
                                    onClick={() =>
                                      onToggleFavorite({
                                        leagueId,
                                        abbr: entry.abbr,
                                        name: entry.team,
                                      })
                                    }
                                  >
                                    {isFav ? '★' : '☆'}
                                  </button>
                                </td>
                                <td className="fids-standings-rank">{entry.rank}</td>
                                <td className="fids-standings-team">
                                  {entry.logo && (
                                    <img src={entry.logo} alt="" className="fids-standings-logo" />
                                  )}
                                  <button
                                    type="button"
                                    className="fids-team-link"
                                    onClick={() =>
                                      onOpenTeam({
                                        leagueId,
                                        teamId: entry.teamId,
                                        abbr: entry.abbr,
                                        displayName: entry.team,
                                        logo: entry.logo,
                                      })
                                    }
                                  >
                                    {entry.team}
                                  </button>
                                </td>
                                <td className="fids-standings-rec">{entry.record}</td>
                                {data.isSoccer ? (
                                  <td className="fids-standings-gd">{entry.gd ?? '0'}</td>
                                ) : (
                                  <td className="fids-col-wide fids-standings-num">
                                    {entry.diff ?? '—'}
                                  </td>
                                )}
                                <td className="fids-col-wide fids-standings-num">
                                  {data.isCollege ? (entry.confRecord ?? '—') : (entry.l10 ?? '—')}
                                </td>
                                <td className="fids-col-wide fids-standings-num">
                                  {entry.streak ?? '—'}
                                </td>
                                <td className="fids-standings-detail">{entry.detail}</td>
                              </tr>

                              {cutLine && (
                                <tr className={`fids-cutline-row fids-cutline-row--${cutLine.tone}`}>
                                  <td colSpan={colSpan}>
                                    <span>{cutLine.label}</span>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
