import { LEAGUE_BY_ID } from '../config/leagues';
import { evaluateUserPick } from '../services/espnApi';
import type { NormalizedGame, UserPick } from '../types/sports';

interface PicksDrawerProps {
  picks: UserPick[];
  gamesById: Map<string, NormalizedGame>;
  noSpoiler: boolean;
  onRemovePick: (id: string) => void;
  onClearSettled: (settledIds: Set<string>) => void;
  onSelectGame: (gameId: string) => void;
  onClose: () => void;
}

export function PicksDrawer({
  picks,
  gamesById,
  noSpoiler,
  onRemovePick,
  onClearSettled,
  onSelectGame,
  onClose,
}: PicksDrawerProps) {
  const evaluated = picks.map((pick) => {
    const game = gamesById.get(pick.gameId);
    return { pick, game, ev: evaluateUserPick(pick, game) };
  });

  let won = 0;
  let lost = 0;
  let push = 0;
  let covering = 0;
  const settledIds = new Set<string>();

  for (const item of evaluated) {
    if (item.ev.status === 'won') {
      won += 1;
      settledIds.add(item.pick.id);
    } else if (item.ev.status === 'lost') {
      lost += 1;
      settledIds.add(item.pick.id);
    } else if (item.ev.status === 'push' && item.game?.state === 'post') {
      push += 1;
      settledIds.add(item.pick.id);
    } else if (item.ev.status === 'covering') {
      covering += 1;
    }
  }

  const recordLabel = noSpoiler
    ? `${picks.length} TRACKED`
    : `${won}-${lost}${push > 0 ? `-${push}` : ''}${covering > 0 ? ` · ${covering} COV` : ''}`;

  return (
    <div
      className="fids-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Personal pick tracker"
      onClick={onClose}
    >
      <div className="fids-picks-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="fids-rankings-drawer__head">
          <div className="fids-rankings-drawer__title">
            MY PICKS &middot; {recordLabel}
          </div>
          <div className="fids-picks-drawer__head-actions">
            {settledIds.size > 0 && !noSpoiler && (
              <button
                type="button"
                className="fids-ctrl-btn"
                onClick={() => onClearSettled(settledIds)}
              >
                CLEAR SETTLED ({settledIds.size})
              </button>
            )}
            <button type="button" className="fids-gfs__close" onClick={onClose}>
              CLOSE &times;
            </button>
          </div>
        </div>

        <div className="fids-rankings-drawer__body">
          {evaluated.length === 0 ? (
            <div className="fids-empty">
              <span>No picks tracked yet.</span>
              <span>Click any game&apos;s locked <strong>DK</strong> line pill to track a spread, total, or moneyline.</span>
            </div>
          ) : (
            <ul className="fids-picks-list">
              {evaluated.map(({ pick, game, ev }) => {
                const isMasked = Boolean(noSpoiler && game && game.state !== 'pre');
                const pillStatus = isMasked ? 'pending' : ev.status;
                const pillLabel = isMasked ? 'MASKED' : ev.label;
                const scoreInfo =
                  !isMasked && game && game.state !== 'pre'
                    ? `${game.away.abbr} ${game.away.score}-${game.home.score} ${game.home.abbr} · ${game.statusText}`
                    : game?.statusText ?? 'SCHEDULED';

                return (
                  <li key={pick.id} className="fids-pick-row">
                    <div className="fids-pick-row__main">
                      <div className="fids-pick-row__top">
                        <span className="fids-team-modal__league">
                          {LEAGUE_BY_ID[pick.leagueId].fidsCode}
                        </span>
                        <span className="fids-pick-row__sel">{pick.selectionLabel}</span>
                        <span className={`fids-pick-status fids-pick-status--${pillStatus}`}>
                          {pillLabel}
                        </span>
                      </div>
                      <div className="fids-pick-row__meta">
                        <span>{pick.matchup}</span>
                        <span>&middot; {scoreInfo}</span>
                      </div>
                    </div>

                    <div className="fids-pick-row__actions">
                      {game && (
                        <button
                          type="button"
                          className="fids-ctrl-btn"
                          onClick={() => {
                            onSelectGame(game.id);
                            onClose();
                          }}
                        >
                          OPEN
                        </button>
                      )}
                      <button
                        type="button"
                        className="fids-pick-remove"
                        aria-label={`Remove pick ${pick.selectionLabel}`}
                        onClick={() => onRemovePick(pick.id)}
                      >
                        &times;
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
