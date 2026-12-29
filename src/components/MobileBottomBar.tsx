import type { BoardFilter } from '../types/sports';

interface MobileBottomBarProps {
  activeFilter: BoardFilter;
  liveOnly: boolean;
  favoritesCount: number;
  picksCount: number;
  onSelectFilter: (filter: BoardFilter) => void;
  onToggleLiveOnly: () => void;
  onOpenPicks: () => void;
  onOpenRankings: () => void;
}

export function MobileBottomBar({
  activeFilter,
  liveOnly,
  favoritesCount,
  picksCount,
  onSelectFilter,
  onToggleLiveOnly,
  onOpenPicks,
  onOpenRankings,
}: MobileBottomBarProps) {
  return (
    <nav className="fids-mobile-bar" aria-label="Mobile quick navigation">
      <button
        type="button"
        className={`fids-mobile-bar__btn ${activeFilter === 'all' && !liveOnly ? 'fids-mobile-bar__btn--active' : ''}`}
        onClick={() => {
          onSelectFilter('all');
          if (liveOnly) onToggleLiveOnly();
        }}
      >
        <span className="fids-mobile-bar__icon" aria-hidden="true">&#9638;</span>
        <span>SCORES</span>
      </button>

      <button
        type="button"
        className={`fids-mobile-bar__btn ${liveOnly ? 'fids-mobile-bar__btn--live' : ''}`}
        onClick={onToggleLiveOnly}
        aria-pressed={liveOnly}
      >
        <span className={`fids-led ${liveOnly ? 'fids-led--green' : 'fids-led--silver'}`} aria-hidden="true" />
        <span>LIVE</span>
      </button>

      <button
        type="button"
        className={`fids-mobile-bar__btn ${activeFilter === 'favorites' ? 'fids-mobile-bar__btn--active' : ''}`}
        onClick={() => onSelectFilter('favorites')}
      >
        <span className="fids-mobile-bar__icon" aria-hidden="true">&#9733;</span>
        <span>FAVS{favoritesCount > 0 ? ` (${favoritesCount})` : ''}</span>
      </button>

      <button
        type="button"
        className="fids-mobile-bar__btn"
        onClick={onOpenPicks}
      >
        <span className="fids-mobile-bar__icon" aria-hidden="true">&#9873;</span>
        <span>PICKS{picksCount > 0 ? ` (${picksCount})` : ''}</span>
      </button>

      <button
        type="button"
        className="fids-mobile-bar__btn"
        onClick={onOpenRankings}
      >
        <span className="fids-mobile-bar__icon" aria-hidden="true">&#9776;</span>
        <span>TABLE</span>
      </button>
    </nav>
  );
}
