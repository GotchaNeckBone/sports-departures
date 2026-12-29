import type { LeagueId } from '../types/sports';

export interface RankingEntry {
  rank: number;
  teamId?: string;
  team: string;
  abbr: string;
  record: string;
  logo?: string;
}

export interface StandingEntry {
  rank: number;
  teamId?: string;
  team: string;
  abbr: string;
  record: string;
  gd?: string;
  diff?: string;
  streak?: string;
  l10?: string;
  gb?: string;
  confRecord?: string;
  detail: string;
  logo?: string;
}

export interface StandingGroup {
  name: string;
  entries: StandingEntry[];
}

export interface BoardRankingsData {
  title: string;
  mode: 'rankings' | 'standings';
  isSoccer?: boolean;
  isCollege?: boolean;
  hasRankings?: boolean;
  hasConferenceStandings?: boolean;
  rankings: RankingEntry[];
  groups: StandingGroup[];
}

export interface PlayoffCutLine {
  label: string;
  tone: 'green' | 'amber' | 'red';
}

const RANKINGS_ENDPOINTS: Partial<Record<LeagueId, { url: string; title: string }>> = {
  cfb: {
    url: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/rankings',
    title: 'CFB AP TOP 25',
  },
  cbb: {
    url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/rankings',
    title: 'CBB AP TOP 25',
  },
  wcbb: {
    url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/rankings',
    title: 'WCBB AP TOP 25',
  },
};

const STANDINGS_ENDPOINTS: Partial<Record<LeagueId, { url: string; title: string; isSoccer?: boolean; isCollege?: boolean }>> = {
  nfl: { url: 'https://site.api.espn.com/apis/v2/sports/football/nfl/standings', title: 'NFL STANDINGS' },
  cfb: { url: 'https://site.api.espn.com/apis/v2/sports/football/college-football/standings', title: 'CFB CONFERENCES', isCollege: true },
  nba: { url: 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings', title: 'NBA STANDINGS' },
  wnba: { url: 'https://site.api.espn.com/apis/v2/sports/basketball/wnba/standings', title: 'WNBA STANDINGS' },
  cbb: { url: 'https://site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings', title: 'CBB CONFERENCES', isCollege: true },
  wcbb: { url: 'https://site.api.espn.com/apis/v2/sports/basketball/womens-college-basketball/standings', title: 'WCBB CONFERENCES', isCollege: true },
  nhl: { url: 'https://site.api.espn.com/apis/v2/sports/hockey/nhl/standings', title: 'NHL STANDINGS' },
  mlb: { url: 'https://site.api.espn.com/apis/v2/sports/baseball/mlb/standings', title: 'MLB STANDINGS' },
  epl: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings', title: 'EPL TABLE', isSoccer: true },
  laliga: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings', title: 'LA LIGA TABLE', isSoccer: true },
  seriea: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/ita.1/standings', title: 'SERIE A TABLE', isSoccer: true },
  bundesliga: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/ger.1/standings', title: 'BUNDESLIGA TABLE', isSoccer: true },
  mls: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/usa.1/standings', title: 'MLS STANDINGS', isSoccer: true },
  ucl: { url: 'https://site.api.espn.com/apis/v2/sports/soccer/uefa.champions/standings', title: 'UCL LEAGUE PHASE', isSoccer: true },
};

const POWER_CONFERENCE_ORDER = [
  'Southeastern Conference',
  'SEC',
  'Big Ten Conference',
  'Big 12 Conference',
  'Atlantic Coast Conference',
  'Big East Conference',
  'Pac-12 Conference',
  'American Conference',
  'Mountain West Conference',
  'West Coast Conference',
  'Atlantic 10 Conference',
];

function conferenceSortScore(name: string): number {
  const lower = name.toLowerCase();
  const idx = POWER_CONFERENCE_ORDER.findIndex((p) => lower.includes(p.toLowerCase()));
  return idx === -1 ? 999 : idx;
}

interface RawStandingEntry {
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
    shortDisplayName?: string;
    logos?: Array<{ href?: string }>;
  };
  stats?: Array<{
    name?: string;
    abbreviation?: string;
    value?: number;
    displayValue?: string;
  }>;
}

function getStat(entry: RawStandingEntry, names: string[]) {
  return entry.stats?.find((s) =>
    names.some(
      (n) =>
        s.name?.toLowerCase() === n.toLowerCase() ||
        s.abbreviation?.toUpperCase() === n.toUpperCase(),
    ),
  );
}

