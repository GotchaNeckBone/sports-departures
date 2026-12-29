import { useEffect, useState } from 'react';
import { fetchPlayoffPicture } from '../services/playoffsApi';
import type { CfpBracketGame, PlayoffPictureData } from '../services/playoffsApi';
import type { LeagueId } from '../types/sports';

interface PlayoffPictureViewProps {
  leagueId: LeagueId;
  noSpoiler?: boolean;
}

function CfpGameCard({ game, noSpoiler }: { game: CfpBracketGame; noSpoiler?: boolean }) {
  const masked = Boolean(noSpoiler && game.state !== 'pre');
  return (
    <div className={`fids-bracket-card ${game.state === 'in' ? 'fids-bracket-card--live' : ''}`}>
      <div className="fids-bracket-card__head">
        <span>{game.label}</span>
        <span>{masked ? (game.state === 'in' ? 'LIVE' : 'FINAL') : game.statusText}</span>
      </div>
      <div className={`fids-bracket-team ${!masked && game.away.winner ? 'fids-bracket-team--win' : ''}`}>
        <span className="fids-bracket-team__left">
          {game.away.seed ? <em className="fids-seed-tag">#{game.away.seed}</em> : null}
          {game.away.logo && <img src={game.away.logo} alt="" className="fids-standings-logo" />}
          <span>{game.away.abbr}</span>
        </span>
        <span className="fids-bracket-team__score">
          {game.state === 'pre' ? '—' : masked ? '••' : game.away.score}
        </span>
      </div>
      <div className={`fids-bracket-team ${!masked && game.home.winner ? 'fids-bracket-team--win' : ''}`}>
        <span className="fids-bracket-team__left">
          {game.home.seed ? <em className="fids-seed-tag">#{game.home.seed}</em> : null}
          {game.home.logo && <img src={game.home.logo} alt="" className="fids-standings-logo" />}
          <span>{game.home.abbr}</span>
        </span>
        <span className="fids-bracket-team__score">
          {game.state === 'pre' ? '—' : masked ? '••' : game.home.score}
        </span>
      </div>
    </div>
  );
}

export function PlayoffPictureView({ leagueId, noSpoiler = false }: PlayoffPictureViewProps) {
  const [data, setData] = useState<PlayoffPictureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showBowls, setShowBowls] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void fetchPlayoffPicture(leagueId)
        .then((res) => {
          if (active) {
            setData(res);
            setLoading(false);
          }
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Unable to load playoff bracket.');
            setLoading(false);
          }
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [leagueId]);

  if (loading) {
    return <div className="fids-empty">LOADING {leagueId.toUpperCase()} PLAYOFF BRACKET...</div>;
  }
  if (error || !data) {
    return <div className="fids-empty">UNAVAILABLE: {error || 'No bracket data.'}</div>;
  }

  if (data.kind === 'cfb') {
    return (
      <div className="fids-bracket">
        <div className="fids-bracket__rounds">
          {data.rounds.map((round) => (
            <div key={round.title} className="fids-bracket-col">
              <div className="fids-bracket-col__title">{round.title}</div>
              {round.games.map((g) => (
                <CfpGameCard key={g.id} game={g} noSpoiler={noSpoiler} />
              ))}
            </div>
          ))}
        </div>

        {data.bowls.length > 0 && (
          <div className="fids-bowls-section">
            <button
              type="button"
              className="fids-ctrl-btn"
              onClick={() => setShowBowls((prev) => !prev)}
            >
              {showBowls ? 'HIDE' : 'SHOW'} ALL BOWL GAMES ({data.bowls.length})
            </button>
            {showBowls && (
              <div className="fids-bowls-grid">
                {data.bowls.map((g) => (
                  <CfpGameCard key={g.id} game={g} noSpoiler={noSpoiler} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fids-bracket">
      {data.conferences.map((conf) => (
        <div key={conf.name || 'conf'} className="fids-bracket-conf">
          <div className="fids-standings-group__title">{conf.name.toUpperCase()}</div>
          {conf.byeTeam && (
            <div className="fids-bracket-bye">
              <span className="fids-seed-tag">#1 BYE</span>
              {conf.byeTeam.logo && <img src={conf.byeTeam.logo} alt="" className="fids-standings-logo" />}
              <strong>{conf.byeTeam.name}</strong>
              <span className="fids-bracket-rec">({conf.byeTeam.record})</span>
            </div>
          )}

          <div className="fids-bowls-grid">
            {conf.matchups.map((m) => (
              <div key={m.id} className="fids-bracket-card">
                <div className="fids-bracket-card__head">
                  <span>{m.label}</span>
                  <span>{m.note ?? 'PROJECTED'}</span>
                </div>
                {m.away && (
                  <div className="fids-bracket-team">
                    <span className="fids-bracket-team__left">
                      <em className="fids-seed-tag">#{m.away.seed}</em>
                      {m.away.logo && <img src={m.away.logo} alt="" className="fids-standings-logo" />}
                      <span>{m.away.abbr}</span>
                    </span>
                    <span className="fids-bracket-rec">{m.away.record}</span>
                  </div>
                )}
                {m.home && (
                  <div className="fids-bracket-team">
                    <span className="fids-bracket-team__left">
                      <em className="fids-seed-tag">#{m.home.seed}</em>
                      {m.home.logo && <img src={m.home.logo} alt="" className="fids-standings-logo" />}
                      <span>{m.home.abbr}</span>
                    </span>
                    <span className="fids-bracket-rec">{m.home.record}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {conf.playIn.length > 0 && (
            <div className="fids-bracket-sub">
              <div className="fids-bracket-col__title">
                {leagueId === 'ucl' ? 'KNOCKOUT PLAY-OFFS (9–24)' : 'PLAY-IN TOURNAMENT'}
              </div>
              <div className="fids-bowls-grid">
                {conf.playIn.map((m) => (
                  <div key={m.id} className="fids-bracket-card">
                    <div className="fids-bracket-card__head">
                      <span>{m.label}</span>
                    </div>
                    {m.away && (
                      <div className="fids-bracket-team">
                        <span className="fids-bracket-team__left">
                          <em className="fids-seed-tag">#{m.away.seed}</em>
                          {m.away.logo && <img src={m.away.logo} alt="" className="fids-standings-logo" />}
                          <span>{m.away.abbr}</span>
                        </span>
                        <span className="fids-bracket-rec">{m.away.record}</span>
                      </div>
                    )}
                    {m.home && (
                      <div className="fids-bracket-team">
                        <span className="fids-bracket-team__left">
                          <em className="fids-seed-tag">#{m.home.seed}</em>
                          {m.home.logo && <img src={m.home.logo} alt="" className="fids-standings-logo" />}
                          <span>{m.home.abbr}</span>
                        </span>
                        <span className="fids-bracket-rec">{m.home.record}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {conf.bubble.length > 0 && (
            <div className="fids-bubble-strip">
              <span className="fids-bubble-strip__label">IN THE HUNT:</span>
              {conf.bubble.map((b) => (
                <span key={b.abbr} className="fids-bubble-chip">
                  #{b.rank} {b.abbr} ({b.record})
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
