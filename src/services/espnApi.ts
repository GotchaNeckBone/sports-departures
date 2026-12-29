import { LEAGUE_BY_ID } from '../config/leagues';
import { loadDkLinesCache, saveDkLinesCache } from './cache';
import type {
  DraftKingsLine,
  GameHeatInfo,
  GameSituation,
  GameState,
  GameVenue,
  LeaderboardEntry,
  LeaderItem,
  LeagueConfig,
  MatchEvent,
  NormalizedGame,
  PickKind,
  ScoreDelta,
  StarWatchBadge,
  StatItem,
  TeamInfo,
  UserPick,
  WinProbability,
} from '../types/sports';

interface RawEspnLeaderEntry {
  displayValue?: string;
  athlete?: {
    id?: string;
    shortName?: string;
    displayName?: string;
  };
  team?: {
    id?: string;
  };
}

interface RawEspnLeaderGroup {
  name?: string;
  shortDisplayName?: string;
  displayName?: string;
  leaders?: RawEspnLeaderEntry[];
}

interface RawEspnStat {
  name?: string;
  abbreviation?: string;
  displayValue?: string;
}

interface RawEspnLinescore {
  value?: number | string;
  displayValue?: string;
  tiebreak?: number;
  winner?: boolean;
  period?: number;
  linescores?: Array<{ period?: number }>;
}

interface RawEspnAthlete {
  id?: string;
  fullName?: string;
  displayName?: string;
  shortName?: string;
  flag?: { href?: string; alt?: string };
  headshot?: { href?: string };
}

interface RawEspnWeather {
  displayValue?: string;
  temperature?: number;
}

interface RawEspnCompetitor {
  id?: string;
  order?: number;
  homeAway?: string;
  score?: string | number;
  winner?: boolean;
  hits?: number;
  errors?: number;
  curatedRank?: {
    current?: number;
  };
  records?: Array<{
    type?: string;
    summary?: string;
  }>;
  linescores?: RawEspnLinescore[];
  statistics?: RawEspnStat[];
  leaders?: RawEspnLeaderGroup[];
  athlete?: RawEspnAthlete;
  team?: {
    id?: string;
    abbreviation?: string;
    shortDisplayName?: string;
    displayName?: string;
    name?: string;
    logo?: string;
    color?: string;
    alternateColor?: string;
    logos?: Array<{ href?: string }>;
  };
}

interface RawEspnDetail {
  type?: {
    text?: string;
  };
  clock?: {
    displayValue?: string;
  };
  team?: {
    id?: string;
  };
  scoringPlay?: boolean;
  redCard?: boolean;
  penaltyKick?: boolean;
  ownGoal?: boolean;
  athletesInvolved?: Array<{
    shortName?: string;
    displayName?: string;
  }>;
}

interface RawEspnBroadcast {
  market?: string;
  names?: string[];
}

interface RawEspnGeoBroadcast {
  market?: {
    type?: string;
  };
  media?: {
    shortName?: string;
  };
}

interface RawEspnCompetition {
  id?: string;
  date?: string;
  neutralSite?: boolean;
  attendance?: number;
  type?: {
    abbreviation?: string;
    text?: string;
  };
  competitors?: RawEspnCompetitor[];
  leaders?: RawEspnLeaderGroup[];
  details?: RawEspnDetail[];
  broadcasts?: RawEspnBroadcast[];
  geoBroadcasts?: RawEspnGeoBroadcast[];
  notes?: Array<{
    headline?: string;
    text?: string;
  }>;
  headlines?: Array<{
    shortLinkText?: string;
    description?: string;
  }>;
  weather?: RawEspnWeather;
  odds?: Array<{
    provider?: {
      id?: string;
      name?: string;
    };
    details?: string;
    overUnder?: number;
    spread?: number;
    awayTeamOdds?: { favorite?: boolean; favoriteAtOpen?: boolean };
    homeTeamOdds?: { favorite?: boolean; favoriteAtOpen?: boolean };
    moneyline?: {
      home?: { open?: { odds?: string }; close?: { odds?: string } };
      away?: { open?: { odds?: string }; close?: { odds?: string } };
    };
    pointSpread?: {
      home?: { open?: { line?: string; odds?: string }; close?: { line?: string; odds?: string } };
      away?: { open?: { line?: string; odds?: string }; close?: { line?: string; odds?: string } };
    };
    total?: {
      over?: { open?: { line?: string; odds?: string }; close?: { line?: string; odds?: string } };
      under?: { open?: { line?: string; odds?: string }; close?: { line?: string; odds?: string } };
    };
  }>;
  situation?: {
    possession?: string;
    shortDownDistanceText?: string;
    downDistanceText?: string;
    isRedZone?: boolean;
    balls?: number;
    strikes?: number;
    outs?: number;
    onFirst?: boolean;
    onSecond?: boolean;
    onThird?: boolean;
    batter?: { athlete?: { shortName?: string; displayName?: string } };
    pitcher?: { athlete?: { shortName?: string; displayName?: string } };
    powerPlay?: boolean;
    powerPlayTeam?: string;
    lastPlay?: {
      text?: string;
      probability?: {
        homeWinPercentage?: number;
        awayWinPercentage?: number;
      };
    };
  };
  venue?: {
    fullName?: string;
    indoor?: boolean;
    grass?: boolean;
    address?: {
      city?: string;
      state?: string;
      country?: string;
    };
  };
  status?: {
    displayClock?: string;
    period?: number;
    type?: {
      state?: string;
      detail?: string;
      shortDetail?: string;
      description?: string;
    };
  };
}

interface RawEspnGrouping {
  grouping?: {
    slug?: string;
    displayName?: string;
  };
  competitions?: RawEspnCompetition[];
}

interface RawEspnEvent {
  id?: string;
  date?: string;
  name?: string;
  shortName?: string;
  weather?: RawEspnWeather;
  competitions?: RawEspnCompetition[];
  groupings?: RawEspnGrouping[];
  status?: RawEspnCompetition['status'];
}

interface RawEspnResponse {
  events?: RawEspnEvent[];
}

function toGameState(raw?: string): GameState {
  if (raw === 'in' || raw === 'post' || raw === 'pre') {
    return raw;
  }
  return 'pre';
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatPreGameStatus(startMs: number, shortDetail: string): string {
  if (!Number.isFinite(startMs)) {
    return shortDetail ? shortDetail.toUpperCase() : 'TBD';
  }
  const date = new Date(startMs);
  const now = new Date();
  const isTbd = shortDetail.trim().toUpperCase() === 'TBD';

  if (isTbd) {
    const dayStr = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
    })
      .format(date)
      .toUpperCase();
    return `${dayStr} · TBD`;
  }

  const timeStr = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
    .format(date)
    .toUpperCase();

  if (isSameLocalDay(date, now)) {
    return timeStr;
  }

  const dayStr = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  })
    .format(date)
    .toUpperCase();
  return `${dayStr} · ${timeStr}`;
}

export function formatStatusText(
  state: GameState,
  startMs: number,
  shortDetail: string,
  detail: string,
  period: number,
  clock: string,
): string {
  const cleanShort = (shortDetail || detail || '').trim();
  if (state === 'pre') {
    return formatPreGameStatus(startMs, cleanShort);
  }
  if (state === 'in') {
    if (cleanShort) {
      return cleanShort.toUpperCase().replace(/\s*-\s*/g, ' ');
    }
    if (period > 0 && clock) {
      return `P${period} ${clock}`.toUpperCase();
    }
    return 'LIVE';
  }
  // Post
  return (cleanShort || 'FINAL').toUpperCase();
}

