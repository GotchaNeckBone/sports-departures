import type { LeagueId } from '../types/sports';
import { fetchLeagueTableOrRankings } from './standingsApi';
import type { StandingEntry } from './standingsApi';

export const PLAYOFF_SUPPORTED_LEAGUES: LeagueId[] = [
  'cfb',
  'nfl',
  'nba',
  'nhl',
  'ucl',
  'mlb',
  'mls',
  'wnba',
];

export interface CfpGameTeam {
  seed?: number;
  abbr: string;
  name: string;
  score: string;
  winner?: boolean;
  logo?: string;
}

export interface CfpBracketGame {
  id: string;
  round: 'FIRST ROUND' | 'QUARTERFINALS' | 'SEMIFINALS' | 'CHAMPIONSHIP' | 'BOWL';
  label: string;
  statusText: string;
  state: 'pre' | 'in' | 'post';
  away: CfpGameTeam;
  home: CfpGameTeam;
}

export interface CfpPlayoffData {
  kind: 'cfb';
  rounds: Array<{ title: string; games: CfpBracketGame[] }>;
  bowls: CfpBracketGame[];
}

export interface ProjectedMatchup {
  id: string;
  label: string;
  away?: { seed: number; abbr: string; name: string; record: string; logo?: string };
  home?: { seed: number; abbr: string; name: string; record: string; logo?: string };
  note?: string;
}

export interface ConferencePlayoffPicture {
  name: string;
  byeTeam?: { seed: number; abbr: string; name: string; record: string; logo?: string };
  matchups: ProjectedMatchup[];
  playIn: ProjectedMatchup[];
  bubble: StandingEntry[];
}

export interface StandingsPlayoffData {
  kind: 'standings';
  title: string;
  conferences: ConferencePlayoffPicture[];
}

export type PlayoffPictureData = CfpPlayoffData | StandingsPlayoffData;

const CFB_POSTSEASON_URL =
  'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?seasontype=3&limit=100';
const CACHE_TTL_MS = 5 * 60_000;
let cfbCache: { data: CfpPlayoffData; fetchedAt: number } | null = null;

interface RawCfbCompetitor {
  homeAway?: string;
  score?: string | number;
  winner?: boolean;
  curatedRank?: { current?: number };
  team?: {
    abbreviation?: string;
    shortDisplayName?: string;
    displayName?: string;
    logo?: string;
    logos?: Array<{ href?: string }>;
  };
}

interface RawCfbEvent {
  id?: string;
  shortName?: string;
  competitions?: Array<{
    notes?: Array<{ headline?: string }>;
    status?: {
      type?: {
        state?: string;
        shortDetail?: string;
        detail?: string;
      };
    };
    competitors?: RawCfbCompetitor[];
  }>;
}

function mapCfbTeam(c?: RawCfbCompetitor): CfpGameTeam {
  const rank = c?.curatedRank?.current;
  const seed = typeof rank === 'number' && rank >= 1 && rank <= 25 ? rank : undefined;
  return {
    seed,
    abbr: (c?.team?.abbreviation || 'TBD').toUpperCase(),
    name: c?.team?.shortDisplayName || c?.team?.displayName || 'TBD',
    score: String(c?.score ?? '0'),
    winner: c?.winner,
    logo: c?.team?.logo || c?.team?.logos?.[0]?.href,
  };
}

function classifyCfpRound(headline: string): CfpBracketGame['round'] {
  const lower = headline.toLowerCase();
  if (!lower.includes('playoff')) return 'BOWL';
  if (lower.includes('national championship')) return 'CHAMPIONSHIP';
  if (lower.includes('semifinal')) return 'SEMIFINALS';
  if (lower.includes('quarterfinal')) return 'QUARTERFINALS';
  if (lower.includes('first round')) return 'FIRST ROUND';
  return 'BOWL';
}

function cleanBowlLabel(headline: string): string {
  return headline
    .replace(/^College Football Playoff\s*/i, '')
    .replace(/^First Round Game$/i, 'FIRST ROUND')
    .replace(/^Quarterfinal at (the )?/i, '')
    .replace(/^Semifinal at (the )?/i, '')
    .replace(/\s+Presented by .+$/i, '')
    .replace(/\s+Pres\. by .+$/i, '')
    .trim()
    .toUpperCase();
}