function mapStandingEntry(
  entry: RawStandingEntry,
  leagueId: LeagueId,
  isSoccer: boolean,
  fallbackIdx: number,
): StandingEntry {
  const w = getStat(entry, ['wins', 'W'])?.displayValue;
  const l = getStat(entry, ['losses', 'L'])?.displayValue;
  const t = getStat(entry, ['ties', 'T', 'D'])?.displayValue;
  const otl = getStat(entry, ['otLosses', 'OTL'])?.displayValue;
  const overall = getStat(entry, ['overall', 'Season', 'total'])?.displayValue;
  const pct = getStat(entry, ['winPercent', 'PCT'])?.displayValue;
  const pts = getStat(entry, ['points', 'PTS', 'P'])?.displayValue;
  const gd = getStat(entry, ['pointDifferential', 'GD'])?.displayValue;
  const diffRaw = getStat(entry, ['pointDifferential', 'differential', 'DIFF'])?.displayValue;
  const streak = getStat(entry, ['streak', 'STRK'])?.displayValue;
  const l10Raw = getStat(entry, ['Last Ten Games', 'L10'])?.displayValue;
  const l10 = l10Raw ? l10Raw.split(',')[0].trim() : undefined;
  const gb = getStat(entry, ['gamesBehind', 'GB'])?.displayValue;
  const confRecord = getStat(entry, ['vs. Conf.', 'CONF'])?.displayValue;

  const seedRaw = getStat(entry, isSoccer ? ['rank', 'R'] : ['playoffSeed', 'SEED', 'rank', 'R']);
  const rank =
    typeof seedRaw?.value === 'number' && seedRaw.value > 0
      ? Math.round(seedRaw.value)
      : seedRaw?.displayValue && /^\d+$/.test(seedRaw.displayValue)
        ? Number.parseInt(seedRaw.displayValue, 10)
        : fallbackIdx + 1;

  let record = overall ? overall.split(',')[0].trim() : '—';
  if (leagueId === 'nhl' && w && l) {
    record = otl ? `${w}-${l}-${otl}` : `${w}-${l}`;
  } else if (leagueId === 'nfl' && w && l) {
    record = t && t !== '0' ? `${w}-${l}-${t}` : `${w}-${l}`;
  } else if (!overall && w && l) {
    record = `${w}-${l}`;
  }

  let detail = '';
  if (isSoccer) {
    detail = pts ? `${pts}` : '—';
  } else if (leagueId === 'nhl') {
    detail = pts ? `${pts} PTS` : '—';
  } else {
    detail = pct || getStat(entry, ['leagueWinPercent', 'LPCT'])?.displayValue || '—';
  }

  return {
    rank,
    teamId: entry.team?.id ? String(entry.team.id) : undefined,
    team: entry.team?.displayName || entry.team?.shortDisplayName || 'TBD',
    abbr: (entry.team?.abbreviation || '').toUpperCase(),
    record,
    gd: isSoccer ? gd || '0' : undefined,
    diff: !isSoccer && diffRaw ? diffRaw : undefined,
    streak: streak && streak !== '-' ? streak : undefined,
    l10: l10 && l10 !== '-' ? l10 : undefined,
    gb: gb && gb !== '-' ? gb : undefined,
    confRecord: confRecord && confRecord !== '-' ? confRecord : undefined,
    detail,
    logo: entry.team?.logos?.[0]?.href,
  };
}