function extractBroadcasts(comp: RawEspnCompetition): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];

  const push = (name?: string) => {
    const trimmed = name?.trim();
    if (!trimmed) return;
    const key = trimmed.toUpperCase();
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(trimmed);
  };

  // National broadcasts first
  const broadcasts = comp.broadcasts ?? [];
  for (const b of broadcasts) {
    if (b.market?.toLowerCase() === 'national') {
      for (const n of b.names ?? []) push(n);
    }
  }
  for (const g of comp.geoBroadcasts ?? []) {
    if (g.market?.type?.toLowerCase() === 'national') {
      push(g.media?.shortName);
    }
  }
  // Regional / home / away next
  for (const b of broadcasts) {
    if (b.market?.toLowerCase() !== 'national') {
      for (const n of b.names ?? []) push(n);
    }
  }
  for (const g of comp.geoBroadcasts ?? []) {
    push(g.media?.shortName);
  }

  return ordered;
}

function extractLeaders(
  competitor: RawEspnCompetitor,
  competitionLeaders: RawEspnLeaderGroup[] | undefined,
  teamId: string,
): LeaderItem[] {
  const results: LeaderItem[] = [];
  const source = competitor.leaders ?? [];

  for (const group of source) {
    if (results.length >= 3) break;
    const top = group.leaders?.[0];
    if (!top?.displayValue) continue;
    const category = (group.shortDisplayName || group.displayName || group.name || '').trim();
    if (category.toUpperCase() === 'RAT') continue;
    const athlete = (top.athlete?.shortName || top.athlete?.displayName || '').trim();
    if (!athlete) continue;
    results.push({
      category: category.toUpperCase(),
      athlete,
      athleteId: top.athlete?.id ? String(top.athlete.id) : undefined,
      value: top.displayValue.trim(),
    });
  }

  if (results.length > 0 || !competitionLeaders || !teamId) {
    return results;
  }

  for (const group of competitionLeaders) {
    if (results.length >= 3) break;
    const matched = group.leaders?.find((entry) => entry.team?.id === teamId);
    if (!matched?.displayValue) continue;
    const category = (group.shortDisplayName || group.displayName || group.name || '').trim();
    const athlete = (matched.athlete?.shortName || matched.athlete?.displayName || '').trim();
    if (!athlete) continue;
    results.push({
      category: category.toUpperCase(),
      athlete,
      athleteId: matched.athlete?.id ? String(matched.athlete.id) : undefined,
      value: matched.displayValue.trim(),
    });
  }

  return results;
}

function extractKeyStats(competitor: RawEspnCompetitor, sport: LeagueConfig['sport']): StatItem[] {
  const stats = competitor.statistics ?? [];
  if (stats.length === 0) return [];

  const findStat = (keys: string[]): RawEspnStat | undefined =>
    stats.find((s) => {
      const abbr = (s.abbreviation ?? '').toUpperCase();
      const name = (s.name ?? '').toLowerCase();
      return keys.some((k) => abbr === k.toUpperCase() || name === k.toLowerCase());
    });

  const picked: StatItem[] = [];
  if (sport === 'soccer') {
    const poss = findStat(['PP', 'possessionPct']);
    const shots = findStat(['SHAST', 'totalShots']);
    const sog = findStat(['SOG', 'shotsOnTarget']);
    const fouls = findStat(['FC', 'foulsCommitted']);
    if (poss?.displayValue) picked.push({ label: 'POSS', value: `${poss.displayValue}%` });
    if (shots?.displayValue) picked.push({ label: 'SH', value: shots.displayValue });
    if (sog?.displayValue) picked.push({ label: 'SOT', value: sog.displayValue });
    if (fouls?.displayValue) picked.push({ label: 'FLS', value: fouls.displayValue });
  } else if (sport === 'basketball') {
    const fg = findStat(['FG%']);
    const reb = findStat(['REB']);
    const ast = findStat(['AST']);
    if (fg?.displayValue) picked.push({ label: 'FG%', value: `${fg.displayValue}%` });
    if (reb?.displayValue) picked.push({ label: 'REB', value: reb.displayValue });
    if (ast?.displayValue) picked.push({ label: 'AST', value: ast.displayValue });
  } else if (sport === 'hockey') {
    const sv = findStat(['SV']);
    const svPct = findStat(['SV%']);
    if (sv?.displayValue) picked.push({ label: 'SV', value: sv.displayValue });
    if (svPct?.displayValue) picked.push({ label: 'SV%', value: svPct.displayValue });
  }
  return picked;
}

function deriveAthleteAbbr(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const last = (parts[parts.length - 1] ?? name).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (last.length >= 3) return last.slice(0, 4);
  const clean = name.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return clean.slice(0, 4) || 'ATH';
}

function normalizeTeam(
  comp: RawEspnCompetitor | undefined,
  state: GameState,
  sport: LeagueConfig['sport'],
  competitionLeaders: RawEspnLeaderGroup[] | undefined,
): TeamInfo {
  const team = comp?.team;
  const athlete = comp?.athlete;
  const isAthleteOnly = !team && Boolean(athlete);

  const teamId = String(team?.id ?? athlete?.id ?? comp?.id ?? '');
  const displayName = isAthleteOnly
    ? (athlete?.displayName || athlete?.fullName || 'TBD')
    : (team?.displayName || team?.shortDisplayName || team?.name || 'TBD');
  const shortName = isAthleteOnly
    ? (athlete?.shortName || displayName)
    : (team?.shortDisplayName || team?.name || displayName);
  const abbr = isAthleteOnly
    ? deriveAthleteAbbr(displayName)
    : (team?.abbreviation || 'TBD').toUpperCase();

  const rankRaw = comp?.curatedRank?.current;
  const rank = typeof rankRaw === 'number' && rankRaw >= 1 && rankRaw <= 25 ? rankRaw : undefined;
  const overallRecord =
    comp?.records?.find((r) => r.type === 'total')?.summary ?? comp?.records?.[0]?.summary;
  const homeRecord = comp?.records?.find((r) => r.type === 'home')?.summary;
  const roadRecord = comp?.records?.find((r) => r.type === 'road')?.summary;
  const confRecord = comp?.records?.find((r) => r.type === 'vsconf')?.summary;

  const linescores = (comp?.linescores ?? []).map((ls) => {
    if (sport === 'tennis' && ls.value != null && Number.isFinite(Number(ls.value))) {
      const games = Math.round(Number(ls.value));
      return typeof ls.tiebreak === 'number' ? `${games}(${ls.tiebreak})` : String(games);
    }
    if (ls.displayValue != null && String(ls.displayValue).trim() !== '') {
      return String(ls.displayValue);
    }
    if (ls.value != null && Number.isFinite(Number(ls.value))) {
      return String(Math.round(Number(ls.value)));
    }
    return '-';
  });

  let score = state === 'pre' ? '' : String(comp?.score ?? '0');
  if (sport === 'tennis' && state !== 'pre') {
    const setsWon = (comp?.linescores ?? []).filter((ls) => ls.winner === true).length;
    score = String(setsWon);
  }

  const logo = isAthleteOnly
    ? (athlete?.headshot?.href || athlete?.flag?.href || undefined)
    : (team?.logo || team?.logos?.[0]?.href || undefined);
  const normalizeHex = (raw?: string): string | undefined => {
    if (!raw) return undefined;
    const cleaned = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return `#${cleaned}`;
    return undefined;
  };
  const color = normalizeHex(team?.color);
  const alternateColor = normalizeHex(team?.alternateColor);

  return {
    id: teamId,
    abbr,
    shortName,
    displayName,
    score,
    winner: comp?.winner,
    rank,
    record: overallRecord,
    homeRecord,
    roadRecord,
    confRecord,
    logo,
    color,
    alternateColor,
    linescores,
    hits: typeof comp?.hits === 'number' ? comp.hits : undefined,
    errors: typeof comp?.errors === 'number' ? comp.errors : undefined,
    stats: extractKeyStats(comp ?? {}, sport),
    leaders: extractLeaders(comp ?? {}, competitionLeaders, teamId),
  };
}

