import { useEffect, useState } from 'react';
import { LEAGUE_BY_ID } from '../config/leagues';
import { fetchPlayerProfile } from '../services/playerApi';
import type { FavoritePlayer, PlayerProfileData, PlayerSelectionTarget } from '../types/sports';

interface PlayerProfileModalProps {
  target: PlayerSelectionTarget;
  isFavorited: boolean;
  onToggleFavoritePlayer: (player: Omit<FavoritePlayer, 'key'>) => void;
  onClose: () => void;
}

export function PlayerProfileModal({
  target,
  isFavorited,
  onToggleFavoritePlayer,
  onClose,
}: PlayerProfileModalProps) {
  const [profile, setProfile] = useState<PlayerProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void fetchPlayerProfile(target)
        .then((data) => {
          if (active) {
            setProfile(data);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Unable to load player profile.');
            setLoading(false);
          }
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [target]);

  const accentColor = profile?.teamColor || target.teamColor || '#f5b82e';
  const displayName = profile?.displayName || target.name;
  const leagueCode = LEAGUE_BY_ID[target.leagueId].fidsCode;

  return (
    <div
      className="fids-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${displayName} player profile`}
      onClick={onClose}
    >
      <div className="fids-player-modal" onClick={(e) => e.stopPropagation()}>
        <div className="fids-player-modal__head" style={{ borderLeftColor: accentColor }}>
          <div className="fids-player-modal__id">
            {profile?.headshot ? (
              <img src={profile.headshot} alt="" className="fids-player-modal__headshot" />
            ) : (
              <div className="fids-player-modal__headshot fids-player-modal__headshot--placeholder">
                {target.jersey ? `#${target.jersey}` : 'ATH'}
              </div>
            )}
            <div className="fids-player-modal__title-wrap">
              <div className="fids-player-modal__name">
                {displayName}
                {profile?.jersey ? <span className="fids-player-modal__num"> #{profile.jersey}</span> : null}
              </div>
              <div className="fids-player-modal__meta">
                <span>{leagueCode}</span>
                {(profile?.teamAbbr || target.teamAbbr) && <span>&middot; {profile?.teamAbbr || target.teamAbbr}</span>}
                {(profile?.position || target.position) && <span>&middot; {profile?.position || target.position}</span>}
                {profile?.heightWeight && <span>&middot; {profile.heightWeight}</span>}
                {profile?.age && <span>&middot; AGE {profile.age}</span>}
              </div>
              {profile?.statusText && (
                <span className="fids-injury-pill fids-injury-pill--q">{profile.statusText}</span>
              )}
            </div>
          </div>

          <div className="fids-player-modal__actions">
            <button
              type="button"
              id="btn-pin-player"
              className={`fids-chip ${isFavorited ? 'fids-chip--fav' : 'fids-chip--add'}`}
              onClick={() =>
                onToggleFavoritePlayer({
                  id: target.athleteId,
                  leagueId: target.leagueId,
                  name: displayName,
                  teamAbbr: profile?.teamAbbr || target.teamAbbr,
                  position: profile?.position || target.position,
                  headshot: profile?.headshot,
                })
              }
            >
              {isFavorited ? '★ STAR WATCH' : '☆ PIN PLAYER'}
            </button>
            <button type="button" className="fids-gfs__close" onClick={onClose}>
              CLOSE &times;
            </button>
          </div>
        </div>

        <div className="fids-player-modal__body">
          {loading && <div className="fids-empty">LOADING PLAYER TELEMETRY...</div>}
          {!loading && error && <div className="fids-empty">{error}</div>}

          {!loading && !error && profile && (
            <>
              {profile.seasonLabels.length > 0 && profile.seasonStats.length > 0 && (
                <div className="fids-player-section">
                  <div className="fids-player-section__title">SEASON AVERAGES</div>
                  <div className="fids-player-stats-grid">
                    {profile.seasonLabels.map((lbl, idx) => (
                      <div key={lbl} className="fids-player-stat-cell">
                        <span className="fids-player-stat-cell__lbl">{lbl}</span>
                        <span className="fids-player-stat-cell__val">
                          {profile.seasonStats[idx] ?? '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profile.gameLogs.length > 0 && (
                <div className="fids-player-section">
                  <div className="fids-player-section__title">RECENT GAME LOG</div>
                  <div className="fids-linescore-wrap">
                    <table className="fids-boxscore-table">
                      <thead>
                        <tr>
                          <th>DATE</th>
                          <th>OPP</th>
                          <th>RES</th>
                          {profile.logLabels.map((lbl) => (
                            <th key={lbl}>{lbl}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {profile.gameLogs.map((row) => (
                          <tr key={row.eventId}>
                            <td>{row.dateLabel ?? '—'}</td>
                            <td>{row.opponent ?? '—'}</td>
                            <td>{row.result ?? '—'}</td>
                            {row.stats.map((val, i) => (
                              <td key={`${row.eventId}-${i}`}>{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {profile.noteText && (
                <div className="fids-player-note">
                  <strong>LATEST:</strong> {profile.noteText}
                </div>
              )}

              {profile.seasonLabels.length === 0 && profile.gameLogs.length === 0 && !profile.noteText && (
                <div className="fids-empty">No season stat breakdown available for this athlete yet.</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
