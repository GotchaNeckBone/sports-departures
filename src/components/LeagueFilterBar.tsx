import { LEAGUES } from '../config/leagues';
import {
  formatDateParam,
  formatInputDateToParam,
  formatParamToInputDate,
} from '../services/espnApi';
import type { BoardFilter, LeagueId } from '../types/sports';

interface LeagueFilterBarProps {
  activeFilter: BoardFilter;
  visibleLeagues: LeagueId[];
  activeCountsByLeague: Partial<Record<LeagueId, number>>;
  liveCountsByLeague: Partial<Record<LeagueId, number>>;
  autoHideEmptyLeagues: boolean;
  liveOnly: boolean;
  selectedDate: string | null;
  searchQuery: string;
  broadcastFilter: string;
  availableChannels: Array<{ name: string; count: number }>;
  favoritesCount: number;
  displayedLiveCount: number;
  displayedGameCount: number;
  onSelectFilter: (filter: BoardFilter) => void;
  onSelectDate: (dateParam: string | null) => void;
  onToggleLiveOnly: () => void;
  onSearchChange: (q: string) => void;
  onSelectBroadcastFilter: (channel: string) => void;
  onOpenConfig: () => void;
}

export function LeagueFilterBar({
  activeFilter,
  visibleLeagues,
  activeCountsByLeague,
  liveCountsByLeague,
  autoHideEmptyLeagues,
  liveOnly,
  selectedDate,
  searchQuery,
  broadcastFilter,
  availableChannels,
  favoritesCount,
  displayedLiveCount,
  displayedGameCount,
  onSelectFilter,
  onSelectDate,
  onToggleLiveOnly,
  onSearchChange,
  onSelectBroadcastFilter,
  onOpenConfig,
}: LeagueFilterBarProps) {
  const userHiddenCount = LEAGUES.length - visibleLeagues.length;
  const baseConfigs = LEAGUES.filter((l) => visibleLeagues.includes(l.id));

  const shownConfigs = autoHideEmptyLeagues
    ? baseConfigs.filter((l) => {
        const count = liveOnly ? (liveCountsByLeague[l.id] ?? 0) : (activeCountsByLeague[l.id] ?? 0);
        return count > 0 || activeFilter === l.id;
      })
    : baseConfigs;

  const autoHiddenCount = baseConfigs.length - shownConfigs.length;

  const yestParam = formatDateParam(-1);
  const tomParam = formatDateParam(1);
  const todayParam = formatDateParam(0);
  const isCustomDate =
    selectedDate !== null &&
    selectedDate !== yestParam &&
    selectedDate !== tomParam &&
    selectedDate !== todayParam;
  const dateInputVal = formatParamToInputDate(selectedDate ?? todayParam);

  return (
    <nav className="fids-filter-bar" aria-label="League filter bar">
      <div className="fids-filter-bar__inner">
        <div className="fids-tabs" role="tablist" aria-label="Scoreboard views">
          <button
            type="button"
            id="filter-all"
            role="tab"
            aria-selected={activeFilter === 'all'}
            className={`fids-tab ${activeFilter === 'all' ? 'fids-tab--active' : ''}`}
            onClick={() => onSelectFilter('all')}
            title="All Active (0)"
          >
            ALL ACTIVE
          </button>

          <button
            type="button"
            id="filter-favorites"
            role="tab"
            aria-selected={activeFilter === 'favorites'}
            className={`fids-tab ${activeFilter === 'favorites' ? 'fids-tab--active' : ''}`}
            onClick={() => onSelectFilter('favorites')}
            title="Favorites (S)"
          >
            &#9733; FAVORITES
            <span className="fids-tab__count fids-tab__count--fav">{favoritesCount}</span>
          </button>

          {shownConfigs.map((league) => {
            const liveCount = liveCountsByLeague[league.id] ?? 0;
            const isSelected = activeFilter === league.id;
            return (
              <button
                key={league.id}
                type="button"
                id={`filter-${league.id}`}
                role="tab"
                aria-selected={isSelected}
                className={`fids-tab ${isSelected ? 'fids-tab--active' : ''}`}
                onClick={() => onSelectFilter(league.id)}
                title={league.label}
              >
                {league.fidsCode}
                {liveCount > 0 && (
                  <span className="fids-tab__count fids-tab__count--live">{liveCount}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="fids-filter-summary">
          <input
            type="search"
            id="board-search-input"
            className="fids-board-search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search team..."
            aria-label="Filter games by team or league"
          />

          <select
            id="board-channel-filter"
            className={`fids-channel-select ${broadcastFilter ? 'fids-channel-select--active' : ''}`}
            aria-label="Filter games by TV or streaming channel"
            value={broadcastFilter}
            onChange={(e) => onSelectBroadcastFilter(e.target.value)}
          >
            <option value="">ALL TV / STREAM</option>
            {availableChannels.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <button
            type="button"
            id="btn-live-only"
            className={`fids-live-only-btn ${liveOnly ? 'fids-live-only-btn--active' : ''}`}
            onClick={onToggleLiveOnly}
            aria-pressed={liveOnly}
            title="Show only games currently being played (L)"
          >
            <span
              className={`fids-led ${liveOnly ? 'fids-led--green' : 'fids-led--silver'}`}
              aria-hidden="true"
            />
            LIVE ONLY
          </button>

          <div className="fids-date-switch" role="group" aria-label="Scoreboard date">
            <button
              type="button"
              id="date-offset--1"
              className={`fids-date-btn ${selectedDate === yestParam ? 'fids-date-btn--active' : ''}`}
              onClick={() => onSelectDate(yestParam)}
              aria-pressed={selectedDate === yestParam}
            >
              YEST
            </button>
            <button
              type="button"
              id="date-offset-0"
              className={`fids-date-btn ${selectedDate === null ? 'fids-date-btn--active' : ''}`}
              onClick={() => onSelectDate(null)}
              aria-pressed={selectedDate === null}
            >
              TODAY
            </button>
            <button
              type="button"
              id="date-offset-1"
              className={`fids-date-btn ${selectedDate === tomParam ? 'fids-date-btn--active' : ''}`}
              onClick={() => onSelectDate(tomParam)}
              aria-pressed={selectedDate === tomParam}
            >
              TOM
            </button>
            <input
              type="date"
              id="board-date-picker"
              className={`fids-date-input ${isCustomDate ? 'fids-date-input--active' : ''}`}
              aria-label="Pick custom scoreboard date"
              value={dateInputVal}
              onChange={(e) => {
                const param = formatInputDateToParam(e.target.value);
                if (!param || param === todayParam) {
                  onSelectDate(null);
                } else {
                  onSelectDate(param);
                }
              }}
            />
          </div>

          {displayedLiveCount > 0 && selectedDate === null && (
            <span className="fids-filter-summary__live">{displayedLiveCount} LIVE</span>
          )}
          <span>{displayedGameCount} {displayedGameCount === 1 ? 'GAME' : 'GAMES'}</span>
          {(userHiddenCount > 0 || autoHiddenCount > 0) && (
            <button type="button" className="fids-link-btn" onClick={onOpenConfig}>
              {userHiddenCount + autoHiddenCount} HIDDEN
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
