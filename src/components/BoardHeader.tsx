import { useClock } from '../hooks/useClock';
import type { SyncStatus } from '../hooks/useCloudSync';
import type { WakeLockMode } from '../hooks/useWakeLock';
import { formatSelectedDateLabel } from '../services/espnApi';
import type { BoardDensity } from '../types/sports';

interface BoardHeaderProps {
  hasLiveGames: boolean;
  hasCrunchTimeGames?: boolean;
  isRefreshing: boolean;
  lastUpdated: number | null;
  secondsUntilPoll: number;
  pollIntervalMs: number;
  selectedDate: string | null;
  density: BoardDensity;
  clock24h: boolean;
  kioskMode: boolean;
  isFullscreen: boolean;
  autoPage: boolean;
  noSpoiler: boolean;
  keepAwake: boolean;
  wakeLockActive: boolean;
  wakeLockMode: WakeLockMode;
  pipOpen: boolean;
  picksCount: number;
  picksRecordLabel?: string;
  presetsOpen: boolean;
  activePresetName?: string;
  syncStatus: SyncStatus;
  configOpen: boolean;
  onRefresh: () => void;
  onToggleDensity: () => void;
  onToggleKiosk: () => void;
  onToggleFullscreen: () => void;
  onToggleAutoPage: () => void;
  onToggleNoSpoiler: () => void;
  onToggleKeepAwake: () => void;
  onTogglePip: () => void;
  onTogglePresets: () => void;
  onCyclePollSpeed?: () => void;
  onOpenPicks: () => void;
  onOpenRankings: () => void;
  onToggleConfig: () => void;
}

function formatUpdatedTime(ts: number | null): string {
  if (!ts) return 'SYNC PENDING';
  return `UPD ${new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(ts))}`;
}

function formatCountdown(seconds: number): string {
  if (seconds >= 60) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  return `${seconds}s`;
}

