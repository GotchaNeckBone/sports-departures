import { useEffect, useState } from 'react';
import { LEAGUE_BY_ID } from '../config/leagues';
import { fetchTeamSchedule, resolveTeamIdByAbbr } from '../services/teamApi';
import type { FavoriteTeam, TeamProfileData, TeamSelectionTarget } from '../types/sports';

interface TeamProfileModalProps {
  target: TeamSelectionTarget;
  isFavorited: boolean;
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onClose: () => void;
}

export function TeamProfileModal({
  target,
  isFavorited,
  onToggleFavorite,
  onClose,
}: TeamProfileModalProps) {
  const [profile, setProfile] = useState<TeamProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const resolvedId =
          target.teamId && /^\d+$/.test(target.teamId)
            ? target.teamId
            : await resolveTeamIdByAbbr(target.leagueId, target.abbr);
        if (!resolvedId) {
          if (active) {
            setError('Team schedule directory is unavailable for this league.');
            setLoading(false);
          }
          return;
        }
        const data = await fetchTeamSchedule(target.leagueId, resolvedId);
        if (active) {
          setProfile(data);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load team profile.');
          setLoading(false);
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [target.leagueId, target.teamId, target.abbr]);

  const displayName = profile?.displayName || target.displayName;
  const abbr = profile?.abbr || target.abbr;
  const logo = profile?.logo || target.logo;
  const color = profile?.color || target.color || '#f5b82e';
  const leagueCode = LEAGUE_BY_ID[target.leagueId].fidsCode;

  return (
    <div
      className="fids-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} team profile`}
      onClick={onClose}
    >
      <div className="fids-team-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fids-team-modal__head" style={{ borderLeftColor: color }}>
          <div className="fids-team-modal__id">
            {logo && <img src={logo} alt="" className="fids-team-modal__logo" />}
            <div className="fids-team-modal__titles">
              <div className="fids-team-modal__title-row">
                <span className="fids-team-modal__league">{leagueCode}</span>
                <h2 className="fids-team-modal__name">{displayName}</h2>
              </div>
              <div className="fids-team-modal__meta">
                {profile?.recordSummary && <span>{profile.recordSummary}</span>}
                {profile?.standingSummary && <span>&middot; {profile.standingSummary}</span>}
              </div>
            </div>
          </div>

          <div className="fids-team-modal__actions">
            <button
              type="button"
              className={`fids-chip ${isFavorited ? 'fids-chip--fav' : 'fids-chip--add'}`}
              onClick={() =>
                onToggleFavorite({
                  leagueId: target.leagueId,
                  abbr,
                  name: displayName,
                })
              }
            >
              {isFavorited ? '★ PINNED' : '☆ PIN TEAM'}
            </button>
            <button type="button" className="fids-gfs__close" onClick={onClose}>
              CLOSE &times;
            </button>
          </div>
        </div>

        <div className="fids-team-modal__body">
          {loading && <div className="fids-empty">LOADING {abbr} SCHEDULE &amp; FORM...</div>}
          {!loading && error && <div className="fids-empty">UNAVAILABLE: {error}</div>}

          {!loading && !error && profile && (
            <>
              <div className="fids-team-modal__section">
                <div className="fids-team-modal__sec-head">
                  <span>LAST 5 GAMES</span>
                  {profile.form.length > 0 && (
                    <div className="fids-form-strip" aria-label="Recent form">
                      {profile.form.map((res, idx) => (
                        <span
                          key={`${res}-${idx}`}
                          className={`fids-form-pill fids-form-pill--${res.toLowerCase()}`}
                        >
                          {res}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {profile.lastGames.length > 0 ? (
                  <ul className="fids-sched-list">
                    {profile.lastGames.map((g) => (
                      <li key={g.id} className="fids-sched-row">
                        <span className="fids-sched-date">{g.statusText}</span>
                        <span className="fids-sched-opp">
                          <span className="fids-sched-ha">{g.isHome ? 'VS' : '@'}</span>
                          {g.opponentLogo && (
                            <img src={g.opponentLogo} alt="" className="fids-standings-logo" />
                          )}
                          <span>{g.opponentName}</span>
                        </span>
                        <span className="fids-sched-score">
                          {g.result && (
                            <span className={`fids-form-pill fids-form-pill--${g.result.toLowerCase()}`}>
                              {g.result}
                            </span>
                          )}
                          <span>{g.scoreText || '—'}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="fids-pbp__empty">No completed games posted yet.</div>
                )}
              </div>

              <div className="fids-team-modal__section">
                <div className="fids-team-modal__sec-head">
                  <span>NEXT 5 SCHEDULED</span>
                </div>

                {profile.nextGames.length > 0 ? (
                  <ul className="fids-sched-list">
                    {profile.nextGames.map((g) => (
                      <li key={g.id} className="fids-sched-row">
                        <span className="fids-sched-date">{g.statusText}</span>
                        <span className="fids-sched-opp">
                          <span className="fids-sched-ha">{g.isHome ? 'VS' : '@'}</span>
                          {g.opponentLogo && (
                            <img src={g.opponentLogo} alt="" className="fids-standings-logo" />
                          )}
                          <span>{g.opponentName}</span>
                        </span>
                        <span className="fids-sched-tv">
                          {g.broadcasts.length > 0 ? g.broadcasts.join(' / ') : 'TBD'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="fids-pbp__empty">No upcoming games on the schedule.</div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
