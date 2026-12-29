import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { LEAGUE_BY_ID, LEAGUES } from '../config/leagues';
import type { SyncStatus } from '../hooks/useCloudSync';
import type { WakeLockMode } from '../hooks/useWakeLock';
import {
  canUseNotifications,
  playAirportChime,
  playFlapClick,
  playTestPAAnnouncement,
  requestNotificationPermission,
} from '../services/alerts';
import { fetchLeagueTeams } from '../services/teamApi';
import { makeFavoriteKey } from '../types/sports';
import type {
  BoardDensity,
  FavoritePlayer,
  FavoriteTeam,
  LeagueId,
  LeagueTeamDirectoryItem,
  NormalizedGame,
  PlayerSelectionTarget,
  PollSpeedOption,
  ThemeAccent,
} from '../types/sports';

interface ConfigTrayProps {
  visibleLeagues: LeagueId[];
  favoriteTeams: FavoriteTeam[];
  favoritePlayers: FavoritePlayer[];
  favoriteKeys: Set<string>;
  allLoadedGames: NormalizedGame[];
  density: BoardDensity;
  autoHideEmptyLeagues: boolean;
  liveOnly: boolean;
  noSpoiler: boolean;
  autoPage: boolean;
  autoPageSeconds: number;
  pollSeconds: PollSpeedOption;
  alertsEnabled: boolean;
  chimeEnabled: boolean;
  flapSoundEnabled: boolean;
  paAnnouncerEnabled: boolean;
  keepAwake: boolean;
  clock24h: boolean;
  themeAccent: ThemeAccent;
  wakeLockSupported: boolean;
  wakeLockMode: WakeLockMode;
  syncUser: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  syncPopupFallbackUrl: string | null;
  onToggleLeague: (leagueId: LeagueId) => void;
  onShowAllLeagues: () => void;
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onToggleFavoritePlayer: (player: Omit<FavoritePlayer, 'key'>) => void;
  onOpenPlayer: (target: PlayerSelectionTarget) => void;
  onToggleDensity: () => void;
  onToggleAutoHideEmpty: () => void;
  onToggleLiveOnly: () => void;
  onToggleNoSpoiler: () => void;
  onToggleAutoPage: () => void;
  onSetAutoPageSeconds: (seconds: number) => void;
  onSetPollSeconds: (seconds: PollSpeedOption) => void;
  onSetAlertsEnabled: (enabled: boolean) => void;
  onToggleChimeEnabled: () => void;
  onToggleFlapSound: () => void;
  onTogglePaAnnouncer: () => void;
  onToggleKeepAwake: () => void;
  onToggleClock24h: () => void;
  onSetThemeAccent: (theme: ThemeAccent) => void;
  onToggleKiosk: () => void;
  onTestFlap: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const PAGE_INTERVAL_OPTIONS = [8, 12, 18];
const POLL_SPEED_OPTIONS: PollSpeedOption[] = [5, 10, 15, 30, 60];
const THEME_OPTIONS: Array<{ id: ThemeAccent; label: string }> = [
  { id: 'amber', label: 'AMBER' },
  { id: 'green', label: 'GREEN' },
  { id: 'ice', label: 'ICE' },
  { id: 'oled', label: 'OLED' },
];
const TEAM_LEAGUES: LeagueId[] = [
  'nfl',
  'cfb',
  'nba',
  'wnba',
  'cbb',
  'wcbb',
  'nhl',
  'mlb',
  'epl',
  'laliga',
  'seriea',
  'bundesliga',
  'mls',
  'ucl',
];

export function ConfigTray({
  visibleLeagues,
  favoriteTeams,
  favoritePlayers,
  favoriteKeys,
  allLoadedGames,
  density,
  autoHideEmptyLeagues,
  liveOnly,
  noSpoiler,
  autoPage,
  autoPageSeconds,
  pollSeconds,
  alertsEnabled,
  chimeEnabled,
  flapSoundEnabled,
  paAnnouncerEnabled,
  keepAwake,
  clock24h,
  themeAccent,
  wakeLockSupported,
  wakeLockMode,
  syncUser,
  syncStatus,
  syncError,
  syncPopupFallbackUrl,
  onToggleLeague,
  onShowAllLeagues,
  onToggleFavorite,
  onToggleFavoritePlayer,
  onOpenPlayer,
  onToggleDensity,
  onToggleAutoHideEmpty,
  onToggleLiveOnly,
  onToggleNoSpoiler,
  onToggleAutoPage,
  onSetAutoPageSeconds,
  onSetPollSeconds,
  onSetAlertsEnabled,
  onToggleChimeEnabled,
  onToggleFlapSound,
  onTogglePaAnnouncer,
  onToggleKeepAwake,
  onToggleClock24h,
  onSetThemeAccent,
  onToggleKiosk,
  onTestFlap,
  onSignIn,
  onSignOut,
}: ConfigTrayProps) {
  const [query, setQuery] = useState('');
  const [searchLeague, setSearchLeague] = useState<'loaded' | LeagueId>('loaded');
  const [rosterTeams, setRosterTeams] = useState<LeagueTeamDirectoryItem[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [notifHint, setNotifHint] = useState<string | null>(null);

  useEffect(() => {
    if (searchLeague === 'loaded') return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (!active) return;
      setRosterLoading(true);
      setRosterError(null);
      void fetchLeagueTeams(searchLeague)
        .then((list) => {
          if (active) {
            setRosterTeams(list);
            setRosterLoading(false);
          }
        })
        .catch(() => {
          if (active) {
            setRosterTeams([]);
            setRosterError('Unable to load full roster right now.');
            setRosterLoading(false);
          }
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchLeague]);

  const availableTeams = useMemo<FavoriteTeam[]>(() => {
    if (searchLeague !== 'loaded') {
      return rosterTeams
        .filter((t) => t.leagueId === searchLeague)
        .map((t) => ({
          key: makeFavoriteKey(t.leagueId, t.abbr),
          leagueId: t.leagueId,
          abbr: t.abbr,
          name: t.displayName,
        }));
    }

    const map = new Map<string, FavoriteTeam>();
    for (const game of allLoadedGames) {
      const awayKey = makeFavoriteKey(game.leagueId, game.away.abbr);
      if (!map.has(awayKey)) {
        map.set(awayKey, {
          key: awayKey,
          leagueId: game.leagueId,
          abbr: game.away.abbr,
          name: game.away.displayName,
        });
      }
      const homeKey = makeFavoriteKey(game.leagueId, game.home.abbr);
      if (!map.has(homeKey)) {
        map.set(homeKey, {
          key: homeKey,
          leagueId: game.leagueId,
          abbr: game.home.abbr,
          name: game.home.displayName,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [allLoadedGames, searchLeague, rosterTeams]);

  const searchMatches = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return [];
    return availableTeams
      .filter(
        (t) =>
          !favoriteKeys.has(t.key) &&
          (t.name.toLowerCase().includes(trimmed) ||
            t.abbr.toLowerCase().includes(trimmed) ||
            LEAGUE_BY_ID[t.leagueId].fidsCode.toLowerCase().includes(trimmed)),
      )
      .slice(0, 10);
  }, [availableTeams, favoriteKeys, query]);

  const handleToggleAlerts = async () => {
    setNotifHint(null);
    if (alertsEnabled) {
      onSetAlertsEnabled(false);
      return;
    }
    if (!canUseNotifications()) {
      setNotifHint('Notifications are not supported in this browser.');
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      onSetAlertsEnabled(true);
    } else if (perm === 'denied') {
      setNotifHint('Notifications are blocked in browser settings.');
    } else {
      setNotifHint('Allow notifications to receive favorite score alerts.');
    }
  };

  return (
    <section id="config-tray" className="fids-config-tray" aria-label="Board configuration">
      <div className="fids-config-tray__inner fids-config-tray__inner--wide">
        <div className="fids-config-group">
          <div className="fids-config-group__title">
            <span>VISIBLE LEAGUES</span>
            {visibleLeagues.length < LEAGUES.length && (
              <button type="button" className="fids-link-btn" onClick={onShowAllLeagues}>
                SHOW ALL
              </button>
            )}
          </div>
          <div className="fids-switch-grid">
            {LEAGUES.map((league) => {
              const isOn = visibleLeagues.includes(league.id);
              const isOnlyOne = isOn && visibleLeagues.length === 1;
              return (
                <button
                  key={league.id}
                  type="button"
                  id={`toggle-league-${league.id}`}
                  aria-pressed={isOn}
                  disabled={isOnlyOne}
                  className={`fids-league-toggle ${isOn ? 'fids-league-toggle--on' : ''}`}
                  onClick={() => onToggleLeague(league.id)}
                  title={isOnlyOne ? 'At least one league must remain visible' : `Toggle ${league.label}`}
                >
                  {isOn ? '● ' : '○ '}
                  {league.fidsCode}
                </button>
              );
            })}
          </div>
          <div className="fids-config-actions">
            <button
              type="button"
              id="btn-autohide-empty"
              className={`fids-ctrl-btn ${autoHideEmptyLeagues ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleAutoHideEmpty}
              aria-pressed={autoHideEmptyLeagues}
            >
              AUTO-HIDE EMPTY: {autoHideEmptyLeagues ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="btn-config-live-only"
              className={`fids-ctrl-btn ${liveOnly ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleLiveOnly}
              aria-pressed={liveOnly}
            >
              LIVE ONLY: {liveOnly ? 'ON' : 'OFF'}
            </button>
          </div>
          <p className="fids-config-hint">
            Auto-hide conceals tabs with no active games. Live only hides upcoming and final games.
          </p>
        </div>

        <div className="fids-config-group">
          <div className="fids-config-group__title">
            <span>PINNED TEAMS ({favoriteTeams.length})</span>
          </div>
          <div className="fids-fav-search-row">
            <select
              id="fav-league-select"
              className="fids-conf-select"
              aria-label="Team search league"
              value={searchLeague}
              onChange={(e) => {
                const next = e.target.value as 'loaded' | LeagueId;
                setSearchLeague(next);
                setRosterTeams([]);
                setRosterError(null);
              }}
            >
              <option value="loaded">TODAY&apos;S SLATE</option>
              {TEAM_LEAGUES.map((lid) => (
                <option key={lid} value={lid}>
                  ALL {LEAGUE_BY_ID[lid].fidsCode}
                </option>
              ))}
            </select>
            <input
              type="search"
              id="fav-team-search"
              className="fids-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchLeague === 'loaded'
                  ? 'Search loaded teams (LAL, KC, ARS)...'
                  : `Search any ${LEAGUE_BY_ID[searchLeague].fidsCode} team...`
              }
            />
          </div>
          {searchLeague !== 'loaded' && (
            <p className="fids-config-hint">
              {rosterLoading
                ? `LOADING ${LEAGUE_BY_ID[searchLeague].fidsCode} ROSTER...`
                : rosterError
                  ? rosterError
                  : `${availableTeams.length} ${LEAGUE_BY_ID[searchLeague].fidsCode} TEAMS READY`}
            </p>
          )}
          {searchMatches.length > 0 && (
            <div className="fids-chip-list">
              {searchMatches.map((team) => (
                <button
                  key={team.key}
                  type="button"
                  className="fids-chip fids-chip--add"
                  onClick={() => {
                    onToggleFavorite(team);
                    setQuery('');
                  }}
                >
                  + {LEAGUE_BY_ID[team.leagueId].fidsCode} {team.abbr}
                </button>
              ))}
            </div>
          )}
          {favoriteTeams.length > 0 ? (
            <div className="fids-chip-list">
              {favoriteTeams.map((team) => (
                <button
                  key={team.key}
                  type="button"
                  className="fids-chip fids-chip--fav"
                  onClick={() => onToggleFavorite(team)}
                  title={`Unpin ${team.name}`}
                >
                  &#9733; {LEAGUE_BY_ID[team.leagueId].fidsCode} {team.abbr} &times;
                </button>
              ))}
            </div>
          ) : (
            <p className="fids-config-hint">
              No pinned teams yet. Search any league above or click &#9734; in Standings.
            </p>
          )}
          <div className="fids-config-group__title fids-config-group__title--sub">
            <span>STAR WATCH PLAYERS ({favoritePlayers.length})</span>
          </div>
          {favoritePlayers.length > 0 ? (
            <div className="fids-chip-list">
              {favoritePlayers.map((player) => (
                <div key={player.key} className="fids-chip-group">
                  <button
                    type="button"
                    className="fids-chip fids-chip--fav"
                    onClick={() =>
                      onOpenPlayer({
                        leagueId: player.leagueId,
                        athleteId: player.id,
                        name: player.name,
                        teamAbbr: player.teamAbbr,
                        position: player.position,
                      })
                    }
                  >
                    &#9733; {LEAGUE_BY_ID[player.leagueId].fidsCode} {player.name}
                  </button>
                  <button
                    type="button"
                    className="fids-chip fids-chip--remove"
                    aria-label={`Unpin ${player.name}`}
                    onClick={() => onToggleFavoritePlayer(player)}
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="fids-config-hint">
              Click any player in a Box Score or Leaders panel to pin them to Star Watch.
            </p>
          )}
        </div>

        <div className="fids-config-group">
          <div className="fids-config-group__title">
            <span>DISPLAY, SPEED &amp; AUDIO</span>
          </div>
          <div className="fids-config-actions">
            <span className="fids-inline-label">THEME:</span>
            <div className="fids-interval-group" role="group" aria-label="Theme accent">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  id={`theme-${t.id}`}
                  className={`fids-interval-btn ${themeAccent === t.id ? 'fids-interval-btn--active' : ''}`}
                  onClick={() => onSetThemeAccent(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              id="btn-clock-24h"
              className={`fids-ctrl-btn ${clock24h ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleClock24h}
              aria-pressed={clock24h}
            >
              {clock24h ? '24H' : '12H'}
            </button>
          </div>
          <div className="fids-config-actions">
            <span className="fids-inline-label">LIVE POLL:</span>
            <div className="fids-interval-group" role="group" aria-label="Live refresh speed">
              {POLL_SPEED_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  id={`poll-speed-${sec}`}
                  className={`fids-interval-btn ${pollSeconds === sec ? 'fids-interval-btn--active' : ''}`}
                  onClick={() => onSetPollSeconds(sec)}
                >
                  {sec}S
                </button>
              ))}
            </div>
          </div>
          <div className="fids-config-actions">
            <button
              type="button"
              id="btn-config-density"
              className="fids-ctrl-btn"
              onClick={onToggleDensity}
            >
              DENSITY: {density.toUpperCase()}
            </button>
            <button
              type="button"
              id="btn-config-nospoiler"
              className={`fids-ctrl-btn ${noSpoiler ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleNoSpoiler}
              aria-pressed={noSpoiler}
            >
              NO SPOILER: {noSpoiler ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="btn-config-autopage"
              className={`fids-ctrl-btn ${autoPage ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleAutoPage}
              aria-pressed={autoPage}
            >
              AUTO-PAGE: {autoPage ? 'ON' : 'OFF'}
            </button>
            {autoPage && (
              <div className="fids-interval-group" role="group" aria-label="Auto-page interval">
                {PAGE_INTERVAL_OPTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    className={`fids-interval-btn ${autoPageSeconds === sec ? 'fids-interval-btn--active' : ''}`}
                    onClick={() => onSetAutoPageSeconds(sec)}
                  >
                    {sec}S
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="fids-config-actions">
            <button
              type="button"
              id="btn-alerts"
              className={`fids-ctrl-btn ${alertsEnabled ? 'fids-ctrl-btn--active' : ''}`}
              onClick={() => {
                void handleToggleAlerts();
              }}
              aria-pressed={alertsEnabled}
            >
              ALERTS: {alertsEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="btn-chime"
              className={`fids-ctrl-btn ${chimeEnabled ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleChimeEnabled}
              aria-pressed={chimeEnabled}
            >
              CHIME: {chimeEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="btn-flap-sound"
              className={`fids-ctrl-btn ${flapSoundEnabled ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onToggleFlapSound}
              aria-pressed={flapSoundEnabled}
            >
              FLAP CLICK: {flapSoundEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              id="btn-pa-announcer"
              className={`fids-ctrl-btn ${paAnnouncerEnabled ? 'fids-ctrl-btn--active' : ''}`}
              onClick={onTogglePaAnnouncer}
              aria-pressed={paAnnouncerEnabled}
              title="Hands-free airport PA voice readouts for pinned team updates (muted during No-Spoiler)"
            >
              PA VOICE: {paAnnouncerEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="fids-config-actions">
            <button
              type="button"
              className="fids-ctrl-btn"
              onClick={playAirportChime}
              title="Preview airport PA chime"
            >
              TEST CHIME
            </button>
            <button
              type="button"
              className="fids-ctrl-btn"
              onClick={() => playFlapClick(true)}
              title="Preview split-flap click sound"
            >
              TEST CLICK
            </button>
            <button
              type="button"
              id="btn-test-pa"
              className="fids-ctrl-btn"
              onClick={playTestPAAnnouncement}
              title="Preview airport PA voice announcer readout"
            >
              TEST PA
            </button>
            <button
              type="button"
              id="btn-test-flap"
              className="fids-ctrl-btn"
              onClick={onTestFlap}
              title="Preview the mechanical split-flap animation (+3 pts)"
            >
              TEST FLAP
            </button>
            {wakeLockSupported && (
              <button
                type="button"
                id="btn-keep-awake"
                className={`fids-ctrl-btn ${keepAwake ? 'fids-ctrl-btn--active' : ''}`}
                onClick={onToggleKeepAwake}
                aria-pressed={keepAwake}
                title={
                  keepAwake
                    ? wakeLockMode === 'fallback'
                      ? 'Active via silent looping video fallback (iOS/Safari)'
                      : 'Active via native Screen Wake Lock'
                    : 'Keep screen unlocked while the board is open'
                }
              >
                <span
                  className={`fids-led ${keepAwake ? 'fids-led--green' : 'fids-led--silver'}`}
                  aria-hidden="true"
                />
                AWAKE: {keepAwake ? (wakeLockMode === 'fallback' ? 'ON (iOS)' : 'ON') : 'OFF'}
              </button>
            )}
            <button
              type="button"
              className="fids-ctrl-btn"
              onClick={onToggleKiosk}
            >
              KIOSK
            </button>
          </div>
          {notifHint && <p className="fids-config-hint fids-config-hint--amber">{notifHint}</p>}
          <p className="fids-config-hint">
            Crunch time auto-boosts to 5s &middot; Open live games stream play-by-play every 4s. Shortcuts: <code>0</code> All &middot; <code>S</code> Favs &middot; <code>L</code> Live &middot; <code>H</code> Spoiler &middot; <code>R</code> Refresh &middot; <code>F</code> FS &middot; <code>K</code> Kiosk
          </p>
        </div>

        <div className="fids-config-group">
          <div className="fids-config-group__title">
            <span>SYNC ACROSS DEVICES</span>
          </div>
          {syncUser ? (
            <>
              <div className="fids-sync-card">
                <span className="fids-sync-card__email">
                  {syncUser.displayName || syncUser.email || 'Signed in'}
                </span>
                <span className="fids-sync-card__state">
                  {syncStatus === 'synced'
                    ? 'UP TO DATE'
                    : syncStatus === 'syncing'
                      ? 'SYNCING...'
                      : syncStatus === 'error'
                        ? 'SYNC ERROR'
                        : 'READY'}
                </span>
              </div>
              <div className="fids-config-actions">
                <button
                  type="button"
                  id="btn-sync-signout"
                  className="fids-ctrl-btn"
                  onClick={onSignOut}
                >
                  SIGN OUT
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="fids-config-actions">
                <button
                  type="button"
                  id="btn-sync-signin"
                  className="fids-ctrl-btn fids-ctrl-btn--active"
                  onClick={onSignIn}
                >
                  SIGN IN TO SYNC
                </button>
              </div>
              <p className="fids-config-hint">
                Optional. Keep your pinned teams, picks, and display settings synced across screens. No sign-in required for local use.
              </p>
            </>
          )}
          {syncError && <p className="fids-config-hint fids-config-hint--amber">{syncError}</p>}
          {syncPopupFallbackUrl && (
            <a
              href={syncPopupFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="fids-link-btn"
            >
              OPEN IN BROWSER TO SIGN IN
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