export async function fetchLeagueTableOrRankings(
  leagueId: LeagueId,
  preferredMode?: 'rankings' | 'standings',
): Promise<BoardRankingsData> {
  const rankCfg = RANKINGS_ENDPOINTS[leagueId];
  const standCfg = STANDINGS_ENDPOINTS[leagueId];

  if (rankCfg && preferredMode !== 'standings') {
    const res = await fetch(rankCfg.url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      rankings?: Array<{
        name?: string;
        ranks?: Array<{
          current?: number;
          recordSummary?: string;
          team?: {
            id?: string;
            abbreviation?: string;
            displayName?: string;
            location?: string;
            name?: string;
            nickname?: string;
            logos?: Array<{ href?: string }>;
          };
        }>;
      }>;
    };
    const ap =
      data.rankings?.find((r) => r.name?.toLowerCase().includes('ap')) ??
      data.rankings?.[0];
    const rankings: RankingEntry[] = (ap?.ranks ?? []).slice(0, 25).map((item, idx) => {
      const loc = item.team?.location?.trim();
      const mascot = item.team?.name?.trim();
      const combined = loc && mascot ? `${loc} ${mascot}` : loc || mascot;
      return {
        rank: item.current ?? idx + 1,
        teamId: item.team?.id ? String(item.team.id) : undefined,
        team:
          item.team?.displayName ||
          combined ||
          item.team?.nickname ||
          item.team?.abbreviation ||
          'TBD',
        abbr: (item.team?.abbreviation || '').toUpperCase(),
        record: item.recordSummary || '',
        logo: item.team?.logos?.[0]?.href,
      };
    });
    return {
      title: rankCfg.title,
      mode: 'rankings',
      hasRankings: true,
      hasConferenceStandings: Boolean(standCfg),
      rankings,
      groups: [],
    };
  }

  if (!standCfg) {
    throw new Error('No standings available for this league.');
  }

  const res = await fetch(standCfg.url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    children?: Array<{
      name?: string;
      standings?: {
        entries?: RawStandingEntry[];
      };
    }>;
  };

  const isSoccer = Boolean(standCfg.isSoccer);
  const isCollege = Boolean(standCfg.isCollege);
  const groups: StandingGroup[] = (data.children ?? [])
    .map((child) => {
      const rawEntries = child.standings?.entries ?? [];
      const mapped = rawEntries
        .map((entry, idx) => mapStandingEntry(entry, leagueId, isSoccer, idx))
        .sort((a, b) => a.rank - b.rank || a.team.localeCompare(b.team));
      return {
        name: child.name || '',
        entries: mapped,
      };
    })
    .filter((g) => g.entries.length > 0);

  if (isCollege) {
    groups.sort((a, b) => {
      const diff = conferenceSortScore(a.name) - conferenceSortScore(b.name);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });
  }

  return {
    title: standCfg.title,
    mode: 'standings',
    isSoccer,
    isCollege,
    hasRankings: Boolean(rankCfg),
    hasConferenceStandings: isCollege,
    rankings: [],
    groups,
  };
}

export function getPlayoffCutLine(
  leagueId: LeagueId,
  rank: number,
  totalEntries: number,
): PlayoffCutLine | null {
  if (leagueId === 'nfl' && rank === 7 && totalEntries > 7) {
    return { label: 'PLAYOFF CUT LINE · TOP 7', tone: 'green' };
  }
  if (leagueId === 'nba') {
    if (rank === 6 && totalEntries > 6) {
      return { label: 'PLAYOFF LOCK · TOP 6', tone: 'green' };
    }
    if (rank === 10 && totalEntries > 10) {
      return { label: 'PLAY-IN CUT LINE · TOP 10', tone: 'amber' };
    }
  }
  if (leagueId === 'wnba' && rank === 8 && totalEntries > 8) {
    return { label: 'PLAYOFF CUT LINE · TOP 8', tone: 'green' };
  }
  if (leagueId === 'nhl' && rank === 8 && totalEntries > 8) {
    return { label: 'PLAYOFF CUT LINE · TOP 8', tone: 'green' };
  }
  if (leagueId === 'mlb' && rank === 6 && totalEntries > 6) {
    return { label: 'PLAYOFF CUT LINE · TOP 6', tone: 'green' };
  }
  if (leagueId === 'epl' || leagueId === 'laliga' || leagueId === 'seriea' || leagueId === 'bundesliga') {
    if (rank === 4 && totalEntries > 4) {
      return { label: 'CHAMPIONS LEAGUE · TOP 4', tone: 'green' };
    }
    if (totalEntries >= 10 && rank === totalEntries - (leagueId === 'bundesliga' ? 2 : 3)) {
      return { label: leagueId === 'bundesliga' ? 'RELEGATION ZONE · BOTTOM 2' : 'RELEGATION ZONE · BOTTOM 3', tone: 'red' };
    }
  }
  if (leagueId === 'ucl') {
    if (rank === 8 && totalEntries > 8) {
      return { label: 'ROUND OF 16 BYE · TOP 8', tone: 'green' };
    }
    if (rank === 24 && totalEntries > 24) {
      return { label: 'KNOCKOUT PLAY-OFFS · TOP 24', tone: 'amber' };
    }
  }
  if (leagueId === 'mls') {
    if (rank === 7 && totalEntries > 7) {
      return { label: 'PLAYOFF LOCK · TOP 7', tone: 'green' };
    }
    if (rank === 9 && totalEntries > 9) {
      return { label: 'WILD CARD · TOP 9', tone: 'amber' };
    }
  }
  return null;
}

export const COLLEGE_LEAGUES_WITH_BOTH: LeagueId[] = ['cfb', 'cbb', 'wcbb'];

export const RANKINGS_SUPPORTED_LEAGUES: LeagueId[] = Array.from(
  new Set([
    ...Object.keys(RANKINGS_ENDPOINTS),
    ...Object.keys(STANDINGS_ENDPOINTS),
  ]),
) as LeagueId[];