export async function fetchPlayoffPicture(leagueId: LeagueId): Promise<PlayoffPictureData> {
  if (leagueId === 'cfb') {
    if (cfbCache && Date.now() - cfbCache.fetchedAt < CACHE_TTL_MS) {
      return cfbCache.data;
    }
    const res = await fetch(CFB_POSTSEASON_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { events?: RawCfbEvent[] };
    const firstRound: CfpBracketGame[] = [];
    const quarters: CfpBracketGame[] = [];
    const semis: CfpBracketGame[] = [];
    const champ: CfpBracketGame[] = [];
    const bowls: CfpBracketGame[] = [];

    for (const ev of json.events ?? []) {
      const comp = ev.competitions?.[0];
      if (!comp) continue;
      const headline = comp.notes?.[0]?.headline?.trim() || ev.shortName || 'BOWL GAME';
      const round = classifyCfpRound(headline);
      const rawState = comp.status?.type?.state;
      const state: 'pre' | 'in' | 'post' =
        rawState === 'in' || rawState === 'post' ? rawState : 'pre';
      const competitors = comp.competitors ?? [];
      const homeRaw = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
      const awayRaw = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];

      const game: CfpBracketGame = {
        id: String(ev.id ?? headline),
        round,
        label: cleanBowlLabel(headline) || 'POSTSEASON',
        statusText: (comp.status?.type?.shortDetail || comp.status?.type?.detail || state).toUpperCase(),
        state,
        away: mapCfbTeam(awayRaw),
        home: mapCfbTeam(homeRaw),
      };

      if (round === 'FIRST ROUND') firstRound.push(game);
      else if (round === 'QUARTERFINALS') quarters.push(game);
      else if (round === 'SEMIFINALS') semis.push(game);
      else if (round === 'CHAMPIONSHIP') champ.push(game);
      else bowls.push(game);
    }

    const rounds = [
      { title: 'FIRST ROUND', games: firstRound },
      { title: 'QUARTERFINALS', games: quarters },
      { title: 'SEMIFINALS', games: semis },
      { title: 'CHAMPIONSHIP', games: champ },
    ].filter((r) => r.games.length > 0);

    const data: CfpPlayoffData = { kind: 'cfb', rounds, bowls };
    cfbCache = { data, fetchedAt: Date.now() };
    return data;
  }

  const table = await fetchLeagueTableOrRankings(leagueId, 'standings');
  const toSide = (e?: StandingEntry) =>
    e ? { seed: e.rank, abbr: e.abbr, name: e.team, record: e.record, logo: e.logo } : undefined;

  const conferences: ConferencePlayoffPicture[] = table.groups.map((group) => {
    const entries = [...group.entries].sort((a, b) => a.rank - b.rank);
    const getSeed = (seed: number) => entries[seed - 1];

    if (leagueId === 'nfl') {
      return {
        name: group.name,
        byeTeam: toSide(getSeed(1)),
        matchups: [
          { id: `${group.name}-2v7`, label: 'WILD CARD', home: toSide(getSeed(2)), away: toSide(getSeed(7)) },
          { id: `${group.name}-3v6`, label: 'WILD CARD', home: toSide(getSeed(3)), away: toSide(getSeed(6)) },
          { id: `${group.name}-4v5`, label: 'WILD CARD', home: toSide(getSeed(4)), away: toSide(getSeed(5)) },
        ].filter((m) => m.home && m.away),
        playIn: [],
        bubble: entries.slice(7, 11),
      };
    }

    if (leagueId === 'nba') {
      return {
        name: group.name,
        matchups: [
          { id: `${group.name}-1`, label: 'FIRST ROUND', home: toSide(getSeed(1)), note: 'VS PLAY-IN #8' },
          { id: `${group.name}-2`, label: 'FIRST ROUND', home: toSide(getSeed(2)), note: 'VS PLAY-IN #7' },
          { id: `${group.name}-3v6`, label: 'FIRST ROUND', home: toSide(getSeed(3)), away: toSide(getSeed(6)) },
          { id: `${group.name}-4v5`, label: 'FIRST ROUND', home: toSide(getSeed(4)), away: toSide(getSeed(5)) },
        ].filter((m) => m.home),
        playIn: [
          { id: `${group.name}-pi-78`, label: 'PLAY-IN (7/8)', home: toSide(getSeed(7)), away: toSide(getSeed(8)) },
          { id: `${group.name}-pi-910`, label: 'PLAY-IN (9/10)', home: toSide(getSeed(9)), away: toSide(getSeed(10)) },
        ].filter((m) => m.home && m.away),
        bubble: entries.slice(10, 13),
      };
    }

    if (leagueId === 'ucl') {
      const byeMatchups: ProjectedMatchup[] = entries.slice(0, 8).map((e) => ({
        id: `ucl-r16-${e.rank}`,
        label: 'R16 DIRECT',
        home: toSide(e),
        note: `${e.detail} PTS · GD ${e.gd ?? '0'}`,
      }));
      const koMatchups: ProjectedMatchup[] = [];
      for (let i = 0; i < 8; i += 1) {
        const seeded = entries[8 + i];
        const unseeded = entries[23 - i];
        if (seeded && unseeded) {
          koMatchups.push({
            id: `ucl-ko-${i}`,
            label: 'KO PLAY-OFF',
            home: toSide(seeded),
            away: toSide(unseeded),
          });
        }
      }
      return {
        name: group.name || 'LEAGUE PHASE',
        matchups: byeMatchups,
        playIn: koMatchups,
        bubble: entries.slice(24, 29),
      };
    }

    // Default 8-team conference bracket (NHL / WNBA / MLB / MLS)
    return {
      name: group.name,
      matchups: [
        { id: `${group.name}-1v8`, label: 'ROUND 1', home: toSide(getSeed(1)), away: toSide(getSeed(8)) },
        { id: `${group.name}-2v7`, label: 'ROUND 1', home: toSide(getSeed(2)), away: toSide(getSeed(7)) },
        { id: `${group.name}-3v6`, label: 'ROUND 1', home: toSide(getSeed(3)), away: toSide(getSeed(6)) },
        { id: `${group.name}-4v5`, label: 'ROUND 1', home: toSide(getSeed(4)), away: toSide(getSeed(5)) },
      ].filter((m) => m.home && m.away),
      playIn: [],
      bubble: entries.slice(8, 12),
    };
  });

  return {
    kind: 'standings',
    title: `${leagueId.toUpperCase()} PLAYOFF PICTURE`,
    conferences,
  };
}