export function BoardHeader({
  hasLiveGames,
  hasCrunchTimeGames = false,
  isRefreshing,
  lastUpdated,
  secondsUntilPoll,
  pollIntervalMs,
  selectedDate,
  density,
  clock24h,
  kioskMode,
  isFullscreen,
  autoPage,
  noSpoiler,
  keepAwake,
  wakeLockActive,
  wakeLockMode,
  pipOpen,
  picksCount,
  picksRecordLabel,
  presetsOpen,
  activePresetName,
  syncStatus,
  configOpen,
  onRefresh,
  onToggleDensity,
  onToggleKiosk,
  onToggleFullscreen,
  onToggleAutoPage,
  onToggleNoSpoiler,
  onToggleKeepAwake,
  onTogglePip,
  onTogglePresets,
  onCyclePollSpeed,
  onOpenPicks,
  onOpenRankings,
  onToggleConfig,
}: BoardHeaderProps) {
  const { timeText, dateText, tzText } = useClock(clock24h);

  const liveSec = Math.round(pollIntervalMs / 1000);
  const isToday = selectedDate === null;
  const pollModeLabel = !isToday
    ? `SLATE · ${formatSelectedDateLabel(selectedDate)}`
    : hasLiveGames
      ? hasCrunchTimeGames
        ? `CRUNCH · ${liveSec}S`
        : `LIVE · ${liveSec}S`
      : 'IDLE · 5M';

  const pollBadgeClass = isRefreshing
    ? 'fids-poll-badge fids-poll-badge--syncing'
    : !isToday
      ? 'fids-poll-badge fids-poll-badge--idle'
      : hasLiveGames
        ? 'fids-poll-badge fids-poll-badge--live'
        : 'fids-poll-badge fids-poll-badge--idle';

  return (
    <header className="fids-header">
      <div className="fids-header__inner">
        <div className="fids-brand">
          <span className="fids-brand__glyph" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 16h18v2H3v-2zm1.5-4.5L9 13l7.5-4.2c.8-.45 1.8-.3 2.4.35.45.5.4 1.3-.15 1.7L11 16.5l-4.5-1.2-3.5-2.6 1.5-1.2z"
                fill="currentColor"
              />
            </svg>
          </span>
          <div className="fids-brand__text">
            <h1 className="fids-brand__title">
              TERMINAL <span className="fids-brand__title-accent">//</span> SCORES
            </h1>
            <span className="fids-brand__sub">
              LIVE SCOREBOARD &middot; MULTI-LEAGUE DEPARTURE DISPLAY
            </span>
          </div>
        </div>

        <div className="fids-telemetry">
          <div className="fids-clock-box" aria-label="Local time">
            <span className="fids-clock-box__date">{dateText}</span>
            <span className="fids-clock-box__time">{timeText}</span>
            <span className="fids-clock-box__tz">{tzText}</span>
          </div>

          {isToday && onCyclePollSpeed ? (
            <button
              type="button"
              className={pollBadgeClass}
              id="poll-status-badge"
              onClick={onCyclePollSpeed}
              aria-live="polite"
              title="Click to cycle live refresh speed (5s / 10s / 15s / 30s / 60s)"
            >
              <span
                className={`fids-led ${
                  isRefreshing
                    ? 'fids-led--amber'
                    : hasLiveGames
                      ? 'fids-led--green'
                      : 'fids-led--amber'
                }`}
                aria-hidden="true"
              />
              <span>
                {isRefreshing
                  ? 'SYNCING...'
                  : `${pollModeLabel} (${formatCountdown(Math.min(secondsUntilPoll, Math.round(pollIntervalMs / 1000)))})`}
              </span>
            </button>
          ) : (
            <div className={pollBadgeClass} id="poll-status-badge" aria-live="polite">
              <span
                className={`fids-led ${
                  isRefreshing
                    ? 'fids-led--amber'
                    : isToday && hasLiveGames
                      ? 'fids-led--green'
                      : 'fids-led--amber'
                }`}
                aria-hidden="true"
              />
              <span>
                {isRefreshing
                  ? 'SYNCING...'
                  : !isToday
                    ? pollModeLabel
                    : `${pollModeLabel} (${formatCountdown(Math.min(secondsUntilPoll, Math.round(pollIntervalMs / 1000)))})`}
              </span>
            </div>
          )}

          {syncStatus !== 'off' && (
            <span
              className={`fids-sync-pill ${syncStatus === 'error' ? 'fids-sync-pill--err' : ''}`}
              title={`Cloud sync: ${syncStatus}`}
            >
              <span
                className={`fids-led ${
                  syncStatus === 'synced'
                    ? 'fids-led--green'
                    : syncStatus === 'error'
                      ? 'fids-led--red'
                      : 'fids-led--amber'
                }`}
                aria-hidden="true"
              />
              {syncStatus === 'synced' ? 'SYNCED' : syncStatus === 'error' ? 'SYNC ERR' : 'SYNC...'}
            </span>
          )}

          <span className="fids-updated" id="last-updated-label">
            {formatUpdatedTime(lastUpdated)}
          </span>

          <button
            type="button"
            id="btn-refresh"
            className="fids-ctrl-btn"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh all active feeds now (R)"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isRefreshing ? 'fids-spin' : undefined}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            REFRESH
          </button>

          <button
            type="button"
            id="btn-presets"
            className={`fids-ctrl-btn ${presetsOpen || activePresetName ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onTogglePresets}
            aria-expanded={presetsOpen}
            aria-controls="presets-bar"
            title="Open saved custom board presets"
          >
            {activePresetName ? `PRESET: ${activePresetName}` : 'PRESETS'}
          </button>

          <button
            type="button"
            id="btn-no-spoiler"
            className={`fids-ctrl-btn ${noSpoiler ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleNoSpoiler}
            title="Mask live & final scores until revealed (H)"
            aria-pressed={noSpoiler}
          >
            {noSpoiler ? 'SPOILERS HIDDEN' : 'NO SPOILER'}
          </button>

          <button
            type="button"
            id="btn-open-picks"
            className={`fids-ctrl-btn ${picksCount > 0 ? 'fids-ctrl-btn--picks' : ''}`}
            onClick={onOpenPicks}
            title="Open personal pick tracker"
          >
            PICKS{picksCount > 0 ? ` (${picksRecordLabel ?? picksCount})` : ''}
          </button>

          <button
            type="button"
            id="btn-autopage"
            className={`fids-ctrl-btn ${autoPage ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleAutoPage}
            title="Toggle airport-style auto-paging (P)"
            aria-pressed={autoPage}
          >
            {autoPage ? 'PAGING ON' : 'PAGE'}
          </button>

          <button
            type="button"
            id="btn-density"
            className={`fids-ctrl-btn ${density === 'compact' ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleDensity}
            title="Toggle compact card density"
            aria-pressed={density === 'compact'}
          >
            {density === 'compact' ? 'STANDARD' : 'COMPACT'}
          </button>

          <button
            type="button"
            id="btn-awake"
            className={`fids-ctrl-btn ${keepAwake ? 'fids-ctrl-btn--awake' : ''}`}
            onClick={onToggleKeepAwake}
            aria-pressed={keepAwake}
            title={
              keepAwake
                ? wakeLockActive
                  ? wakeLockMode === 'fallback'
                    ? 'Screen kept awake via iOS/Safari video fallback (tap to release)'
                    : 'Screen kept awake via Wake Lock (tap to release)'
                  : 'Keep Awake enabled — waiting for browser/tap activation'
                : 'Keep screen unlocked while the board is sitting open'
            }
          >
            <span
              className={`fids-led ${
                !keepAwake
                  ? 'fids-led--silver'
                  : wakeLockActive
                    ? 'fids-led--green'
                    : 'fids-led--amber'
              }`}
              aria-hidden="true"
            />
            {keepAwake ? 'AWAKE ON' : 'AWAKE'}
          </button>

          <button
            type="button"
            id="btn-pip"
            className={`fids-ctrl-btn ${pipOpen ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onTogglePip}
            aria-pressed={pipOpen}
            title="Pop out an always-on-top Mini Score Ticker (Document PiP / floating dock)"
          >
            {pipOpen ? 'PIP ON' : 'MINI PIP'}
          </button>

          <button
            type="button"
            id="btn-fullscreen"
            className={`fids-ctrl-btn ${isFullscreen ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleFullscreen}
            title="Toggle fullscreen mode (F)"
            aria-pressed={isFullscreen}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {isFullscreen ? (
                <>
                  <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                  <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                  <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                  <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                </>
              ) : (
                <>
                  <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                  <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                  <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                  <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                </>
              )}
            </svg>
            {isFullscreen ? 'EXIT FS' : 'FULLSCREEN'}
          </button>

          <button
            type="button"
            id="btn-kiosk"
            className={`fids-ctrl-btn ${kioskMode ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleKiosk}
            title="Toggle kiosk mode (K)"
            aria-pressed={kioskMode}
          >
            KIOSK
          </button>

          <button
            type="button"
            id="btn-rankings"
            className="fids-ctrl-btn"
            onClick={onOpenRankings}
            title="View AP Top 25 rankings and league standings"
          >
            RANKINGS
          </button>

          <button
            type="button"
            id="btn-config"
            className={`fids-ctrl-btn ${configOpen ? 'fids-ctrl-btn--active' : ''}`}
            onClick={onToggleConfig}
            aria-expanded={configOpen}
            aria-controls="config-tray"
            title="Configure leagues, favorites, alerts, paging, and cloud sync"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
              <circle cx="9" cy="6" r="2" fill="#101216" />
              <circle cx="15" cy="12" r="2" fill="#101216" />
              <circle cx="8" cy="18" r="2" fill="#101216" />
            </svg>
            CONFIG
          </button>
        </div>
      </div>
    </header>
  );
}
