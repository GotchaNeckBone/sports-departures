import { ALL_LEAGUE_IDS, isLeagueId } from '../config/leagues';
import type {
  BoardDensity,
  BoardFilter,
  BoardPreset,
  DraftKingsLine,
  FavoritePlayer,
  FavoriteTeam,
  LeagueCacheEntry,
  LeagueId,
  PersistedPrefs,
  PickKind,
  PollSpeedOption,
  ThemeAccent,
  UserPick,
} from '../types/sports';

export const SCORE_CACHE_KEY = 'fids_score_cache_v1';
export const PREFS_STORAGE_KEY = 'fids_board_prefs_v1';
export const DK_LINES_CACHE_KEY = 'fids_dk_lines_v1';

const MAX_CACHE_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_DK_LINE_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const VALID_POLL_SPEEDS: PollSpeedOption[] = [5, 10, 15, 30, 60];
const VALID_THEMES: ThemeAccent[] = ['amber', 'green', 'ice', 'oled'];
const VALID_PICK_KINDS: PickKind[] = [
  'away-spread',
  'home-spread',
  'over',
  'under',
  'away-ml',
  'home-ml',
];

export const DEFAULT_PREFS: PersistedPrefs = {
  favoriteTeams: [],
  favoritePlayers: [],
  visibleLeagues: [...ALL_LEAGUE_IDS],
  activeFilter: 'all',
  density: 'standard',
  autoHideEmptyLeagues: false,
  liveOnly: false,
  autoPage: false,
  autoPageSeconds: 12,
  pollSeconds: 10,
  alertsEnabled: false,
  chimeEnabled: false,
  flapSoundEnabled: false,
  paAnnouncerEnabled: false,
  keepAwake: false,
  clock24h: false,
  themeAccent: 'amber',
  noSpoiler: false,
  picks: [],
  customPresets: [],
};

export function loadDkLinesCache(): Record<string, DraftKingsLine> {
  try {
    const raw = window.localStorage.getItem(DK_LINES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DraftKingsLine>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const valid: Record<string, DraftKingsLine> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!entry || typeof entry !== 'object' || typeof entry.details !== 'string') continue;
      if (typeof entry.lockedAt === 'number' && now - entry.lockedAt > MAX_DK_LINE_AGE_MS) continue;
      valid[key] = entry;
    }
    return valid;
  } catch {
    return {};
  }
}

