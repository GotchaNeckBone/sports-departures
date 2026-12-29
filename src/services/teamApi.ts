import { LEAGUE_BY_ID } from '../config/leagues';
import type {
  GameState,
  LeagueId,
  LeagueTeamDirectoryItem,
  TeamProfileData,
  TeamScheduleGame,
} from '../types/sports';

const TEAM_SCHEDULE_TTL_MS = 5 * 60_000;

const teamsDirCache = new Map<LeagueId, LeagueTeamDirectoryItem[]>();
const teamScheduleCache = new Map<string, { data: TeamProfileData; fetchedAt: number }>();

const NON_TEAM_LEAGUES = new Set<LeagueId>(['ufc', 'f1', 'pga', 'atp', 'wta', 'nascar']);

function normalizeHex(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  return undefined;
}

function extractScoreValue(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(Math.round(raw));
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { displayValue?: unknown; value?: unknown };
    if (obj.displayValue !== undefined && obj.displayValue !== null && String(obj.displayValue).trim() !== '') {
      return String(obj.displayValue).trim();
    }
    if (typeof obj.value === 'number' && Number.isFinite(obj.value)) {
      return String(Math.round(obj.value));
    }
  }
  return '';
}

function getTeamsBaseUrl(leagueId: LeagueId): string {
  return LEAGUE_BY_ID[leagueId].endpoint.replace('/scoreboard', '/teams');
}

interface RawStandingsTeam {
  id?: string;
  abbreviation?: string;
  displayName?: string;
  shortDisplayName?: string;
  name?: string;
  color?: string;
  logos?: Array<{ href?: string }>;
}

interface RawStandingsEntry {
  team?: RawStandingsTeam;
}

export async function fetchLeagueTeams(leagueId: LeagueId): Promise<LeagueTeamDirectoryItem[]> {
  if (NON_TEAM_LEAGUES.has(leagueId)) return [];
  const cached = teamsDirCache.get(leagueId);
  if (cached && cached.length > 0) return cached;

  // ESPN's /apis/site/v2/.../teams omits Access-Control-Allow-Origin,
  // whereas /apis/v2/.../standings returns ACAO: * with every team in the league.
  const standingsUrl = LEAGUE_BY_ID[leagueId].endpoint
    .replace('/apis/site/v2/', '/apis/v2/')
    .replace(/\/scoreboard$/, '/standings');

  const res = await fetch(standingsUrl, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const data = (await res.json()) as {
    standings?: { entries?: RawStandingsEntry[] };
    children?: Array<{
      standings?: { entries?: RawStandingsEntry[] };
    }>;
  };

  const allEntries: RawStandingsEntry[] = [
    ...(data.standings?.entries ?? []),
    ...(data.children ?? []).flatMap((c) => c.standings?.entries ?? []),
  ];

  const mapped: LeagueTeamDirectoryItem[] = [];
  const seen = new Set<string>();

  for (const entry of allEntries) {
    const t = entry.team;
    if (!t?.id || !t.abbreviation) continue;
    const id = String(t.id);
    if (seen.has(id)) continue;
    seen.add(id);
    mapped.push({
      id,
      leagueId,
      abbr: t.abbreviation.toUpperCase(),
      displayName: t.displayName || t.shortDisplayName || t.name || t.abbreviation,
      shortName: t.shortDisplayName || t.name || t.displayName || t.abbreviation,
      logo: t.logos?.[0]?.href,
      color: normalizeHex(t.color),
    });
  }

  mapped.sort((a, b) => a.displayName.localeCompare(b.displayName));
  if (mapped.length > 0) {
    teamsDirCache.set(leagueId, mapped);
  }
  return mapped;
}

export async function resolveTeamIdByAbbr(
  leagueId: LeagueId,
  abbr: string,
): Promise<string | null> {
  if (NON_TEAM_LEAGUES.has(leagueId)) return null;
  const target = abbr.trim().toUpperCase();
  if (!target) return null;
  const teams = await fetchLeagueTeams(leagueId);
  const exact = teams.find((t) => t.abbr === target);
  if (exact) return exact.id;
  const fallback = teams.find(
    (t) =>
      t.displayName.toUpperCase() === target ||
      t.shortName.toUpperCase() === target,
  );
  return fallback?.id ?? null;
}

interface RawScheduleBroadcast {
  names?: string[];
  media?: { shortName?: string };
}

interface RawScheduleCompetitor {
  id?: string;
  homeAway?: string;
  winner?: boolean;
  score?: unknown;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
    shortDisplayName?: string;
    logos?: Array<{ href?: string }>;
  };
}

interface RawScheduleEvent {
  id?: string;
  date?: string;
  competitions?: Array<{
    date?: string;
    status?: {
      type?: {
        state?: string;
        shortDetail?: string;
        detail?: string;
      };
    };
    competitors?: RawScheduleCompetitor[];
    broadcasts?: RawScheduleBroadcast[];
    geoBroadcasts?: RawScheduleBroadcast[];
  }>;
}

function formatScheduleDate(iso: string, includeTime: boolean): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'TBD';
  const date = new Date(ms);
  const day = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  })
    .format(date)
    .toUpperCase();
  if (!includeTime) return day;
  const time = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
    .format(date)
    .toUpperCase();
  return `${day} · ${time}`;
}