function extractSoccerEvents(
  comp: RawEspnCompetition,
  away: TeamInfo,
  home: TeamInfo,
): MatchEvent[] {
  const details = comp.details ?? [];
  const events: MatchEvent[] = [];

  for (const d of details) {
    if (!d.scoringPlay && !d.redCard) continue;
    const type: MatchEvent['type'] = d.ownGoal
      ? 'own-goal'
      : d.penaltyKick
        ? 'penalty'
        : d.redCard
          ? 'red-card'
          : 'goal';
    const player = (
      d.athletesInvolved?.[0]?.shortName ||
      d.athletesInvolved?.[0]?.displayName ||
      d.type?.text ||
      'Event'
    ).trim();
    const teamId = String(d.team?.id ?? '');
    const teamAbbr =
      teamId === away.id ? away.abbr : teamId === home.id ? home.abbr : '';

    events.push({
      minute: d.clock?.displayValue?.trim() || "—'",
      type,
      player,
      teamId,
      teamAbbr,
    });
  }

  return events;
}

function extractVenue(comp: RawEspnCompetition, evWeather?: RawEspnWeather): GameVenue | null {
  const v = comp.venue;
  if (!v?.fullName) return null;
  const parts = [v.address?.city, v.address?.state, v.address?.country].filter(Boolean);
  const w = comp.weather ?? evWeather;
  return {
    name: v.fullName,
    location: parts.join(', '),
    attendance: typeof comp.attendance === 'number' && comp.attendance > 0 ? comp.attendance : undefined,
    indoor: typeof v.indoor === 'boolean' ? v.indoor : undefined,
    grass: typeof v.grass === 'boolean' ? v.grass : undefined,
    weatherTempF: typeof w?.temperature === 'number' && Number.isFinite(w.temperature) ? Math.round(w.temperature) : undefined,
    weatherDesc: w?.displayValue?.trim() || undefined,
  };
}

function extractSituation(comp: RawEspnCompetition): GameSituation | null {
  const s = comp.situation;
  if (!s) return null;
  const downDistance = s.shortDownDistanceText || s.downDistanceText;
  const lastPlay = s.lastPlay?.text?.trim();
  const hasBaseball =
    typeof s.outs === 'number' ||
    typeof s.balls === 'number' ||
    typeof s.strikes === 'number' ||
    Boolean(s.onFirst || s.onSecond || s.onThird);
  const hasPowerPlay = Boolean(s.powerPlay);
  if (!s.possession && !downDistance && !s.isRedZone && !lastPlay && !hasBaseball && !hasPowerPlay) {
    return null;
  }
  return {
    possessionTeamId: s.possession,
    downDistance,
    isRedZone: Boolean(s.isRedZone),
    lastPlay,
    balls: typeof s.balls === 'number' ? s.balls : undefined,
    strikes: typeof s.strikes === 'number' ? s.strikes : undefined,
    outs: typeof s.outs === 'number' ? s.outs : undefined,
    onFirst: Boolean(s.onFirst),
    onSecond: Boolean(s.onSecond),
    onThird: Boolean(s.onThird),
    batter: s.batter?.athlete?.shortName || s.batter?.athlete?.displayName || undefined,
    pitcher: s.pitcher?.athlete?.shortName || s.pitcher?.athlete?.displayName || undefined,
    powerPlay: hasPowerPlay,
    powerPlayTeamId: s.powerPlayTeam,
  };
}