export function saveDkLinesCache(lines: Record<string, DraftKingsLine>): void {
  try {
    window.localStorage.setItem(DK_LINES_CACHE_KEY, JSON.stringify(lines));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadScoreCache(): Partial<Record<LeagueId, LeagueCacheEntry>> {
  try {
    const raw = window.localStorage.getItem(SCORE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LeagueCacheEntry>;
    if (!parsed || typeof parsed !== 'object') return {};

    const now = Date.now();
    const valid: Partial<Record<LeagueId, LeagueCacheEntry>> = {};

    for (const [key, entry] of Object.entries(parsed)) {
      if (!isLeagueId(key)) continue;
      if (
        !entry ||
        !Array.isArray(entry.games) ||
        typeof entry.fetchedAt !== 'number' ||
        now - entry.fetchedAt > MAX_CACHE_AGE_MS
      ) {
        continue;
      }
      valid[key] = {
        leagueId: key,
        games: entry.games,
        fetchedAt: entry.fetchedAt,
      };
    }

    return valid;
  } catch {
    return {};
  }
}

export function saveScoreCache(cache: Partial<Record<LeagueId, LeagueCacheEntry>>): void {
  try {
    window.localStorage.setItem(SCORE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

function isValidFavoriteTeam(item: unknown): item is FavoriteTeam {
  if (!item || typeof item !== 'object') return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.key === 'string' &&
    typeof candidate.leagueId === 'string' &&
    isLeagueId(candidate.leagueId) &&
    typeof candidate.abbr === 'string' &&
    typeof candidate.name === 'string'
  );
}

function isValidFavoritePlayer(item: unknown): item is FavoritePlayer {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.key === 'string' &&
    typeof c.id === 'string' &&
    typeof c.leagueId === 'string' &&
    isLeagueId(c.leagueId) &&
    typeof c.name === 'string' &&
    (c.teamAbbr === undefined || typeof c.teamAbbr === 'string') &&
    (c.position === undefined || typeof c.position === 'string') &&
    (c.headshot === undefined || typeof c.headshot === 'string')
  );
}

function isValidUserPick(item: unknown): item is UserPick {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.gameId === 'string' &&
    typeof c.leagueId === 'string' &&
    isLeagueId(c.leagueId) &&
    typeof c.matchup === 'string' &&
    typeof c.kind === 'string' &&
    VALID_PICK_KINDS.includes(c.kind as PickKind) &&
    typeof c.selectionLabel === 'string' &&
    (c.lineValue === undefined || (typeof c.lineValue === 'number' && Number.isFinite(c.lineValue))) &&
    (c.odds === undefined || typeof c.odds === 'string') &&
    typeof c.createdAt === 'number' &&
    Number.isFinite(c.createdAt)
  );
}

export function isValidBoardPreset(item: unknown): item is BoardPreset {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  const validFilter =
    c.activeFilter === 'all' ||
    c.activeFilter === 'favorites' ||
    (typeof c.activeFilter === 'string' && isLeagueId(c.activeFilter));
  return (
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    c.name.trim().length > 0 &&
    Array.isArray(c.visibleLeagues) &&
    c.visibleLeagues.length > 0 &&
    c.visibleLeagues.every((id) => typeof id === 'string' && isLeagueId(id)) &&
    validFilter &&
    typeof c.liveOnly === 'boolean' &&
    (c.density === 'standard' || c.density === 'compact') &&
    typeof c.pollSeconds === 'number' &&
    VALID_POLL_SPEEDS.includes(c.pollSeconds as PollSpeedOption) &&
    typeof c.autoPage === 'boolean' &&
    typeof c.themeAccent === 'string' &&
    VALID_THEMES.includes(c.themeAccent as ThemeAccent) &&
    typeof c.noSpoiler === 'boolean' &&
    (c.broadcastFilter === undefined || typeof c.broadcastFilter === 'string')
  );
}

export function loadPrefs(): PersistedPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PREFS,
        visibleLeagues: [...ALL_LEAGUE_IDS],
        favoritePlayers: [],
        picks: [],
        customPresets: [],
      };
    }

    const parsed = JSON.parse(raw) as Partial<Record<keyof PersistedPrefs, unknown>>;
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_PREFS,
        visibleLeagues: [...ALL_LEAGUE_IDS],
        favoritePlayers: [],
        picks: [],
        customPresets: [],
      };
    }

    const favoriteTeams = Array.isArray(parsed.favoriteTeams)
      ? parsed.favoriteTeams.filter(isValidFavoriteTeam)
      : [];
    const favoritePlayers = Array.isArray(parsed.favoritePlayers)
      ? parsed.favoritePlayers.filter(isValidFavoritePlayer).slice(0, 30)
      : [];

    const visibleRaw = Array.isArray(parsed.visibleLeagues)
      ? parsed.visibleLeagues.filter(
          (id): id is LeagueId => typeof id === 'string' && isLeagueId(id),
        )
      : [];
    const visibleLeagues =
      visibleRaw.length > 0 ? Array.from(new Set(visibleRaw)) : [...ALL_LEAGUE_IDS];

    let activeFilter: BoardFilter = 'all';
    if (
      parsed.activeFilter === 'all' ||
      parsed.activeFilter === 'favorites' ||
      (typeof parsed.activeFilter === 'string' && isLeagueId(parsed.activeFilter))
    ) {
      activeFilter = parsed.activeFilter;
    }
    if (activeFilter !== 'all' && activeFilter !== 'favorites' && !visibleLeagues.includes(activeFilter)) {
      activeFilter = 'all';
    }

    const density: BoardDensity =
      parsed.density === 'compact' || parsed.density === 'standard'
        ? parsed.density
        : 'standard';

    const autoHideEmptyLeagues =
      typeof parsed.autoHideEmptyLeagues === 'boolean' ? parsed.autoHideEmptyLeagues : false;
    const liveOnly = typeof parsed.liveOnly === 'boolean' ? parsed.liveOnly : false;
    const autoPage = typeof parsed.autoPage === 'boolean' ? parsed.autoPage : false;
    const autoPageSeconds =
      typeof parsed.autoPageSeconds === 'number' &&
      parsed.autoPageSeconds >= 5 &&
      parsed.autoPageSeconds <= 60
        ? Math.round(parsed.autoPageSeconds)
        : 12;
    const pollSeconds: PollSpeedOption =
      typeof parsed.pollSeconds === 'number' &&
      VALID_POLL_SPEEDS.includes(parsed.pollSeconds as PollSpeedOption)
        ? (parsed.pollSeconds as PollSpeedOption)
        : 15;
    const alertsEnabled = typeof parsed.alertsEnabled === 'boolean' ? parsed.alertsEnabled : false;
    const chimeEnabled = typeof parsed.chimeEnabled === 'boolean' ? parsed.chimeEnabled : false;
    const flapSoundEnabled =
      typeof parsed.flapSoundEnabled === 'boolean' ? parsed.flapSoundEnabled : false;
    const paAnnouncerEnabled =
      typeof parsed.paAnnouncerEnabled === 'boolean' ? parsed.paAnnouncerEnabled : false;
    const keepAwake = typeof parsed.keepAwake === 'boolean' ? parsed.keepAwake : false;
    const clock24h = typeof parsed.clock24h === 'boolean' ? parsed.clock24h : false;
    const themeAccent: ThemeAccent =
      typeof parsed.themeAccent === 'string' && VALID_THEMES.includes(parsed.themeAccent as ThemeAccent)
        ? (parsed.themeAccent as ThemeAccent)
        : 'amber';
    const noSpoiler = typeof parsed.noSpoiler === 'boolean' ? parsed.noSpoiler : false;
    const picks = Array.isArray(parsed.picks)
      ? parsed.picks.filter(isValidUserPick).slice(0, 40)
      : [];
    const customPresets = Array.isArray(parsed.customPresets)
      ? parsed.customPresets.filter(isValidBoardPreset).slice(0, 12)
      : [];

    return {
      favoriteTeams,
      favoritePlayers,
      visibleLeagues,
      activeFilter,
      density,
      autoHideEmptyLeagues,
      liveOnly,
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
      noSpoiler,
      picks,
      customPresets,
    };
  } catch {
    return {
      ...DEFAULT_PREFS,
      visibleLeagues: [...ALL_LEAGUE_IDS],
      favoritePlayers: [],
      picks: [],
      customPresets: [],
    };
  }
}

export function savePrefs(prefs: PersistedPrefs): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}
