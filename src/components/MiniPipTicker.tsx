import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { makeFavoriteKey } from '../types/sports';
import type { NormalizedGame } from '../types/sports';

interface MiniPipTickerProps {
  games: NormalizedGame[];
  favoriteKeys: Set<string>;
  noSpoiler: boolean;
  pipContainer: HTMLElement | null;
  dockOpen: boolean;
  isExternalWindow: boolean;
  onSelectGame: (gameId: string) => void;
  onClose: () => void;
}

export function MiniPipTicker({
  games,
  favoriteKeys,
  noSpoiler,
  pipContainer,
  dockOpen,
  isExternalWindow,
  onSelectGame,
  onClose,
}: MiniPipTickerProps) {
  const [filterMode, setFilterMode] = useState<'live' | 'favs' | 'all'>('all');

  const liveCount = useMemo(
    () => games.reduce((sum, g) => sum + (g.state === 'in' ? 1 : 0), 0),
    [games],
  );

  const visibleGames = useMemo(() => {
    const base =
      filterMode === 'live'
        ? games.filter((g) => g.state === 'in')
        : filterMode === 'favs'
          ? games.filter(
              (g) =>
                favoriteKeys.has(makeFavoriteKey(g.leagueId, g.away.abbr)) ||
                favoriteKeys.has(makeFavoriteKey(g.leagueId, g.home.abbr)),
            )
          : games;
    return base.slice(0, 18);
  }, [games, favoriteKeys, filterMode]);

  if (!pipContainer && !dockOpen) return null;

  const content = (
    <div
      className={isExternalWindow ? 'fids-mini-pip' : 'fids-mini-dock'}
      role="region"
      aria-label="Floating mini score ticker"
    >
      <div className="fids-mini-pip__head">
        <div className="fids-mini-pip__title">
          <span
            className={`fids-led ${liveCount > 0 ? 'fids-led--green' : 'fids-led--amber'}`}
            aria-hidden="true"
          />
          <span>MINI TICKER &middot; {liveCount} LIVE</span>
        </div>

        <div className="fids-mini-pip__controls">
          <button
            type="button"
            className={`fids-pbp__btn ${filterMode === 'all' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setFilterMode('all')}
          >
            ALL
          </button>
          <button
            type="button"
            className={`fids-pbp__btn ${filterMode === 'live' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setFilterMode('live')}
          >
            LIVE
          </button>
          <button
            type="button"
            className={`fids-pbp__btn ${filterMode === 'favs' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setFilterMode('favs')}
          >
            FAVS
          </button>
          <button
            type="button"
            className="fids-mini-pip__close"
            onClick={onClose}
            aria-label="Close mini ticker"
          >
            &times;
          </button>
        </div>
      </div>

      <div className="fids-mini-pip__list">
        {visibleGames.length > 0 ? (
          visibleGames.map((g) => {
            const masked = Boolean(noSpoiler && g.state !== 'pre');
            return (
              <button
                key={g.id}
                type="button"
                className={`fids-mini-row ${g.state === 'in' ? 'fids-mini-row--live' : ''}`}
                onClick={() => onSelectGame(g.id)}
              >
                <span className="fids-mini-row__lg">{g.leagueCode}</span>
                <span className="fids-mini-row__match">
                  <strong>{g.away.abbr}</strong>{' '}
                  <em className="fids-mini-row__score">
                    {g.state === 'pre' ? '' : masked ? '••' : g.away.score}
                  </em>
                  <span className="fids-mini-row__sep">@</span>
                  <strong>{g.home.abbr}</strong>{' '}
                  <em className="fids-mini-row__score">
                    {g.state === 'pre' ? '' : masked ? '••' : g.home.score}
                  </em>
                </span>
                <span className="fids-mini-row__status">
                  {masked ? (g.state === 'in' ? 'LIVE' : 'FINAL') : g.statusText}
                </span>
                <span className="fids-mini-row__tv">{g.broadcasts[0] ?? ''}</span>
              </button>
            );
          })
        ) : (
          <div className="fids-mini-pip__empty">
            No {filterMode === 'live' ? 'live ' : filterMode === 'favs' ? 'favorite ' : ''}games right now.
          </div>
        )}
      </div>
    </div>
  );

  if (pipContainer) {
    return createPortal(content, pipContainer);
  }
  return content;
}