export function formatDateParam(offsetDays: number, baseMs: number = Date.now()): string {
  const date = new Date(baseMs + offsetDays * 86_400_000);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function formatInputDateToParam(yyyyMmDd: string): string | null {
  const match = yyyyMmDd.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return `${match[1]}${match[2]}${match[3]}`;
}

export function formatParamToInputDate(yyyymmdd: string): string {
  const match = yyyymmdd.trim().match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!match) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function formatSelectedDateLabel(yyyymmdd: string | null, baseMs: number = Date.now()): string {
  if (!yyyymmdd) return 'ACTIVE SLATE';
  if (yyyymmdd === formatDateParam(-1, baseMs)) return 'YESTERDAY';
  if (yyyymmdd === formatDateParam(1, baseMs)) return 'TOMORROW';
  if (yyyymmdd === formatDateParam(0, baseMs)) return 'TODAY';
  const match = yyyymmdd.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!match) return yyyymmdd;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

function extractDraftKingsStartLine(
  comp: RawEspnCompetition,
  awayAbbr: string,
  homeAbbr: string,
  state: GameState,
): DraftKingsLine | null {
  const oddsList = comp.odds ?? [];
  if (oddsList.length === 0) return null;

  const dk =
    oddsList.find((o) => o.provider?.name?.toLowerCase().includes('draftkings')) ??
    oddsList[0];
  if (!dk) return null;

  const isDk = Boolean(dk.provider?.name?.toLowerCase().includes('draftkings'));
  if (!isDk && oddsList.length > 0 && !dk.pointSpread && !dk.details) {
    return null;
  }

  // Prefer the pre-game closing line (line at game start) when available, else opening line
  const homeSpread = dk.pointSpread?.home?.close?.line ?? dk.pointSpread?.home?.open?.line;
  const awaySpread = dk.pointSpread?.away?.close?.line ?? dk.pointSpread?.away?.open?.line;
  const overRaw = dk.total?.over?.close?.line ?? dk.total?.over?.open?.line;
  const awayML = dk.moneyline?.away?.close?.odds ?? dk.moneyline?.away?.open?.odds;
  const homeML = dk.moneyline?.home?.close?.odds ?? dk.moneyline?.home?.open?.odds;

  const cleanTotal = (raw?: string): string | undefined => {
    if (!raw) return undefined;
    return raw.replace(/^[ou]/i, '').trim() || undefined;
  };

  let spreadStr: string | undefined;
  if (homeSpread && awaySpread) {
    if (homeSpread.startsWith('-')) spreadStr = `${homeAbbr} ${homeSpread}`;
    else if (awaySpread.startsWith('-')) spreadStr = `${awayAbbr} ${awaySpread}`;
    else if (homeSpread.toUpperCase() === 'PK' || homeSpread === '0') spreadStr = 'EVEN';
    else spreadStr = `${homeAbbr} ${homeSpread}`;
  } else if (state === 'pre' && dk.details?.trim()) {
    spreadStr = dk.details.trim();
  }

  const overUnder =
    cleanTotal(overRaw) ?? (typeof dk.overUnder === 'number' ? String(dk.overUnder) : undefined);

  const source: DraftKingsLine['source'] =
    dk.pointSpread?.home?.close?.line || dk.total?.over?.close?.line ? 'start' : 'open';

  const parts: string[] = [];
  if (spreadStr) parts.push(spreadStr);
  if (overUnder) parts.push(`O/U ${overUnder}`);

  if (parts.length === 0 && dk.details?.trim() && state === 'pre') {
    parts.push(dk.details.trim());
  }

  if (parts.length === 0 && !awayML && !homeML) return null;

  return {
    details: parts.join(' · ') || dk.details?.trim() || `${awayAbbr} ${awayML ?? ''}`.trim(),
    spread: spreadStr,
    overUnder,
    awayML,
    homeML,
    lockedAt: Date.now(),
    source,
  };
}

function buildLeaderboardEntries(
  sorted: RawEspnCompetitor[],
  sport: LeagueConfig['sport'],
  state: GameState,
): LeaderboardEntry[] {
  return sorted.slice(0, 20).map((c, idx) => {
    const name = c.athlete?.displayName || c.athlete?.fullName || c.team?.displayName || 'TBD';
    const shortName = c.athlete?.shortName || name;
    const pos = sport === 'racing' ? `P${idx + 1}` : String(c.order ?? idx + 1);
    const score =
      sport === 'golf'
        ? String(c.score ?? 'E')
        : state === 'post' && idx === 0
          ? 'WIN'
          : `P${idx + 1}`;

    let thru: string | undefined;
    if (sport === 'golf' && state === 'in') {
      const rounds = c.linescores ?? [];
      const latestRound = rounds[rounds.length - 1];
      const holes = latestRound?.linescores?.length ?? 0;
      if (holes >= 18) thru = 'F';
      else if (holes > 0) thru = `THRU ${holes}`;
    } else if (sport === 'golf' && state === 'post') {
      thru = 'F';
    }

    const roundScores =
      sport === 'golf'
        ? (c.linescores ?? [])
            .map((ls) =>
              typeof ls.value === 'number' && Number.isFinite(ls.value) && ls.value > 0
                ? String(Math.round(ls.value))
                : ls.displayValue?.trim() || '',
            )
            .filter(Boolean)
        : undefined;

    return {
      pos,
      athleteId: c.athlete?.id ? String(c.athlete.id) : c.id ? String(c.id) : undefined,
      name,
      shortName,
      abbr: deriveAthleteAbbr(name),
      flag: c.athlete?.flag?.href,
      score,
      thru,
      rounds: roundScores && roundScores.length > 0 ? roundScores : undefined,
    };
  });
}

function formatTennisSetNote(away: TeamInfo, home: TeamInfo): string {
  const maxSets = Math.max(away.linescores.length, home.linescores.length);
  if (maxSets === 0) return '';
  const parts: string[] = [];
  for (let i = 0; i < maxSets; i += 1) {
    const a = away.linescores[i] ?? '';
    const h = home.linescores[i] ?? '';
    if (a || h) parts.push(`${a}-${h}`);
  }
  return parts.join(' · ');
}

export async function fetchLeagueScoreboard(
  league: LeagueConfig,
  dateParam?: string,
  timeoutMs = 10_000,
): Promise<NormalizedGame[]> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const url = dateParam
    ? `${league.endpoint}${league.endpoint.includes('?') ? '&' : '?'}dates=${encodeURIComponent(dateParam)}`
    : league.endpoint;

  try {
    const response = await fetch(url, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as RawEspnResponse;
    const rawEvents = data.events ?? [];

    const dkCache = loadDkLinesCache();
    let dkCacheDirty = false;
    const normalized: NormalizedGame[] = [];

    const pushNormalizedComp = (
      ev: RawEspnEvent,
      comp: RawEspnCompetition,
      opts?: { compKey?: string; customNote?: string; leaderboard?: LeaderboardEntry[] },
    ) => {
      const status = comp.status ?? ev.status;
      const state = toGameState(status?.type?.state);
      const startTimeIso = comp.date || ev.date || '';
      const startTimeMs = Date.parse(startTimeIso);
      const shortDetail = status?.type?.shortDetail || '';
      const detail = status?.type?.detail || status?.type?.description || '';
      const period = status?.period ?? 0;
      const clock = status?.displayClock ?? '';

      const rawCompetitors = comp.competitors ?? [];
      let awayRaw: RawEspnCompetitor | undefined;
      let homeRaw: RawEspnCompetitor | undefined;
      if (league.sport === 'golf' || league.sport === 'racing') {
        const sorted = [...rawCompetitors].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
        awayRaw = sorted[0];
        homeRaw = sorted[1];
      } else {
        homeRaw = rawCompetitors.find((c) => c.homeAway === 'home') ?? rawCompetitors[0];
        awayRaw = rawCompetitors.find((c) => c.homeAway === 'away') ?? rawCompetitors[1];
      }

      const away = normalizeTeam(awayRaw, state, league.sport, comp.leaders);
      const home = normalizeTeam(homeRaw, state, league.sport, comp.leaders);

      if (league.sport === 'golf' || league.sport === 'racing') {
        const lb = opts?.leaderboard;
        if (lb?.[0]) {
          away.record = league.sport === 'golf' ? (lb[0].thru ? `1ST · ${lb[0].thru}` : 'LEADER') : 'P1';
          if (state !== 'pre') away.score = lb[0].score;
        }
        if (lb?.[1]) {
          home.record = league.sport === 'golf' ? (lb[1].thru ? `2ND · ${lb[1].thru}` : '2ND') : 'P2';
          if (state !== 'pre') home.score = lb[1].score;
        }
      }

      const baseId = opts?.compKey ?? ev.id ?? `${away.abbr}-${home.abbr}-${startTimeIso}`;
      const id = `${league.id}:${baseId}`;
      const broadcasts = extractBroadcasts(comp);
      const baseNote = opts?.customNote ?? (comp.notes?.[0]?.headline?.trim() || comp.notes?.[0]?.text?.trim() || '');
      const headline = comp.headlines?.[0]?.shortLinkText?.trim() || '';
      const odds = comp.odds?.[0]?.details?.trim() || '';

      const extractedDk = extractDraftKingsStartLine(comp, away.abbr, home.abbr, state);
      let dkLine: DraftKingsLine | null = null;
      if (state === 'pre') {
        if (extractedDk) {
          dkLine = extractedDk;
          const existing = dkCache[id];
          if (!existing || existing.details !== extractedDk.details) {
            dkCache[id] = extractedDk;
            dkCacheDirty = true;
          }
        } else if (dkCache[id]) {
          dkLine = dkCache[id];
        }
      } else {
        if (dkCache[id]) {
          dkLine = dkCache[id];
        } else if (extractedDk) {
          dkLine = extractedDk;
          dkCache[id] = extractedDk;
          dkCacheDirty = true;
        }
      }

      const rawProb = comp.situation?.lastPlay?.probability;
      const winProb: WinProbability | null =
        rawProb &&
        typeof rawProb.homeWinPercentage === 'number' &&
        typeof rawProb.awayWinPercentage === 'number'
          ? {
              awayPct: Math.round(rawProb.awayWinPercentage * 100),
              homePct: Math.round(rawProb.homeWinPercentage * 100),
            }
          : null;

      normalized.push({
        id,
        espnEventId: comp.id && league.sport !== 'tennis' ? String(ev.id ?? comp.id) : ev.id ? String(ev.id) : undefined,
        leagueId: league.id,
        leagueCode: league.fidsCode,
        sport: league.sport,
        startTimeIso,
        startTimeMs: Number.isFinite(startTimeMs) ? startTimeMs : Date.now(),
        state,
        statusText: formatStatusText(state, startTimeMs, shortDetail, detail, period, clock),
        statusDetail: detail || shortDetail || state.toUpperCase(),
        clock,
        period,
        neutralSite: Boolean(comp.neutralSite),
        away,
        home,
        broadcasts,
        note: baseNote,
        headline,
        odds,
        dkLine,
        winProb,
        situation: extractSituation(comp),
        venue: extractVenue(comp, ev.weather),
        soccerEvents: league.sport === 'soccer' ? extractSoccerEvents(comp, away, home) : [],
        leaderboard: opts?.leaderboard,
      });
    };

    for (const ev of rawEvents) {
      if (league.sport === 'tennis') {
        const groupings = ev.groupings ?? [];
        const candidates: Array<{ comp: RawEspnCompetition; label: string; isDoubles: boolean }> = [];
        for (const g of groupings) {
          const gLabel = g.grouping?.displayName ?? '';
          const isDoubles = /double/i.test(gLabel);
          for (const c of g.competitions ?? []) {
            candidates.push({ comp: c, label: gLabel, isDoubles });
          }
        }
        if (candidates.length === 0) {
          for (const c of ev.competitions ?? []) {
            candidates.push({ comp: c, label: '', isDoubles: false });
          }
        }
        candidates.sort((a, b) => {
          const sA = a.comp.status?.type?.state === 'in' ? 0 : a.comp.status?.type?.state === 'pre' ? 1 : 2;
          const sB = b.comp.status?.type?.state === 'in' ? 0 : b.comp.status?.type?.state === 'pre' ? 1 : 2;
          if (sA !== sB) return sA - sB;
          return Number(a.isDoubles) - Number(b.isDoubles);
        });
        for (const item of candidates.slice(0, 24)) {
          const competitors = item.comp.competitors ?? [];
          const homeRaw = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
          const awayRaw = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];
          const state = toGameState(item.comp.status?.type?.state);
          const awayTmp = normalizeTeam(awayRaw, state, 'tennis', undefined);
          const homeTmp = normalizeTeam(homeRaw, state, 'tennis', undefined);
          const setSummary = formatTennisSetNote(awayTmp, homeTmp);
          const noteParts = [ev.name, item.label, setSummary].filter(Boolean);
          pushNormalizedComp(ev, item.comp, {
            compKey: `${ev.id ?? 't'}-${item.comp.id ?? normalized.length}`,
            customNote: noteParts.join(' · '),
          });
        }
        continue;
      }

      if (league.sport === 'combat') {
        const bouts = [...(ev.competitions ?? [])].reverse();
        for (const comp of bouts.slice(0, 14)) {
          const wt = comp.type?.abbreviation || comp.type?.text || '';
          const note = [ev.name, wt].filter(Boolean).join(' · ');
          pushNormalizedComp(ev, comp, {
            compKey: `${ev.id ?? 'c'}-${comp.id ?? normalized.length}`,
            customNote: note,
          });
        }
        continue;
      }

      const comp = ev.competitions?.[0];
      if (!comp) continue;

      if (league.sport === 'golf' || league.sport === 'racing') {
        const sorted = [...(comp.competitors ?? [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
        const state = toGameState((comp.status ?? ev.status)?.type?.state);
        const lb = buildLeaderboardEntries(sorted, league.sport, state);
        const top5 = lb
          .slice(0, 5)
          .map((entry) => `${entry.pos} ${entry.abbr}${league.sport === 'golf' ? ` ${entry.score}` : ''}`)
          .join(' · ');
        const note = [ev.name || (league.sport === 'golf' ? 'PGA' : 'RACE'), top5].filter(Boolean).join(' · ');
        pushNormalizedComp(ev, comp, { customNote: note, leaderboard: lb });
        continue;
      }

      pushNormalizedComp(ev, comp);
    }

    if (dkCacheDirty) {
      saveDkLinesCache(dkCache);
    }

    return sortBoardGames(normalized);
  } finally {
    window.clearTimeout(timer);
  }
}

export function isCrunchTime(game: NormalizedGame): boolean {
  if (game.state !== 'in') return false;
  const awayNum = Number.parseInt(game.away.score, 10);
  const homeNum = Number.parseInt(game.home.score, 10);
  const hasScores = Number.isFinite(awayNum) && Number.isFinite(homeNum);
  const margin = hasScores ? Math.abs(awayNum - homeNum) : 99;

  if (game.sport === 'football') {
    return game.period >= 4 && margin <= 8;
  }
  if (game.sport === 'basketball') {
    const latePeriod = game.leagueId === 'cbb' ? 2 : 4;
    return game.period >= latePeriod && margin <= 6;
  }
  if (game.sport === 'hockey') {
    return game.period >= 3 && margin <= 1;
  }
  if (game.sport === 'baseball') {
    return game.period >= 8 && margin <= 2;
  }
  if (game.sport === 'soccer') {
    const minMatch = game.clock.match(/(\d+)/);
    const minute = minMatch ? Number.parseInt(minMatch[1], 10) : 0;
    return minute >= 80 && margin <= 1;
  }
  return false;
}

export function deriveScoringEventLabel(
  game: NormalizedGame,
  awayDiff: number,
  homeDiff: number,
): string | undefined {
  const maxDiff = Math.max(awayDiff, homeDiff);
  if (maxDiff <= 0) return undefined;

  if (game.sport === 'football') {
    if (maxDiff === 6 || maxDiff === 7 || maxDiff === 8) return 'TD';
    if (maxDiff === 3) return 'FG';
    if (maxDiff === 2) return 'SAFETY';
    if (maxDiff === 1) return 'XP';
    return `+${maxDiff}`;
  }
  if (game.sport === 'basketball') {
    if (maxDiff === 3) return '3PT';
    if (maxDiff === 2) return '2PT';
    if (maxDiff === 1) return 'FT';
    return `+${maxDiff}`;
  }
  if (game.sport === 'hockey' || game.sport === 'soccer') {
    return 'GOAL';
  }
  if (game.sport === 'baseball') {
    return maxDiff >= 2 ? `+${maxDiff} RUNS` : 'RUN';
  }
  return `+${maxDiff}`;
}

export interface LineStatus {
  atsLabel?: string;
  ouLabel?: string;
}

export function computeLineStatus(game: NormalizedGame): LineStatus | null {
  if (!game.dkLine || game.state === 'pre') return null;
  const awayScore = Number.parseInt(game.away.score, 10);
  const homeScore = Number.parseInt(game.home.score, 10);
  if (!Number.isFinite(awayScore) || !Number.isFinite(homeScore)) return null;

  let atsLabel: string | undefined;
  if (game.dkLine.spread) {
    const match = game.dkLine.spread.match(/^([A-Z0-9]+)\s*([+-]?\d+(?:\.\d+)?)$/i);
    if (match) {
      const teamAbbr = match[1].toUpperCase();
      const lineVal = Number.parseFloat(match[2]);
      if (Number.isFinite(lineVal)) {
        const diff = teamAbbr === game.home.abbr ? homeScore - awayScore : awayScore - homeScore;
        const marginVsSpread = diff + lineVal;
        if (marginVsSpread > 0) {
          atsLabel = `${teamAbbr} COV`;
        } else if (marginVsSpread < 0) {
          const opp = teamAbbr === game.home.abbr ? game.away.abbr : game.home.abbr;
          atsLabel = `${opp} COV`;
        } else {
          atsLabel = 'PUSH';
        }
      }
    }
  }

  let ouLabel: string | undefined;
  if (game.dkLine.overUnder) {
    const totalLine = Number.parseFloat(game.dkLine.overUnder);
    const currentTotal = awayScore + homeScore;
    if (Number.isFinite(totalLine) && totalLine > 0) {
      if (game.state === 'post') {
        ouLabel = currentTotal > totalLine ? 'OVER' : currentTotal < totalLine ? 'UNDER' : 'PUSH';
      } else if (currentTotal > totalLine) {
        ouLabel = 'OVER';
      } else {
        // Rough pace indicator when live
        ouLabel = `${currentTotal}/${totalLine}`;
      }
    }
  }

  if (!atsLabel && !ouLabel) return null;
  return { atsLabel, ouLabel };
}

export interface PickOption {
  id: string;
  kind: PickKind;
  selectionLabel: string;
  lineValue?: number;
  odds?: string;
}

export type PickEvalStatus = 'pending' | 'covering' | 'behind' | 'push' | 'won' | 'lost';

export function buildPickOptionsForGame(game: NormalizedGame): PickOption[] {
  if (!game.dkLine) return [];
  const options: PickOption[] = [];

  if (game.dkLine.spread) {
    const trimmed = game.dkLine.spread.trim();
    if (/^even$/i.test(trimmed) || /^pk$/i.test(trimmed)) {
      options.push({
        id: `${game.id}:away-spread`,
        kind: 'away-spread',
        selectionLabel: `${game.away.abbr} PK`,
        lineValue: 0,
      });
      options.push({
        id: `${game.id}:home-spread`,
        kind: 'home-spread',
        selectionLabel: `${game.home.abbr} PK`,
        lineValue: 0,
      });
    } else {
      const match = trimmed.match(/^([A-Z0-9]+)\s*([+-]?\d+(?:\.\d+)?)$/i);
      if (match) {
        const teamAbbr = match[1].toUpperCase();
        const lineVal = Number.parseFloat(match[2]);
        if (Number.isFinite(lineVal)) {
          const isHomeFav = teamAbbr === game.home.abbr;
          const awayLine = isHomeFav ? -lineVal : lineVal;
          const homeLine = isHomeFav ? lineVal : -lineVal;
          const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
          options.push({
            id: `${game.id}:away-spread`,
            kind: 'away-spread',
            selectionLabel: `${game.away.abbr} ${fmt(awayLine)}`,
            lineValue: awayLine,
          });
          options.push({
            id: `${game.id}:home-spread`,
            kind: 'home-spread',
            selectionLabel: `${game.home.abbr} ${fmt(homeLine)}`,
            lineValue: homeLine,
          });
        }
      }
    }
  }

  if (game.dkLine.overUnder) {
    const totalLine = Number.parseFloat(game.dkLine.overUnder);
    if (Number.isFinite(totalLine) && totalLine > 0) {
      options.push({
        id: `${game.id}:over`,
        kind: 'over',
        selectionLabel: `OVER ${totalLine}`,
        lineValue: totalLine,
      });
      options.push({
        id: `${game.id}:under`,
        kind: 'under',
        selectionLabel: `UNDER ${totalLine}`,
        lineValue: totalLine,
      });
    }
  }

  if (game.dkLine.awayML) {
    options.push({
      id: `${game.id}:away-ml`,
      kind: 'away-ml',
      selectionLabel: `${game.away.abbr} ML ${game.dkLine.awayML}`,
      odds: game.dkLine.awayML,
    });
  }
  if (game.dkLine.homeML) {
    options.push({
      id: `${game.id}:home-ml`,
      kind: 'home-ml',
      selectionLabel: `${game.home.abbr} ML ${game.dkLine.homeML}`,
      odds: game.dkLine.homeML,
    });
  }

  return options;
}

export function evaluateUserPick(
  pick: UserPick,
  game?: NormalizedGame,
): { status: PickEvalStatus; label: string } {
  if (!game || game.state === 'pre') {
    return { status: 'pending', label: 'PENDING' };
  }
  const awayScore = Number.parseInt(game.away.score, 10);
  const homeScore = Number.parseInt(game.home.score, 10);
  if (!Number.isFinite(awayScore) || !Number.isFinite(homeScore)) {
    return { status: 'pending', label: 'PENDING' };
  }

  let margin: number | null = null;
  if (pick.kind === 'away-spread' && typeof pick.lineValue === 'number') {
    margin = awayScore - homeScore + pick.lineValue;
  } else if (pick.kind === 'home-spread' && typeof pick.lineValue === 'number') {
    margin = homeScore - awayScore + pick.lineValue;
  } else if (pick.kind === 'over' && typeof pick.lineValue === 'number') {
    margin = awayScore + homeScore - pick.lineValue;
  } else if (pick.kind === 'under' && typeof pick.lineValue === 'number') {
    margin = pick.lineValue - (awayScore + homeScore);
  } else if (pick.kind === 'away-ml') {
    margin = awayScore - homeScore;
  } else if (pick.kind === 'home-ml') {
    margin = homeScore - awayScore;
  }

  if (margin === null) return { status: 'pending', label: 'PENDING' };
  const isFinal = game.state === 'post';
  if (margin > 0) {
    return isFinal
      ? { status: 'won', label: 'CASHED' }
      : { status: 'covering', label: 'COVERING' };
  }
  if (margin < 0) {
    return isFinal
      ? { status: 'lost', label: 'LOSS' }
      : { status: 'behind', label: 'BEHIND' };
  }
  return { status: 'push', label: 'PUSH' };
}

export function formatBroadcastNote(game: NormalizedGame): string {
  const topBroadcasts = game.broadcasts.slice(0, 2).join(' / ');

  if (game.state === 'in' && game.situation?.isRedZone) {
    return game.situation.downDistance
      ? `RZ · ${game.situation.downDistance}`
      : 'RED ZONE';
  }

  if (game.state === 'in' && game.situation?.downDistance) {
    return topBroadcasts
      ? `${game.situation.downDistance} · ${topBroadcasts}`
      : game.situation.downDistance;
  }

  if (game.state === 'in' && game.situation?.powerPlay) {
    return topBroadcasts ? `POWER PLAY · ${topBroadcasts}` : 'POWER PLAY';
  }

  if (game.state === 'in' && game.sport === 'baseball' && game.situation && typeof game.situation.outs === 'number') {
    const count =
      typeof game.situation.balls === 'number' && typeof game.situation.strikes === 'number'
        ? `${game.situation.balls}-${game.situation.strikes}`
        : '';
    const summary = [count, `${game.situation.outs} OUT`].filter(Boolean).join(' · ');
    return topBroadcasts ? `${summary} · ${topBroadcasts}` : summary;
  }

  if (game.note) {
    return topBroadcasts ? `${game.note} · ${topBroadcasts}` : game.note;
  }

  if (topBroadcasts) {
    return topBroadcasts;
  }

  if (game.venue?.location) {
    return game.venue.location;
  }

  return '—';
}

/**
 * Returns live situational note / bowl or event note / venue location
 * without duplicating TV/stream broadcast names (shown in the dedicated TV pill).
 */
export function formatCardNoteOnly(game: NormalizedGame): string {
  if (game.state === 'in' && game.situation?.isRedZone) {
    return game.situation.downDistance
      ? `RZ · ${game.situation.downDistance}`
      : 'RED ZONE';
  }
  if (game.state === 'in' && game.situation?.downDistance) {
    return game.situation.downDistance;
  }
  if (game.state === 'in' && game.situation?.powerPlay) {
    return 'POWER PLAY';
  }
  if (
    game.state === 'in' &&
    game.sport === 'baseball' &&
    game.situation &&
    typeof game.situation.outs === 'number'
  ) {
    const count =
      typeof game.situation.balls === 'number' && typeof game.situation.strikes === 'number'
        ? `${game.situation.balls}-${game.situation.strikes}`
        : '';
    return [count, `${game.situation.outs} OUT`].filter(Boolean).join(' · ');
  }
  if (game.note) {
    return game.note;
  }
  if (game.broadcasts.length === 0 && game.venue?.location) {
    return game.venue.location;
  }
  return '';
}

const MAJOR_CHANNELS_ORDER = [
  'ESPN',
  'ESPN2',
  'ESPN+',
  'ABC',
  'CBS',
  'NBC',
  'FOX',
  'FS1',
  'TNT',
  'TBS',
  'Peacock',
  'Prime Video',
  'Apple TV+',
  'NFL Network',
  'NBA TV',
  'NHL Network',
  'MLB Network',
  'SECN',
  'SECN+',
  'BTN',
  'ACCN',
  'USA',
  'truTV',
  'CBSSN',
  'NBA League Pass',
];

export function extractAvailableChannels(
  games: NormalizedGame[],
): Array<{ name: string; count: number }> {
  const counts = new Map<string, { name: string; count: number }>();
  for (const game of games) {
    const seenInGame = new Set<string>();
    for (const ch of game.broadcasts) {
      const clean = ch.trim();
      if (!clean) continue;
      const key = clean.toUpperCase();
      if (seenInGame.has(key)) continue;
      seenInGame.add(key);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { name: clean, count: 1 });
      }
    }
  }

  const rankChannel = (name: string): number => {
    const idx = MAJOR_CHANNELS_ORDER.findIndex(
      (c) => c.toUpperCase() === name.toUpperCase(),
    );
    return idx === -1 ? 999 : idx;
  };

  return Array.from(counts.values()).sort((a, b) => {
    const ra = rankChannel(a.name);
    const rb = rankChannel(b.name);
    if (ra !== rb) return ra - rb;
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });
}

export function computeGameHeat(
  game: NormalizedGame,
  delta?: ScoreDelta,
): GameHeatInfo | null {
  if (game.state === 'pre') return null;

  const awayNum = Number.parseInt(game.away.score, 10);
  const homeNum = Number.parseInt(game.home.score, 10);
  if (!Number.isFinite(awayNum) || !Number.isFinite(homeNum)) return null;

  const margin = Math.abs(awayNum - homeNum);
  const reasons: string[] = [];
  let score = 0;
  let isUpsetWatch = false;

  if (game.state === 'post') {
    const isOt = /\b(ot|so|2ot|3ot|f\/\d+)\b/i.test(game.statusText);
    if (game.sport === 'football') {
      if (margin <= 3) {
        score += 78;
        reasons.push('3PT FINISH');
      } else if (margin <= 7) {
        score += 68;
        reasons.push('1-SCORE FINAL');
      }
      if (isOt) {
        score += 20;
        reasons.push('OT THRILLER');
      }
    } else if (game.sport === 'basketball') {
      if (margin <= 3) {
        score += 80;
        reasons.push('BUZZER MARGIN');
      } else if (margin <= 6) {
        score += 68;
        reasons.push('DOWN TO WIRE');
      }
      if (isOt) {
        score += 20;
        reasons.push('OT THRILLER');
      }
    } else if (game.sport === 'hockey' || game.sport === 'soccer') {
      if (margin <= 1) {
        score += 72;
        reasons.push(margin === 0 ? 'DRAW' : '1-GOAL FINAL');
      }
      if (isOt) {
        score += 18;
        reasons.push('OT/SO');
      }
    } else if (game.sport === 'baseball') {
      if (margin <= 1) {
        score += 74;
        reasons.push('1-RUN FINAL');
      } else if (margin <= 2) {
        score += 64;
        reasons.push('CLOSE FINAL');
      }
      if (isOt) {
        score += 18;
        reasons.push('EXTRAS');
      }
    }

    if (game.away.rank && game.home.rank) {
      score += 12;
      reasons.push('TOP 25');
    } else if (
      (game.away.rank && game.home.winner) ||
      (game.home.rank && game.away.winner)
    ) {
      score += 18;
      reasons.push('UPSET');
    }

    const clamped = Math.max(0, Math.min(100, score));
    if (clamped >= 82) {
      return { score: clamped, tier: 'classic', label: `CLASSIC · ${clamped}`, reasons };
    }
    return null;
  }

  // Live games
  if (game.sport === 'football') {
    if (game.period >= 4 && margin <= 3) {
      score += 65;
      reasons.push('3PT Q4');
    } else if (game.period >= 4 && margin <= 8) {
      score += 52;
      reasons.push('1-SCORE Q4');
    } else if (game.period === 3 && margin <= 7) {
      score += 32;
      reasons.push('CLOSE Q3');
    }
    if (game.period > 4) {
      score += 20;
      reasons.push('OVERTIME');
    }
  } else if (game.sport === 'basketball') {
    const regPeriods = game.leagueId === 'cbb' ? 2 : 4;
    if (game.period >= regPeriods && margin <= 3) {
      score += 65;
      reasons.push('ONE POSS');
    } else if (game.period >= regPeriods && margin <= 6) {
      score += 52;
      reasons.push('CRUNCH TIME');
    } else if (game.period === regPeriods - 1 && margin <= 6) {
      score += 30;
      reasons.push('CLOSE');
    }
    if (game.period > regPeriods) {
      score += 22;
      reasons.push('OVERTIME');
    }
  } else if (game.sport === 'hockey') {
    if (game.period >= 3 && margin <= 1) {
      score += 62;
      reasons.push('1-GOAL P3');
    } else if (game.period >= 2 && margin <= 2) {
      score += 34;
      reasons.push('TIGHT');
    }
    if (game.period > 3) {
      score += 22;
      reasons.push('OT/SO');
    }
  } else if (game.sport === 'baseball') {
    if (game.period >= 8 && margin <= 1) {
      score += 62;
      reasons.push('1-RUN LATE');
    } else if (game.period >= 8 && margin <= 2) {
      score += 48;
      reasons.push('SAVE SIT');
    }
    if (game.period > 9) {
      score += 22;
      reasons.push('EXTRAS');
    }
  } else if (game.sport === 'soccer') {
    const minMatch = game.clock.match(/(\d+)/);
    const minute = minMatch ? Number.parseInt(minMatch[1], 10) : 0;
    if (minute >= 75 && margin <= 1) {
      score += 58;
      reasons.push('LATE DRAMA');
    } else if (minute >= 60 && margin === 0) {
      score += 40;
      reasons.push('DEADLOCK');
    }
  }

  if (game.winProb) {
    const tension = Math.abs(game.winProb.homePct - 50);
    if (tension <= 15) {
      score += 18;
      reasons.push('TOSS-UP');
    } else if (tension <= 25) {
      score += 10;
    }
  }

  if (game.situation?.isRedZone) {
    score += 16;
    reasons.push('RED ZONE');
  }
  if (game.situation?.powerPlay) {
    score += 12;
    reasons.push('POWER PLAY');
  }
  if (game.sport === 'baseball' && (game.situation?.onSecond || game.situation?.onThird)) {
    score += 14;
    reasons.push('RISP');
  }

  if (game.away.rank && game.home.rank) {
    score += 14;
    reasons.push('TOP 25');
  } else if (game.away.rank || game.home.rank) {
    const lateEnough =
      (game.sport === 'basketball' && game.period >= (game.leagueId === 'cbb' ? 2 : 3)) ||
      (game.sport === 'football' && game.period >= 3) ||
      (game.sport !== 'basketball' && game.sport !== 'football' && game.period >= 2);
    const unrankedCloseOrLeading = game.away.rank
      ? homeNum >= awayNum - (game.sport === 'football' ? 7 : 4)
      : awayNum >= homeNum - (game.sport === 'football' ? 7 : 4);
    if (lateEnough && unrankedCloseOrLeading) {
      score += 18;
      isUpsetWatch = true;
      reasons.push('UPSET WATCH');
    }
  }

  if (delta?.awayChanged || delta?.homeChanged) {
    score += 8;
  }

  const clamped = Math.max(0, Math.min(100, score));
  if (isUpsetWatch && clamped >= 62) {
    return { score: clamped, tier: 'upset', label: 'UPSET WATCH', reasons };
  }
  if (clamped >= 82) {
    return { score: clamped, tier: 'classic', label: `CLASSIC · ${clamped}`, reasons };
  }
  if (clamped >= 62) {
    return { score: clamped, tier: 'hot', label: `HEAT ${clamped}`, reasons };
  }
  return null;
}

export function isActiveSlateGame(game: NormalizedGame, nowMs: number): boolean {
  if (game.state === 'in') return true;
  const thirtySixHoursAgo = nowMs - 36 * 3_600_000;
  const fortyEightHoursAhead = nowMs + 48 * 3_600_000;
  return game.startTimeMs >= thirtySixHoursAgo && game.startTimeMs <= fortyEightHoursAhead;
}

/**
 * Finals whose start time was more than 9 hours ago (~6h after game end) fold away.
 */
export function isOldFinal(game: NormalizedGame, nowMs: number): boolean {
  if (game.state !== 'post') return false;
  return nowMs - game.startTimeMs > 9 * 3_600_000;
}

export function formatCountdownMs(diffMs: number): string {
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'SOON';
  const totalMinutes = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}D ${hours}H`;
  if (hours > 0) return `${hours}H ${minutes}M`;
  return `${Math.max(1, minutes)}M`;
}

const STATE_ORDER: Record<GameState, number> = {
  in: 0,
  pre: 1,
  post: 2,
};

export function sortBoardGames(games: NormalizedGame[]): NormalizedGame[] {
  return [...games].sort((a, b) => {
    const stateDiff = STATE_ORDER[a.state] - STATE_ORDER[b.state];
    if (stateDiff !== 0) return stateDiff;

    const prioA = LEAGUE_BY_ID[a.leagueId].priority;
    const prioB = LEAGUE_BY_ID[b.leagueId].priority;

    if (a.state === 'in') {
      const crunchA = isCrunchTime(a) ? 0 : 1;
      const crunchB = isCrunchTime(b) ? 0 : 1;
      if (crunchA !== crunchB) return crunchA - crunchB;
      if (prioA !== prioB) return prioA - prioB;
      return a.startTimeMs - b.startTimeMs;
    }

    if (a.state === 'pre') {
      if (a.startTimeMs !== b.startTimeMs) return a.startTimeMs - b.startTimeMs;
      return prioA - prioB;
    }

    // post: most recent first
    if (a.startTimeMs !== b.startTimeMs) return b.startTimeMs - a.startTimeMs;
    return prioA - prioB;
  });
}

function detectMilestoneLabel(
  sport: NormalizedGame['sport'],
  category: string,
  value: string,
): string | null {
  const cat = category.toUpperCase();
  const val = value.trim();
  const firstNum = Number.parseFloat(val.replace(/,/g, ''));

  if (sport === 'basketball') {
    if (cat === 'PTS' && Number.isFinite(firstNum) && firstNum >= 35) return `${Math.round(firstNum)} PTS`;
    if (cat === 'REB' && Number.isFinite(firstNum) && firstNum >= 15) return `${Math.round(firstNum)} REB`;
    if (cat === 'AST' && Number.isFinite(firstNum) && firstNum >= 13) return `${Math.round(firstNum)} AST`;
    return null;
  }

  if (sport === 'football') {
    const tdMatch = val.match(/(\d+)\s*TD\b/i);
    if (tdMatch && Number.parseInt(tdMatch[1], 10) >= 3) {
      return `${tdMatch[1]} TD`;
    }
    const ydsMatch = val.match(/(\d{3,})\s*YDS?\b/i);
    const yds = ydsMatch ? Number.parseInt(ydsMatch[1], 10) : NaN;
    if (Number.isFinite(yds)) {
      if (cat.includes('PASS') && yds >= 350) return `${yds} PASS`;
      if (cat.includes('RUSH') && yds >= 150) return `${yds} RUSH`;
      if (cat.includes('REC') && yds >= 150) return `${yds} REC`;
    }
    return null;
  }

  if (sport === 'baseball') {
    const hrMatch = val.match(/(\d+)\s*HR\b/i);
    if (hrMatch && Number.parseInt(hrMatch[1], 10) >= 2) return `${hrMatch[1]} HR`;
    const rbiMatch = val.match(/(\d+)\s*RBI\b/i);
    if (rbiMatch && Number.parseInt(rbiMatch[1], 10) >= 4) return `${rbiMatch[1]} RBI`;
    const kMatch = val.match(/(\d+)\s*K\b/i);
    if (kMatch && Number.parseInt(kMatch[1], 10) >= 10) return `${kMatch[1]} K`;
    return null;
  }

  if (sport === 'hockey' || sport === 'soccer') {
    const gMatch = val.match(/(\d+)\s*G\b/i);
    if (gMatch) {
      const goals = Number.parseInt(gMatch[1], 10);
      if (goals >= 3) return 'HAT TRICK';
      if (goals >= 2) return `${goals}G`;
    }
    if (cat === 'G' && Number.isFinite(firstNum)) {
      if (firstNum >= 3) return 'HAT TRICK';
      if (firstNum >= 2) return `${Math.round(firstNum)}G`;
    }
  }

  return null;
}

export function computeStarWatchBadges(
  game: NormalizedGame,
  favoritePlayerIds: Set<string>,
  favoritePlayerNames?: Set<string>,
): StarWatchBadge[] {
  if (game.state === 'pre') return [];
  const badges: StarWatchBadge[] = [];
  const seenAthletes = new Set<string>();

  const leaders = [...game.away.leaders, ...game.home.leaders];
  for (const leader of leaders) {
    const nameKey = leader.athlete.trim().toLowerCase();
    const isPinned =
      Boolean(leader.athleteId && favoritePlayerIds.has(leader.athleteId)) ||
      Boolean(favoritePlayerNames && favoritePlayerNames.has(nameKey));

    if (isPinned && !seenAthletes.has(nameKey)) {
      seenAthletes.add(nameKey);
      badges.push({
        id: `pin-${leader.athleteId ?? nameKey}-${leader.category}`,
        label: `★ ${leader.athlete} · ${leader.value} ${leader.category}`,
        kind: 'pinned',
        athleteId: leader.athleteId,
        athleteName: leader.athlete,
      });
    } else if (!seenAthletes.has(nameKey)) {
      const milestone = detectMilestoneLabel(game.sport, leader.category, leader.value);
      if (milestone) {
        seenAthletes.add(nameKey);
        badges.push({
          id: `ms-${leader.athleteId ?? nameKey}-${leader.category}`,
          label: `${leader.athlete} · ${milestone}`,
          kind: 'milestone',
          athleteId: leader.athleteId,
          athleteName: leader.athlete,
        });
      }
    }

    if (badges.length >= 2) break;
  }

  return badges;
}