export async function fetchTeamSchedule(
  leagueId: LeagueId,
  teamId: string,
): Promise<TeamProfileData> {
  const cacheKey = `${leagueId}:${teamId}`;
  const cached = teamScheduleCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < TEAM_SCHEDULE_TTL_MS) {
    return cached.data;
  }

  const url = `${getTeamsBaseUrl(leagueId)}/${encodeURIComponent(teamId)}/schedule`;
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const data = (await res.json()) as {
    team?: {
      id?: string;
      abbreviation?: string;
      displayName?: string;
      shortDisplayName?: string;
      logo?: string;
      color?: string;
      recordSummary?: string;
      standingSummary?: string;
      logos?: Array<{ href?: string }>;
    };
    events?: RawScheduleEvent[];
  };

  const teamInfo = data.team;
  const resolvedTeamId = String(teamInfo?.id ?? teamId);
  const completed: Array<{ ms: number; game: TeamScheduleGame }> = [];
  const upcoming: Array<{ ms: number; game: TeamScheduleGame }> = [];

  for (const ev of data.events ?? []) {
    const comp = ev.competitions?.[0];
    if (!comp) continue;
    const rawState = comp.status?.type?.state;
    const state: GameState = rawState === 'in' || rawState === 'post' ? rawState : 'pre';
    const dateIso = comp.date || ev.date || '';
    const ms = Date.parse(dateIso) || 0;

    const competitors = comp.competitors ?? [];
    const mine =
      competitors.find((c) => String(c.team?.id ?? c.id ?? '') === resolvedTeamId) ??
      competitors[0];
    const opp =
      competitors.find((c) => c !== mine) ?? competitors[1] ?? mine;
    if (!mine || !opp) continue;

    const isHome = mine.homeAway === 'home';
    const myScore = extractScoreValue(mine.score);
    const oppScore = extractScoreValue(opp.score);

    let result: 'W' | 'L' | 'T' | undefined;
    if (state === 'post') {
      if (mine.winner === true) result = 'W';
      else if (opp.winner === true) result = 'L';
      else if (myScore !== '' && oppScore !== '') {
        const mn = Number.parseFloat(myScore);
        const on = Number.parseFloat(oppScore);
        if (Number.isFinite(mn) && Number.isFinite(on)) {
          result = mn > on ? 'W' : mn < on ? 'L' : 'T';
        }
      }
    }

    const scoreText =
      state === 'pre'
        ? ''
        : myScore !== '' && oppScore !== ''
          ? `${myScore}-${oppScore}`
          : '';

    const broadcastSet = new Set<string>();
    const broadcasts: string[] = [];
    for (const b of [...(comp.broadcasts ?? []), ...(comp.geoBroadcasts ?? [])]) {
      const names = b.names ?? (b.media?.shortName ? [b.media.shortName] : []);
      for (const n of names) {
        const clean = n.trim();
        if (clean && !broadcastSet.has(clean.toUpperCase())) {
          broadcastSet.add(clean.toUpperCase());
          broadcasts.push(clean);
        }
      }
    }

    const mappedGame: TeamScheduleGame = {
      id: ev.id ? `${leagueId}:${ev.id}` : `${leagueId}:${dateIso}:${opp.team?.abbreviation ?? ''}`,
      dateIso,
      state,
      opponentAbbr: (opp.team?.abbreviation || 'TBD').toUpperCase(),
      opponentName: opp.team?.shortDisplayName || opp.team?.displayName || 'Opponent',
      opponentLogo: opp.team?.logos?.[0]?.href,
      isHome,
      scoreText,
      result,
      statusText:
        state === 'post'
          ? formatScheduleDate(dateIso, false)
          : state === 'in'
            ? comp.status?.type?.shortDetail?.toUpperCase() || 'LIVE'
            : formatScheduleDate(dateIso, true),
      broadcasts: broadcasts.slice(0, 2),
    };

    if (state === 'post') {
      completed.push({ ms, game: mappedGame });
    } else {
      upcoming.push({ ms, game: mappedGame });
    }
  }

  completed.sort((a, b) => b.ms - a.ms);
  upcoming.sort((a, b) => a.ms - b.ms);

  const lastGames = completed.slice(0, 5).map((x) => x.game);
  const nextGames = upcoming.slice(0, 5).map((x) => x.game);
  const form = lastGames
    .map((g) => g.result)
    .filter((r): r is 'W' | 'L' | 'T' => r === 'W' || r === 'L' || r === 'T')
    .reverse();

  const profile: TeamProfileData = {
    teamId: resolvedTeamId,
    leagueId,
    abbr: (teamInfo?.abbreviation || '').toUpperCase(),
    displayName: teamInfo?.displayName || teamInfo?.shortDisplayName || 'Team',
    logo: teamInfo?.logo || teamInfo?.logos?.[0]?.href,
    color: normalizeHex(teamInfo?.color),
    recordSummary: teamInfo?.recordSummary || '',
    standingSummary: teamInfo?.standingSummary || '',
    form,
    lastGames,
    nextGames,
  };

  teamScheduleCache.set(cacheKey, { data: profile, fetchedAt: Date.now() });
  return profile;
}
