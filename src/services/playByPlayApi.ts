import { LEAGUE_BY_ID } from '../config/leagues';
import { formatStatusText } from './espnApi';
import type {
  BettingEdgeData,
  FootballDriveItem,
  FootballFieldPosition,
  GameHighlightClip,
  GameMetarInfo,
  GamePlayByPlayData,
  GameState,
  HeadToHeadGame,
  InjuryEntry,
  LastFiveEntry,
  LiveGameSummaryPatch,
  MatchupPreviewData,
  NormalizedGame,
  PlayByPlayItem,
  PlayerBoxScoreGroup,
  PlayerBoxScoreRow,
  ScoringRunInfo,
  ScoringTimelineEvent,
  ShotChartPoint,
  TeamPlayerBoxScore,
  TeamStatComparison,
  WinProbPoint,
} from '../types/sports';

const MAX_PLAYS = 40;
const RAW_TAIL_LIMIT = 60;

interface RawPlayPeriod {
  number?: number;
  displayValue?: string;
  type?: string;
}

interface RawPlayTeam {
  id?: string;
  abbreviation?: string;
  displayName?: string;
}

interface RawFieldEndStart {
  down?: number;
  distance?: number;
  yardLine?: number;
  yardsToEndzone?: number;
  downDistanceText?: string;
  shortDownDistanceText?: string;
  possessionText?: string;
  text?: string;
  team?: { id?: string };
  period?: RawPlayPeriod;
  clock?: { displayValue?: string };
}

interface RawPlay {
  id?: string | number;
  sequenceNumber?: string | number;
  text?: string;
  shortText?: string;
  clock?: {
    displayValue?: string;
  };
  period?: RawPlayPeriod;
  scoringPlay?: boolean;
  shootingPlay?: boolean;
  coordinate?: {
    x?: number;
    y?: number;
  };
  scoreValue?: number;
  awayScore?: number | string;
  homeScore?: number | string;
  team?: RawPlayTeam;
  teamParticipants?: Array<{
    id?: string;
    type?: string;
  }>;
  start?: RawFieldEndStart;
  end?: RawFieldEndStart;
  type?: {
    text?: string;
    abbreviation?: string;
  };
}

interface RawDrive {
  id?: string;
  description?: string;
  team?: RawPlayTeam;
  start?: RawFieldEndStart;
  end?: RawFieldEndStart;
  timeElapsed?: { displayValue?: string };
  yards?: number;
  isScore?: boolean;
  offensivePlays?: number;
  result?: string;
  shortDisplayResult?: string;
  displayResult?: string;
  plays?: RawPlay[];
}

interface RawCommentaryItem {
  sequence?: number;
  time?: { displayValue?: string };
  text?: string;
  play?: RawPlay;
}

interface RawHeaderCompetition {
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
  competitors?: Array<{
    homeAway?: string;
    score?: string | number;
  }>;
}

interface RawBoxTeamStat {
  name?: string;
  label?: string;
  displayValue?: string;
}

interface RawBoxTeam {
  team?: RawPlayTeam;
  statistics?: RawBoxTeamStat[];
}

interface RawBoxAthleteEntry {
  starter?: boolean;
  didNotPlay?: boolean;
  stats?: string[];
  athlete?: {
    id?: string;
    shortName?: string;
    displayName?: string;
    jersey?: string;
    position?: { abbreviation?: string };
  };
}

interface RawBoxPlayerStatGroup {
  name?: string;
  labels?: string[];
  athletes?: RawBoxAthleteEntry[];
}

interface RawBoxPlayerTeam {
  team?: RawPlayTeam;
  statistics?: RawBoxPlayerStatGroup[];
}

interface RawRosterPlayer {
  starter?: boolean;
  subbedIn?: boolean;
  subbedOut?: boolean;
  jersey?: string;
  position?: { abbreviation?: string };
  athlete?: {
    id?: string;
    shortName?: string;
    displayName?: string;
  };
  stats?: Array<{
    shortDisplayName?: string;
    name?: string;
    value?: number;
    displayValue?: string;
  }>;
}

interface RawRosterTeam {
  team?: RawPlayTeam;
  roster?: RawRosterPlayer[];
}

interface RawWinProbItem {
  homeWinPercentage?: number;
  playId?: string | number;
}

interface RawInjuryItem {
  status?: string;
  athlete?: {
    shortName?: string;
    displayName?: string;
    position?: { abbreviation?: string };
  };
  type?: {
    description?: string;
    abbreviation?: string;
  };
  details?: {
    type?: string;
    detail?: string;
  };
}

interface RawInjuryTeamGroup {
  team?: RawPlayTeam;
  injuries?: RawInjuryItem[];
}

interface RawSeasonSeriesItem {
  title?: string;
  summary?: string;
  events?: Array<{
    id?: string;
    date?: string;
    status?: string;
    statusType?: { state?: string; completed?: boolean };
    competitors?: Array<{
      homeAway?: string;
      winner?: boolean;
      score?: unknown;
      team?: RawPlayTeam;
    }>;
  }>;
}

interface RawLastFiveTeam {
  team?: RawPlayTeam;
  events?: Array<{
    id?: string;
    gameDate?: string;
    atVs?: string;
    score?: string;
    gameResult?: string;
    opponent?: {
      abbreviation?: string;
      displayName?: string;
    };
  }>;
}

interface RawVideoItem {
  id?: string | number;
  headline?: string;
  description?: string;
  duration?: number;
  thumbnail?: string;
  links?: {
    source?: {
      href?: string;
      HD?: { href?: string };
      full?: { href?: string };
      mezzanine?: { href?: string };
    };
  };
}

interface RawPickcenterItem {
  provider?: { name?: string };
  details?: string;
  overUnder?: number;
  spread?: number;
  pointSpread?: {
    home?: { open?: { line?: string }; close?: { line?: string } };
    away?: { open?: { line?: string }; close?: { line?: string } };
  };
  total?: {
    over?: { open?: { line?: string }; close?: { line?: string } };
  };
  moneyline?: {
    home?: { open?: { odds?: string }; close?: { odds?: string } };
    away?: { open?: { odds?: string }; close?: { odds?: string } };
  };
  awayTeamOdds?: { moneyLine?: number };
  homeTeamOdds?: { moneyLine?: number };
}

interface RawAtsItem {
  team?: RawPlayTeam;
  records?: Array<{
    type?: string;
    summary?: string;
    displayValue?: string;
  }>;
}

interface RawGameInfo {
  venue?: {
    fullName?: string;
    grass?: boolean;
    indoor?: boolean;
  };
  attendance?: number;
  weather?: {
    temperature?: number;
    displayValue?: string;
    gust?: number;
    precipitation?: number;
    conditionId?: string | number;
  };
  officials?: Array<{
    fullName?: string;
    displayName?: string;
    position?: { name?: string; displayName?: string };
  }>;
}

interface RawSummaryResponse {
  plays?: RawPlay[];
  scoringPlays?: RawPlay[];
  drives?: {
    current?: RawDrive;
    previous?: RawDrive[];
  };
  commentary?: RawCommentaryItem[];
  keyEvents?: RawPlay[];
  boxscore?: {
    teams?: RawBoxTeam[];
    players?: RawBoxPlayerTeam[];
  };
  rosters?: RawRosterTeam[];
  winprobability?: RawWinProbItem[];
  injuries?: RawInjuryTeamGroup[];
  seasonseries?: RawSeasonSeriesItem[];
  predictor?: {
    awayTeam?: { id?: string; gameProjection?: string | number };
    homeTeam?: { id?: string; gameProjection?: string | number };
  };
  lastFiveGames?: RawLastFiveTeam[];
  videos?: RawVideoItem[];
  pickcenter?: RawPickcenterItem[];
  againstTheSpread?: RawAtsItem[];
  gameInfo?: RawGameInfo;
  header?: {
    competitions?: RawHeaderCompetition[];
  };
}

export function resolveEspnEventId(game: NormalizedGame): string | null {
  if (game.espnEventId && game.espnEventId.trim() !== '') {
    return game.espnEventId.trim();
  }
  const parts = game.id.split(':');
  const candidate = parts[1] ?? '';
  return /^\d+$/.test(candidate) ? candidate : null;
}

function formatPlayClock(game: NormalizedGame, period?: RawPlayPeriod, clockDisplay?: string): string {
  const clock = clockDisplay?.trim() ?? '';
  if (game.sport === 'soccer') {
    return clock || (period?.number ? `H${period.number}` : '');
  }
  if (game.sport === 'baseball') {
    const label =
      period?.displayValue?.trim() ||
      `${period?.type ?? ''} ${period?.number ?? ''}`.trim();
    return label.toUpperCase();
  }
  const pNum = period?.number;
  if (typeof pNum !== 'number' || pNum <= 0) {
    return clock;
  }
  let pLabel: string;
  if (game.sport === 'hockey') {
    pLabel = pNum <= 3 ? `P${pNum}` : pNum === 4 ? 'OT' : 'SO';
  } else if (game.leagueId === 'cbb') {
    // Men's college basketball uses two halves (WCBB and NBA use 4 quarters)
    pLabel = pNum <= 2 ? `H${pNum}` : pNum === 3 ? 'OT' : `${pNum - 2}OT`;
  } else {
    pLabel = pNum <= 4 ? `Q${pNum}` : pNum === 5 ? 'OT' : `${pNum - 4}OT`;
  }
  return clock ? `${pLabel} ${clock}` : pLabel;
}

function matchTeam(
  game: NormalizedGame,
  teamId?: string,
  teamNameOrAbbr?: string,
): { teamId?: string; teamAbbr?: string; teamColor?: string } {
  const cleanId = teamId?.trim();
  if (cleanId) {
    if (cleanId === game.away.id) {
      return { teamId: game.away.id, teamAbbr: game.away.abbr, teamColor: game.away.color };
    }
    if (cleanId === game.home.id) {
      return { teamId: game.home.id, teamAbbr: game.home.abbr, teamColor: game.home.color };
    }
  }
  const cleanName = teamNameOrAbbr?.trim().toLowerCase();
  if (cleanName) {
    const awayMatches =
      cleanName === game.away.abbr.toLowerCase() ||
      cleanName === game.away.displayName.toLowerCase() ||
      cleanName === game.away.shortName.toLowerCase() ||
      game.away.displayName.toLowerCase().includes(cleanName) ||
      cleanName.includes(game.away.shortName.toLowerCase());
    if (awayMatches) {
      return { teamId: game.away.id, teamAbbr: game.away.abbr, teamColor: game.away.color };
    }
    const homeMatches =
      cleanName === game.home.abbr.toLowerCase() ||
      cleanName === game.home.displayName.toLowerCase() ||
      cleanName === game.home.shortName.toLowerCase() ||
      game.home.displayName.toLowerCase().includes(cleanName) ||
      cleanName.includes(game.home.shortName.toLowerCase());
    if (homeMatches) {
      return { teamId: game.home.id, teamAbbr: game.home.abbr, teamColor: game.home.color };
    }
  }
  return {};
}

function scoreToString(val?: number | string): string | undefined {
  if (val === null || val === undefined || val === '') return undefined;
  return String(val);
}

function mapRawPlay(
  game: NormalizedGame,
  raw: RawPlay,
  fallbackId: string,
  fallbackTeam?: RawPlayTeam,
): PlayByPlayItem | null {
  const text = (raw.text || raw.shortText || '').trim();
  if (!text) return null;

  const offenseParticipantId = raw.teamParticipants?.find((p) => p.type === 'offense')?.id;
  const resolvedTeamId = raw.team?.id ?? raw.start?.team?.id ?? offenseParticipantId ?? fallbackTeam?.id;
  const resolvedTeamName = raw.team?.abbreviation ?? raw.team?.displayName ?? fallbackTeam?.abbreviation ?? fallbackTeam?.displayName;
  const team = matchTeam(game, resolvedTeamId, resolvedTeamName);

  const typeText = raw.type?.text?.trim();
  const isScoring =
    Boolean(raw.scoringPlay) ||
    (typeof raw.scoreValue === 'number' && raw.scoreValue > 0) ||
    (game.sport === 'soccer' && /\b(goal|penalty\s*-\s*scored)\b/i.test(typeText ?? ''));

  const context = (raw.start?.downDistanceText || raw.start?.shortDownDistanceText || '').trim() || undefined;

  return {
    id: raw.id !== undefined && raw.id !== null ? String(raw.id) : fallbackId,
    clock: formatPlayClock(game, raw.period, raw.clock?.displayValue),
    text,
    ...team,
    typeText,
    context,
    scoringPlay: isScoring,
    scoreValue: typeof raw.scoreValue === 'number' && raw.scoreValue > 0 ? raw.scoreValue : undefined,
    awayScore: scoreToString(raw.awayScore),
    homeScore: scoreToString(raw.homeScore),
  };
}

function extractFootballPlays(game: NormalizedGame, data: RawSummaryResponse): {
  plays: PlayByPlayItem[];
  driveSummary?: string;
  scoringPlayIds: Set<string>;
} {
  const drives: RawDrive[] = [];
  if (Array.isArray(data.drives?.previous)) {
    drives.push(...data.drives.previous);
  }
  if (data.drives?.current) {
    drives.push(data.drives.current);
  }

  const seenIds = new Set<string>();
  const scoringPlayIds = new Set<string>();
  const chronological: PlayByPlayItem[] = [];

  for (let dIdx = 0; dIdx < drives.length; dIdx += 1) {
    const drive = drives[dIdx];
    const drivePlays = drive.plays ?? [];
    for (let pIdx = 0; pIdx < drivePlays.length; pIdx += 1) {
      const raw = drivePlays[pIdx];
      const item = mapRawPlay(game, raw, `drv-${dIdx}-${pIdx}`, drive.team);
      if (!item) continue;
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      if (item.scoringPlay) scoringPlayIds.add(item.id);
      chronological.push(item);
    }
  }

  if (chronological.length === 0 && Array.isArray(data.scoringPlays)) {
    data.scoringPlays.forEach((raw, idx) => {
      const item = mapRawPlay(game, raw, `sp-${idx}`);
      if (item && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        scoringPlayIds.add(item.id);
        chronological.push(item);
      }
    });
  }

  let driveSummary: string | undefined;
  const currentDrive = data.drives?.current;
  if (game.state === 'in' && currentDrive?.description?.trim()) {
    const matched = matchTeam(
      game,
      currentDrive.team?.id,
      currentDrive.team?.abbreviation ?? currentDrive.team?.displayName,
    );
    const prefix = matched.teamAbbr ? `${matched.teamAbbr} DRIVE` : 'DRIVE';
    driveSummary = `${prefix} · ${currentDrive.description.trim().toUpperCase()}`;
  }

  const newestFirst = chronological.slice(-MAX_PLAYS).reverse();
  return { plays: newestFirst, driveSummary, scoringPlayIds };
}

function extractSoccerPlays(game: NormalizedGame, data: RawSummaryResponse): {
  plays: PlayByPlayItem[];
  scoringPlayIds: Set<string>;
} {
  const scoringPlayIds = new Set<string>();
  const commentary = data.commentary ?? [];
  if (commentary.length > 0) {
    const withText = commentary.filter((c) => Boolean(c.text?.trim())).slice(-MAX_PLAYS);
    const mapped: PlayByPlayItem[] = [];
    withText.forEach((c, idx) => {
      const text = c.text?.trim() ?? '';
      if (!text) return;
      const playObj = c.play;
      const typeText = playObj?.type?.text?.trim();
      const clock = (c.time?.displayValue || playObj?.clock?.displayValue || '').trim();
      const team = matchTeam(
        game,
        playObj?.team?.id,
        playObj?.team?.displayName ?? playObj?.team?.abbreviation,
      );
      const scoringPlay =
        Boolean(playObj?.scoringPlay) ||
        /\b(goal|penalty\s*-\s*scored)\b/i.test(typeText ?? '');

      const id = `comm-${c.sequence ?? idx}`;
      if (scoringPlay && playObj?.id !== undefined) scoringPlayIds.add(String(playObj.id));
      mapped.push({
        id,
        clock,
        text,
        ...team,
        typeText,
        scoringPlay,
        awayScore: scoreToString(playObj?.awayScore),
        homeScore: scoreToString(playObj?.homeScore),
      });
    });
    if (mapped.length > 0) {
      return { plays: mapped.reverse(), scoringPlayIds };
    }
  }

  const keyEvents = data.keyEvents ?? [];
  const mappedEvents: PlayByPlayItem[] = [];
  keyEvents.slice(-RAW_TAIL_LIMIT).forEach((raw, idx) => {
    const item = mapRawPlay(game, raw, `ke-${idx}`);
    if (item) {
      if (item.scoringPlay) scoringPlayIds.add(item.id);
      mappedEvents.push(item);
    }
  });
  return { plays: mappedEvents.slice(-MAX_PLAYS).reverse(), scoringPlayIds };
}

function extractArrayPlays(game: NormalizedGame, data: RawSummaryResponse): {
  plays: PlayByPlayItem[];
  chronological: PlayByPlayItem[];
  scoringPlayIds: Set<string>;
} {
  const rawList = Array.isArray(data.plays) ? data.plays : [];
  const scoringPlayIds = new Set<string>();
  for (const p of rawList) {
    if (p.scoringPlay && p.id !== undefined) {
      scoringPlayIds.add(String(p.id));
    }
  }
  const withText = rawList
    .filter((p) => Boolean((p.text || p.shortText || '').trim()))
    .slice(-RAW_TAIL_LIMIT);

  const chronological: PlayByPlayItem[] = [];
  withText.forEach((raw, idx) => {
    const item = mapRawPlay(game, raw, `play-${raw.sequenceNumber ?? idx}`);
    if (item) chronological.push(item);
  });
  return {
    plays: chronological.slice(-MAX_PLAYS).reverse(),
    chronological,
    scoringPlayIds,
  };
}

function parseStatNumeric(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') return undefined;
  // Time MM:SS -> total seconds
  const timeMatch = trimmed.match(/^(\d+):(\d{2})$/);
  if (timeMatch) {
    return Number.parseInt(timeMatch[1], 10) * 60 + Number.parseInt(timeMatch[2], 10);
  }
  // Made-attempted e.g. 43-88 or 6/17 -> leading made count
  const ratioMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*[-/]\s*\d+/);
  if (ratioMatch) {
    const n = Number.parseFloat(ratioMatch[1]);
    return Number.isFinite(n) ? n : undefined;
  }
  const cleaned = trimmed.replace(/[%,+]/g, '');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const LOWER_IS_BETTER_STATS = new Set([
  'turnovers',
  'foulscommitted',
  'yellowcards',
  'redcards',
  'errors',
  'avgpointsagainst',
  'avggoalsagainst',
  'avgshotsagainst',
  'goalsconceded',
  'totalpenaltiesyards',
]);

const CURATED_TEAM_STATS: Record<NormalizedGame['sport'], Array<{ name: string; label: string }>> = {
  basketball: [
    { name: 'fieldGoalsMade-fieldGoalsAttempted', label: 'FG' },
    { name: 'fieldGoalPct', label: 'FG%' },
    { name: 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', label: '3PT' },
    { name: 'threePointFieldGoalPct', label: '3P%' },
    { name: 'freeThrowsMade-freeThrowsAttempted', label: 'FT' },
    { name: 'totalRebounds', label: 'REB' },
    { name: 'assists', label: 'AST' },
    { name: 'turnovers', label: 'TO' },
    { name: 'steals', label: 'STL' },
    { name: 'blocks', label: 'BLK' },
    { name: 'avgPoints', label: 'PPG' },
    { name: 'avgPointsAgainst', label: 'OPP PPG' },
    { name: 'avgRebounds', label: 'RPG' },
    { name: 'streak', label: 'STRK' },
  ],
  football: [
    { name: 'totalYards', label: 'TOTAL YDS' },
    { name: 'netPassingYards', label: 'PASS YDS' },
    { name: 'rushingYards', label: 'RUSH YDS' },
    { name: 'firstDowns', label: '1ST DOWNS' },
    { name: 'thirdDownEff', label: '3RD DOWN' },
    { name: 'turnovers', label: 'TURNOVERS' },
    { name: 'totalPenaltiesYards', label: 'PENALTIES' },
    { name: 'possessionTime', label: 'TIME POSS' },
  ],
  hockey: [
    { name: 'shotsTotal', label: 'SOG' },
    { name: 'hits', label: 'HITS' },
    { name: 'blockedShots', label: 'BLOCKS' },
    { name: 'powerPlayGoals', label: 'PP GOALS' },
    { name: 'powerPlayPct', label: 'PP%' },
    { name: 'takeaways', label: 'TAKEAWAYS' },
    { name: 'faceoffPercent', label: 'FACEOFF%' },
    { name: 'avgGoals', label: 'GF/G' },
    { name: 'avgGoalsAgainst', label: 'GA/G' },
    { name: 'avgShotsAgainst', label: 'SA/G' },
    { name: 'penaltyKillPct', label: 'PK%' },
  ],
  baseball: [
    { name: 'hits', label: 'HITS' },
    { name: 'runs', label: 'RUNS' },
    { name: 'errors', label: 'ERRORS' },
    { name: 'strikeouts', label: 'K' },
    { name: 'walks', label: 'BB' },
    { name: 'leftOnBase', label: 'LOB' },
  ],
  soccer: [
    { name: 'possessionPct', label: 'POSS%' },
    { name: 'totalShots', label: 'SHOTS' },
    { name: 'shotsOnTarget', label: 'ON TARGET' },
    { name: 'wonCorners', label: 'CORNERS' },
    { name: 'foulsCommitted', label: 'FOULS' },
    { name: 'yellowCards', label: 'YELLOWS' },
    { name: 'saves', label: 'SAVES' },
    { name: 'totalGoals', label: 'GOALS' },
    { name: 'goalsConceded', label: 'CONCEDED' },
    { name: 'goalDifference', label: 'GD' },
  ],
  golf: [],
  tennis: [],
  combat: [],
  racing: [],
};

function findBoxTeamPair<T extends { team?: RawPlayTeam }>(
  game: NormalizedGame,
  items?: T[],
): { away?: T; home?: T } {
  if (!Array.isArray(items) || items.length === 0) return {};
  let away: T | undefined;
  let home: T | undefined;
  for (const item of items) {
    const matched = matchTeam(game, item.team?.id, item.team?.abbreviation ?? item.team?.displayName);
    if (matched.teamId === game.away.id && !away) away = item;
    else if (matched.teamId === game.home.id && !home) home = item;
  }
  if (!away && !home && items.length >= 2) {
    return { away: items[0], home: items[1] };
  }
  return { away, home };
}

function extractTeamStats(game: NormalizedGame, data: RawSummaryResponse): TeamStatComparison[] | undefined {
  const { away, home } = findBoxTeamPair(game, data.boxscore?.teams);
  if (!away?.statistics?.length || !home?.statistics?.length) return undefined;

  const findStatVal = (list: RawBoxTeamStat[], name: string): RawBoxTeamStat | undefined =>
    list.find((s) => s.name?.toLowerCase() === name.toLowerCase());

  const results: TeamStatComparison[] = [];
  const curated = CURATED_TEAM_STATS[game.sport] ?? [];

  for (const item of curated) {
    const aStat = findStatVal(away.statistics, item.name);
    const hStat = findStatVal(home.statistics, item.name);
    if (!aStat?.displayValue || !hStat?.displayValue) continue;
    results.push({
      name: item.name,
      label: item.label,
      awayValue: aStat.displayValue,
      homeValue: hStat.displayValue,
      awayNum: parseStatNumeric(aStat.displayValue),
      homeNum: parseStatNumeric(hStat.displayValue),
      lowerIsBetter: LOWER_IS_BETTER_STATS.has(item.name.toLowerCase()),
    });
  }

  if (results.length < 3) {
    const existing = new Set(results.map((r) => r.name.toLowerCase()));
    for (const aStat of away.statistics) {
      if (results.length >= 8) break;
      const key = aStat.name ?? aStat.label ?? '';
      if (!key || existing.has(key.toLowerCase()) || !aStat.displayValue) continue;
      const hStat = home.statistics.find(
        (s) => s.name === aStat.name || s.label === aStat.label,
      );
      if (!hStat?.displayValue) continue;
      existing.add(key.toLowerCase());
      results.push({
        name: key,
        label: (aStat.label || key).toUpperCase().slice(0, 12),
        awayValue: aStat.displayValue,
        homeValue: hStat.displayValue,
        awayNum: parseStatNumeric(aStat.displayValue),
        homeNum: parseStatNumeric(hStat.displayValue),
        lowerIsBetter: LOWER_IS_BETTER_STATS.has(key.toLowerCase()),
      });
    }
  }

  return results.length > 0 ? results : undefined;
}

function parseToiSeconds(toi?: string): number {
  if (!toi) return 0;
  const m = toi.match(/^(\d+):(\d{2})$/);
  if (!m) return 0;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

function pickColumns(
  labels: string[],
  desired: string[],
): { columns: string[]; indices: number[] } {
  const columns: string[] = [];
  const indices: number[] = [];
  for (const col of desired) {
    const idx = labels.findIndex((l) => l.toUpperCase() === col.toUpperCase());
    if (idx !== -1) {
      columns.push(labels[idx].toUpperCase());
      indices.push(idx);
    }
  }
  if (columns.length === 0) {
    const maxFallback = Math.min(6, labels.length);
    for (let i = 0; i < maxFallback; i += 1) {
      columns.push(labels[i].toUpperCase());
      indices.push(i);
    }
  }
  return { columns, indices };
}

function mapSoccerRosterGroups(roster?: RawRosterTeam): PlayerBoxScoreGroup[] {
  const players = roster?.roster ?? [];
  if (players.length === 0) return [];

  const starters: PlayerBoxScoreRow[] = [];
  const subs: PlayerBoxScoreRow[] = [];

  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    const name = p.athlete?.shortName || p.athlete?.displayName || 'Player';
    const pos = p.position?.abbreviation || '—';
    const jersey = p.jersey || '—';
    let status = p.starter ? 'XI' : 'BENCH';
    if (p.subbedOut) status = 'SUB OUT';
    else if (p.subbedIn) status = 'SUB IN';

    const row: PlayerBoxScoreRow = {
      id: p.athlete?.id ? String(p.athlete.id) : `soc-${i}`,
      name,
      position: pos,
      jersey,
      starter: Boolean(p.starter),
      subStatus: status,
      stats: [jersey, pos, status],
    };

    if (p.starter) starters.push(row);
    else subs.push(row);
  }

  const groups: PlayerBoxScoreGroup[] = [];
  if (starters.length > 0) {
    groups.push({ title: 'STARTING XI', columns: ['#', 'POS', 'STATUS'], rows: starters });
  }
  if (subs.length > 0) {
    groups.push({ title: 'SUBSTITUTES', columns: ['#', 'POS', 'STATUS'], rows: subs });
  }
  return groups;
}

function mapTeamPlayerGroups(
  sport: NormalizedGame['sport'],
  teamData?: RawBoxPlayerTeam,
): PlayerBoxScoreGroup[] {
  const statGroups = teamData?.statistics ?? [];
  if (statGroups.length === 0) return [];

  if (sport === 'basketball') {
    const g = statGroups[0];
    const labels = g.labels ?? [];
    const { columns, indices } = pickColumns(labels, ['MIN', 'PTS', 'REB', 'AST', 'FG', '3PT', '+/-']);
    const active: PlayerBoxScoreRow[] = [];
    const dnpNames: string[] = [];

    for (let i = 0; i < (g.athletes ?? []).length; i += 1) {
      const a = g.athletes![i];
      const name = a.athlete?.shortName || a.athlete?.displayName || 'Player';
      if (a.didNotPlay) {
        dnpNames.push(name);
        continue;
      }
      const rawStats = a.stats ?? [];
      active.push({
        id: a.athlete?.id ? String(a.athlete.id) : `bb-${i}`,
        name,
        position: a.athlete?.position?.abbreviation,
        starter: Boolean(a.starter),
        stats: indices.map((idx) => rawStats[idx] ?? '—'),
      });
    }

    active.sort((a, b) => Number(Boolean(b.starter)) - Number(Boolean(a.starter)));
    return active.length > 0 ? [{ title: 'PLAYERS', columns, rows: active, dnpNames }] : [];
  }

  if (sport === 'football') {
    const wanted: Array<{ name: string; title: string; cols: string[]; limit: number }> = [
      { name: 'passing', title: 'PASSING', cols: ['C/ATT', 'YDS', 'TD', 'INT', 'RTG'], limit: 4 },
      { name: 'rushing', title: 'RUSHING', cols: ['CAR', 'YDS', 'AVG', 'TD'], limit: 6 },
      { name: 'receiving', title: 'RECEIVING', cols: ['REC', 'YDS', 'AVG', 'TD'], limit: 8 },
      { name: 'defensive', title: 'DEFENSE', cols: ['TOT', 'SOLO', 'SACKS', 'INT'], limit: 6 },
    ];
    const out: PlayerBoxScoreGroup[] = [];
    for (const w of wanted) {
      const g = statGroups.find((sg) => sg.name?.toLowerCase() === w.name);
      if (!g?.athletes?.length) continue;
      const { columns, indices } = pickColumns(g.labels ?? [], w.cols);
      const rows: PlayerBoxScoreRow[] = g.athletes.slice(0, w.limit).map((a, i) => ({
        id: a.athlete?.id ? String(a.athlete.id) : `${w.name}-${i}`,
        name: a.athlete?.shortName || a.athlete?.displayName || 'Player',
        position: a.athlete?.position?.abbreviation,
        stats: indices.map((idx) => a.stats?.[idx] ?? '—'),
      }));
      if (rows.length > 0) out.push({ title: w.title, columns, rows });
    }
    return out;
  }

  if (sport === 'hockey') {
    const out: PlayerBoxScoreGroup[] = [];
    const skaterGroups = statGroups.filter((sg) =>
      ['forwards', 'defenses', 'skaters'].includes((sg.name ?? '').toLowerCase()),
    );
    const seenSkaters = new Set<string>();
    const mergedSkaters: Array<{ row: PlayerBoxScoreRow; pts: number; toiSec: number }> = [];
    let skaterCols: string[] = [];

    for (const sg of skaterGroups) {
      const labels = sg.labels ?? [];
      const { columns, indices } = pickColumns(labels, ['G', 'A', 'SOG', '+/-', 'HT', 'TOI']);
      skaterCols = columns;
      const gIdx = labels.findIndex((l) => l.toUpperCase() === 'G');
      const aIdx = labels.findIndex((l) => l.toUpperCase() === 'A');
      const toiIdx = labels.findIndex((l) => l.toUpperCase() === 'TOI');

      for (let i = 0; i < (sg.athletes ?? []).length; i += 1) {
        const a = sg.athletes![i];
        const aid = a.athlete?.id ? String(a.athlete.id) : `${sg.name}-${i}`;
        if (seenSkaters.has(aid)) continue;
        seenSkaters.add(aid);
        const rawStats = a.stats ?? [];
        const gVal = gIdx !== -1 ? Number.parseInt(rawStats[gIdx] ?? '0', 10) || 0 : 0;
        const aVal = aIdx !== -1 ? Number.parseInt(rawStats[aIdx] ?? '0', 10) || 0 : 0;
        const toiSec = toiIdx !== -1 ? parseToiSeconds(rawStats[toiIdx]) : 0;
        mergedSkaters.push({
          row: {
            id: aid,
            name: a.athlete?.shortName || a.athlete?.displayName || 'Player',
            position: a.athlete?.position?.abbreviation,
            stats: indices.map((idx) => rawStats[idx] ?? '—'),
          },
          pts: gVal + aVal,
          toiSec,
        });
      }
    }

    if (mergedSkaters.length > 0) {
      mergedSkaters.sort((a, b) => b.pts - a.pts || b.toiSec - a.toiSec);
      out.push({
        title: 'SKATERS',
        columns: skaterCols,
        rows: mergedSkaters.slice(0, 14).map((x) => x.row),
      });
    }

    const goalies = statGroups.find((sg) => sg.name?.toLowerCase() === 'goalies');
    if (goalies?.athletes?.length) {
      const { columns, indices } = pickColumns(goalies.labels ?? [], ['SV', 'GA', 'SA', 'SV%', 'TOI']);
      out.push({
        title: 'GOALIES',
        columns,
        rows: goalies.athletes.map((a, i) => ({
          id: a.athlete?.id ? String(a.athlete.id) : `gk-${i}`,
          name: a.athlete?.shortName || a.athlete?.displayName || 'Goalie',
          position: a.athlete?.position?.abbreviation,
          stats: indices.map((idx) => a.stats?.[idx] ?? '—'),
        })),
      });
    }
    return out;
  }

  if (sport === 'baseball') {
    const wanted: Array<{ name: string; title: string; cols: string[] }> = [
      { name: 'batting', title: 'BATTING', cols: ['AB', 'R', 'H', 'RBI', 'BB', 'K'] },
      { name: 'pitching', title: 'PITCHING', cols: ['IP', 'H', 'R', 'ER', 'BB', 'K'] },
    ];
    const out: PlayerBoxScoreGroup[] = [];
    for (const w of wanted) {
      const g = statGroups.find((sg) => sg.name?.toLowerCase() === w.name);
      if (!g?.athletes?.length) continue;
      const { columns, indices } = pickColumns(g.labels ?? [], w.cols);
      const rows = g.athletes.map((a, i) => ({
        id: a.athlete?.id ? String(a.athlete.id) : `${w.name}-${i}`,
        name: a.athlete?.shortName || a.athlete?.displayName || 'Player',
        position: a.athlete?.position?.abbreviation,
        stats: indices.map((idx) => a.stats?.[idx] ?? '—'),
      }));
      if (rows.length > 0) out.push({ title: w.title, columns, rows });
    }
    return out;
  }

  const first = statGroups[0];
  if (!first?.athletes?.length) return [];
  const { columns, indices } = pickColumns(first.labels ?? [], []);
  return [
    {
      title: (first.name || 'BOX SCORE').toUpperCase(),
      columns,
      rows: first.athletes.slice(0, 12).map((a, i) => ({
        id: a.athlete?.id ? String(a.athlete.id) : `pl-${i}`,
        name: a.athlete?.shortName || a.athlete?.displayName || 'Player',
        stats: indices.map((idx) => a.stats?.[idx] ?? '—'),
      })),
    },
  ];
}

function extractPlayerBoxScore(game: NormalizedGame, data: RawSummaryResponse): TeamPlayerBoxScore | undefined {
  if (game.sport === 'soccer') {
    const { away, home } = findBoxTeamPair(game, data.rosters);
    const awayGroups = mapSoccerRosterGroups(away);
    const homeGroups = mapSoccerRosterGroups(home);
    if (awayGroups.length === 0 && homeGroups.length === 0) return undefined;
    return { away: awayGroups, home: homeGroups };
  }

  const { away, home } = findBoxTeamPair(game, data.boxscore?.players);
  const awayGroups = mapTeamPlayerGroups(game.sport, away);
  const homeGroups = mapTeamPlayerGroups(game.sport, home);
  if (awayGroups.length === 0 && homeGroups.length === 0) return undefined;
  return { away: awayGroups, home: homeGroups };
}

function extractWinProbSeries(
  data: RawSummaryResponse,
  scoringPlayIds: Set<string>,
): WinProbPoint[] | undefined {
  const raw = data.winprobability;
  if (!Array.isArray(raw) || raw.length < 2) return undefined;

  const targetMax = 90;
  const step = raw.length > targetMax ? (raw.length - 1) / (targetMax - 1) : 1;
  const keepIndices = new Set<number>([0, raw.length - 1]);

  if (raw.length <= targetMax) {
    for (let i = 0; i < raw.length; i += 1) keepIndices.add(i);
  } else {
    for (let i = 0; i < targetMax; i += 1) {
      keepIndices.add(Math.round(i * step));
    }
    for (let i = 0; i < raw.length; i += 1) {
      const pid = raw[i]?.playId !== undefined ? String(raw[i].playId) : '';
      if (pid && scoringPlayIds.has(pid)) keepIndices.add(i);
    }
  }

  const sorted = Array.from(keepIndices).sort((a, b) => a - b);
  const points: WinProbPoint[] = [];
  for (const idx of sorted) {
    const item = raw[idx];
    if (typeof item?.homeWinPercentage !== 'number' || !Number.isFinite(item.homeWinPercentage)) {
      continue;
    }
    const pct = Math.max(0, Math.min(100, Math.round(item.homeWinPercentage * 1000) / 10));
    const pid = item.playId !== undefined ? String(item.playId) : undefined;
    points.push({
      index: idx,
      homePct: pct,
      playId: pid,
      isScoring: Boolean(pid && scoringPlayIds.has(pid)),
    });
  }

  return points.length >= 2 ? points : undefined;
}

function extractFieldPosition(
  game: NormalizedGame,
  data: RawSummaryResponse,
): FootballFieldPosition | undefined {
  if (game.sport !== 'football' || game.state !== 'in') return undefined;
  const drive = data.drives?.current;
  if (!drive) return undefined;
  const lastPlay = drive.plays?.[drive.plays.length - 1];

  const rawYardsToEz =
    lastPlay?.end?.yardsToEndzone ??
    lastPlay?.start?.yardsToEndzone ??
    (typeof drive.end?.yardLine === 'number' ? 100 - drive.end.yardLine : undefined) ??
    (typeof drive.start?.yardLine === 'number' ? 100 - drive.start.yardLine : undefined);

  if (typeof rawYardsToEz !== 'number' || !Number.isFinite(rawYardsToEz)) return undefined;
  const yardsToEndzone = Math.max(0, Math.min(100, rawYardsToEz));
  const yardLineFromOwn = Math.max(0, Math.min(100, 100 - yardsToEndzone));

  const team = matchTeam(
    game,
    lastPlay?.end?.team?.id ?? lastPlay?.start?.team?.id ?? drive.team?.id,
    drive.team?.abbreviation ?? drive.team?.displayName,
  );
  if (!team.teamAbbr) return undefined;

  const down = lastPlay?.end?.down ?? lastPlay?.start?.down;
  const distance = lastPlay?.end?.distance ?? lastPlay?.start?.distance;
  const firstDownYardLine =
    typeof down === 'number' && down >= 1 && down <= 4 && typeof distance === 'number' && distance > 0
      ? Math.min(100, yardLineFromOwn + distance)
      : undefined;

  return {
    possessionTeamId: team.teamId,
    possessionAbbr: team.teamAbbr,
    possessionColor: team.teamColor,
    yardLineFromOwn,
    firstDownYardLine,
    downDistanceText:
      lastPlay?.end?.downDistanceText ||
      lastPlay?.end?.shortDownDistanceText ||
      game.situation?.downDistance ||
      undefined,
    spotText:
      drive.end?.text ||
      lastPlay?.end?.possessionText ||
      lastPlay?.start?.possessionText ||
      undefined,
    isRedZone: yardsToEndzone <= 20,
  };
}

function extractScoringRun(
  game: NormalizedGame,
  chronologicalPlays: PlayByPlayItem[],
): ScoringRunInfo | undefined {
  if (game.sport !== 'basketball' || game.state !== 'in' || chronologicalPlays.length < 3) {
    return undefined;
  }

  let awayPts = 0;
  let homePts = 0;
  let best: ScoringRunInfo | undefined;
  let bestMargin = 0;

  const startIdx = Math.max(0, chronologicalPlays.length - 40);
  for (let i = chronologicalPlays.length - 1; i >= startIdx; i -= 1) {
    const p = chronologicalPlays[i];
    if (p.scoringPlay) {
      const pts = p.scoreValue ?? 0;
      if (pts > 0) {
        if (p.teamId === game.away.id || p.teamAbbr === game.away.abbr) awayPts += pts;
        else if (p.teamId === game.home.id || p.teamAbbr === game.home.abbr) homePts += pts;
      }
    }

    const awayQualifies = awayPts >= 8 && homePts <= Math.floor(awayPts / 3);
    const homeQualifies = homePts >= 8 && awayPts <= Math.floor(homePts / 3);

    if (awayQualifies && awayPts - homePts > bestMargin) {
      bestMargin = awayPts - homePts;
      best = {
        teamId: game.away.id,
        teamAbbr: game.away.abbr,
        teamColor: game.away.color,
        teamPts: awayPts,
        oppPts: homePts,
        label: `${game.away.abbr} ${awayPts}-${homePts} RUN`,
      };
    } else if (homeQualifies && homePts - awayPts > bestMargin) {
      bestMargin = homePts - awayPts;
      best = {
        teamId: game.home.id,
        teamAbbr: game.home.abbr,
        teamColor: game.home.color,
        teamPts: homePts,
        oppPts: awayPts,
        label: `${game.home.abbr} ${homePts}-${awayPts} RUN`,
      };
    }
  }

  return best;
}

function injurySeverityRank(status: string): number {
  const s = status.toLowerCase();
  if (s.includes('out') || s.includes('ir')) return 0;
  if (s.includes('doubt')) return 1;
  if (s.includes('quest')) return 2;
  if (s.includes('day')) return 3;
  return 4;
}

function mapInjuriesList(group?: RawInjuryTeamGroup): InjuryEntry[] {
  const raw = group?.injuries ?? [];
  const mapped: InjuryEntry[] = raw.map((item) => {
    const status = (item.status || item.type?.description || 'Questionable').trim();
    const detailParts = [
      item.details?.type?.trim(),
      item.details?.detail && item.details.detail !== 'Not Specified' ? item.details.detail.trim() : '',
    ].filter(Boolean);
    return {
      player: item.athlete?.shortName || item.athlete?.displayName || 'Player',
      position: item.athlete?.position?.abbreviation,
      status,
      detail: detailParts.join(' · ') || undefined,
    };
  });
  mapped.sort((a, b) => injurySeverityRank(a.status) - injurySeverityRank(b.status));
  return mapped.slice(0, 8);
}

function extractInjuries(
  game: NormalizedGame,
  data: RawSummaryResponse,
): { away: InjuryEntry[]; home: InjuryEntry[] } | undefined {
  if (!Array.isArray(data.injuries) || data.injuries.length === 0) return undefined;
  const { away, home } = findBoxTeamPair(game, data.injuries);
  const awayList = mapInjuriesList(away);
  const homeList = mapInjuriesList(home);
  if (awayList.length === 0 && homeList.length === 0) return undefined;
  return { away: awayList, home: homeList };
}

function extractLivePatch(
  game: NormalizedGame,
  data: RawSummaryResponse,
  latestPlayText?: string,
): LiveGameSummaryPatch | undefined {
  const comp = data.header?.competitions?.[0];
  if (!comp) return undefined;

  const status = comp.status;
  const rawState = status?.type?.state;
  const state: GameState | undefined =
    rawState === 'pre' || rawState === 'in' || rawState === 'post' ? rawState : undefined;
  if (!state || state === 'pre') return undefined;

  const shortDetail = status?.type?.shortDetail || '';
  const detail = status?.type?.detail || status?.type?.description || '';
  const clock = status?.displayClock ?? '';
  const period = status?.period ?? game.period;

  const competitors = comp.competitors ?? [];
  const homeRaw = competitors.find((c) => c.homeAway === 'home');
  const awayRaw = competitors.find((c) => c.homeAway === 'away');

  return {
    gameId: game.id,
    leagueId: game.leagueId,
    state,
    statusText: formatStatusText(state, game.startTimeMs, shortDetail, detail, period, clock),
    statusDetail: detail || shortDetail || state.toUpperCase(),
    clock,
    period,
    awayScore: awayRaw?.score !== undefined ? String(awayRaw.score) : undefined,
    homeScore: homeRaw?.score !== undefined ? String(homeRaw.score) : undefined,
    lastPlay: latestPlayText,
  };
}

export function buildFallbackPlays(game: NormalizedGame): PlayByPlayItem[] {
  if (game.sport === 'soccer' && game.soccerEvents.length > 0) {
    return [...game.soccerEvents].reverse().map((ev, idx) => {
      const team = matchTeam(game, ev.teamId, ev.teamAbbr);
      const badge =
        ev.type === 'red-card'
          ? 'Red card'
          : ev.type === 'own-goal'
            ? 'Own goal'
            : ev.type === 'penalty'
              ? 'Penalty'
              : 'Goal';
      return {
        id: `fb-soc-${idx}-${ev.minute}`,
        clock: ev.minute,
        text: `${badge} · ${ev.player}`,
        ...team,
        typeText: badge,
        scoringPlay: ev.type !== 'red-card',
      };
    });
  }

  if (game.situation?.lastPlay) {
    return [
      {
        id: `fb-last-${game.id}`,
        clock: game.statusText,
        text: game.situation.lastPlay,
        context: game.situation.downDistance,
        scoringPlay: false,
      },
    ];
  }

  return [];
}

function getRegPeriods(game: NormalizedGame): number {
  if (game.sport === 'hockey') return 3;
  if (game.sport === 'baseball') return 9;
  if (game.sport === 'soccer' || game.leagueId === 'cbb') return 2;
  return 4;
}

function getRegPeriodSeconds(game: NormalizedGame): number {
  if (game.sport === 'football') return 15 * 60;
  if (game.sport === 'hockey') return 20 * 60;
  if (game.sport === 'basketball') {
    if (game.leagueId === 'cbb') return 20 * 60;
    if (game.leagueId === 'nba') return 12 * 60;
    return 10 * 60;
  }
  return 45 * 60;
}

function getPeriodShortLabel(game: NormalizedGame, periodNum: number): string {
  if (game.sport === 'baseball') return `INN ${periodNum}`;
  if (game.sport === 'soccer') return `${periodNum}H`;
  if (game.sport === 'hockey') return periodNum <= 3 ? `P${periodNum}` : periodNum === 4 ? 'OT' : 'SO';
  if (game.leagueId === 'cbb') return periodNum <= 2 ? `H${periodNum}` : periodNum === 3 ? 'OT' : `${periodNum - 2}OT`;
  return periodNum <= 4 ? `Q${periodNum}` : periodNum === 5 ? 'OT' : `${periodNum - 4}OT`;
}

function parseClockSecondsRemaining(clock?: string): number | null {
  if (!clock) return null;
  const m = clock.trim().match(/^(\d+):(\d{2})/);
  if (!m) return null;
  return Number.parseInt(m[1], 10) * 60 + Number.parseInt(m[2], 10);
}

function computeTimelineProgress(
  game: NormalizedGame,
  periodNum: number,
  totalPeriods: number,
  clockDisplay?: string,
  periodType?: string,
): number {
  const safeTotal = Math.max(1, totalPeriods);
  const p = Math.max(1, Math.min(safeTotal, periodNum));
  let frac = 0.5;

  if (game.sport === 'soccer') {
    const minMatch = (clockDisplay ?? '').match(/(\d+)/);
    if (minMatch) {
      const minute = Number.parseInt(minMatch[1], 10);
      return Math.max(1, Math.min(99, (minute / Math.max(90, minute)) * 100));
    }
  } else if (game.sport === 'baseball') {
    frac = /top/i.test(periodType ?? '') ? 0.25 : /bot/i.test(periodType ?? '') ? 0.75 : 0.5;
  } else {
    const rem = parseClockSecondsRemaining(clockDisplay);
    const dur = p > getRegPeriods(game) ? 5 * 60 : getRegPeriodSeconds(game);
    if (rem !== null && dur > 0) {
      frac = Math.max(0, Math.min(1, 1 - rem / dur));
    }
  }

  return Math.max(1, Math.min(99, ((p - 1 + frac) / safeTotal) * 100));
}

function extractScoringTimeline(
  game: NormalizedGame,
  data: RawSummaryResponse,
): { events: ScoringTimelineEvent[]; totalPeriods: number } | undefined {
  const rawScoring: Array<{ raw: RawPlay; fallbackId: string; fallbackTeam?: RawPlayTeam }> = [];

  if (game.sport === 'football') {
    if (Array.isArray(data.scoringPlays) && data.scoringPlays.length > 0) {
      data.scoringPlays.forEach((raw, idx) => rawScoring.push({ raw, fallbackId: `tl-fb-${idx}` }));
    } else {
      const drives: RawDrive[] = [
        ...(data.drives?.previous ?? []),
        ...(data.drives?.current ? [data.drives.current] : []),
      ];
      const seen = new Set<string>();
      drives.forEach((d, dIdx) => {
        (d.plays ?? []).forEach((raw, pIdx) => {
          if (!raw.scoringPlay) return;
          const id = raw.id !== undefined ? String(raw.id) : `tl-drv-${dIdx}-${pIdx}`;
          if (seen.has(id)) return;
          seen.add(id);
          rawScoring.push({ raw, fallbackId: id, fallbackTeam: d.team });
        });
      });
    }
  } else if (game.sport === 'soccer') {
    const ke = (data.keyEvents ?? []).filter(
      (p) => p.scoringPlay || /\b(goal|penalty\s*-\s*scored)\b/i.test(p.type?.text ?? ''),
    );
    ke.forEach((raw, idx) => rawScoring.push({ raw, fallbackId: `tl-soc-${idx}` }));
  } else {
    (data.plays ?? []).forEach((raw, idx) => {
      if (raw.scoringPlay) {
        rawScoring.push({ raw, fallbackId: `tl-arr-${raw.sequenceNumber ?? idx}` });
      }
    });
  }

  if (rawScoring.length === 0) {
    if (game.sport === 'soccer' && game.soccerEvents.length > 0) {
      const goals = game.soccerEvents.filter((ev) => ev.type !== 'red-card');
      if (goals.length === 0) return undefined;
      const totalPeriods = 2;
      const events: ScoringTimelineEvent[] = goals.map((ev, idx) => {
        const minMatch = ev.minute.match(/(\d+)/);
        const minute = minMatch ? Number.parseInt(minMatch[1], 10) : (idx + 1) * 20;
        const p = minute > 45 ? 2 : 1;
        const team = matchTeam(game, ev.teamId, ev.teamAbbr);
        return {
          id: `tl-fb-soc-${idx}-${ev.minute}`,
          period: p,
          periodLabel: `${p}H`,
          clock: ev.minute,
          progressPct: Math.max(2, Math.min(98, (minute / Math.max(90, minute)) * 100)),
          ...team,
          text: `${ev.type === 'penalty' ? 'Penalty' : ev.type === 'own-goal' ? 'Own goal' : 'Goal'} · ${ev.player}`,
        };
      });
      return { events, totalPeriods };
    }
    return undefined;
  }

  const regPeriods = getRegPeriods(game);
  let maxPeriod = regPeriods;
  for (const item of rawScoring) {
    const pn = item.raw.period?.number;
    if (typeof pn === 'number' && pn > maxPeriod) maxPeriod = pn;
  }

  let prevLeader: 'away' | 'home' | 'tie' = 'tie';
  const allEvents: ScoringTimelineEvent[] = [];

  for (const { raw, fallbackId, fallbackTeam } of rawScoring) {
    const text = (raw.text || raw.shortText || '').trim();
    if (!text) continue;
    const periodNum = typeof raw.period?.number === 'number' && raw.period.number > 0 ? raw.period.number : 1;
    const clockDisplay = raw.clock?.displayValue?.trim() ?? '';
    const team = matchTeam(
      game,
      raw.team?.id ?? raw.start?.team?.id ?? raw.teamParticipants?.find((p) => p.type === 'offense')?.id ?? fallbackTeam?.id,
      raw.team?.abbreviation ?? raw.team?.displayName ?? fallbackTeam?.abbreviation ?? fallbackTeam?.displayName,
    );

    const aStr = scoreToString(raw.awayScore);
    const hStr = scoreToString(raw.homeScore);
    let isLeadChange = false;
    if (aStr !== undefined && hStr !== undefined) {
      const aNum = Number.parseFloat(aStr);
      const hNum = Number.parseFloat(hStr);
      if (Number.isFinite(aNum) && Number.isFinite(hNum)) {
        const leader: 'away' | 'home' | 'tie' = aNum > hNum ? 'away' : hNum > aNum ? 'home' : 'tie';
        if (leader !== 'tie' && prevLeader !== 'tie' && leader !== prevLeader) {
          isLeadChange = true;
        }
        prevLeader = leader;
      }
    }

    allEvents.push({
      id: raw.id !== undefined && raw.id !== null ? `tl-${raw.id}` : fallbackId,
      period: periodNum,
      periodLabel: getPeriodShortLabel(game, periodNum),
      clock: formatPlayClock(game, raw.period, clockDisplay),
      progressPct: computeTimelineProgress(game, periodNum, maxPeriod, clockDisplay, raw.period?.type),
      ...team,
      text,
      scoreValue: typeof raw.scoreValue === 'number' && raw.scoreValue > 0 ? raw.scoreValue : undefined,
      awayScore: aStr,
      homeScore: hStr,
      isLeadChange,
    });
  }

  if (allEvents.length === 0) return undefined;

  // Keep timeline readable by thinning dense basketball feeds while preserving key moments
  if (allEvents.length > 34) {
    const keep = new Set<number>([0, allEvents.length - 1]);
    for (let i = 0; i < allEvents.length; i += 1) {
      if (allEvents[i].isLeadChange) keep.add(i);
    }
    const target = 30;
    const step = (allEvents.length - 1) / (target - 1);
    for (let k = 0; k < target; k += 1) {
      if (keep.size >= 34) break;
      keep.add(Math.round(k * step));
    }
    const thinned = Array.from(keep)
      .sort((a, b) => a - b)
      .map((idx) => allEvents[idx]);
    return { events: thinned, totalPeriods: maxPeriod };
  }

  return { events: allEvents, totalPeriods: maxPeriod };
}

function formatShortMonthDay(iso?: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
    .format(new Date(ms))
    .toUpperCase();
}

function readAnyScore(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(Math.round(raw));
  if (typeof raw === 'string') return raw.trim();
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { displayValue?: unknown; value?: unknown };
    if (obj.displayValue !== undefined && obj.displayValue !== null) return String(obj.displayValue);
    if (typeof obj.value === 'number' && Number.isFinite(obj.value)) return String(Math.round(obj.value));
  }
  return '';
}

function mapLastFiveList(teamData?: RawLastFiveTeam): LastFiveEntry[] {
  return (teamData?.events ?? [])
    .slice(0, 5)
    .map((ev, idx) => {
      const resRaw = (ev.gameResult || '').trim().toUpperCase();
      const result: LastFiveEntry['result'] =
        resRaw === 'W' || resRaw === 'L' || resRaw === 'D' || resRaw === 'T' ? resRaw : 'T';
      return {
        id: ev.id ? String(ev.id) : `l5-${idx}`,
        dateLabel: formatShortMonthDay(ev.gameDate),
        atVs: (ev.atVs || 'vs').toUpperCase(),
        opponentAbbr: (ev.opponent?.abbreviation || ev.opponent?.displayName || 'OPP').toUpperCase(),
        score: ev.score || '—',
        result,
      };
    });
}

function extractMatchupPreview(
  game: NormalizedGame,
  data: RawSummaryResponse,
): MatchupPreviewData | undefined {
  const ss = data.seasonseries?.[0];
  const h2hGames: HeadToHeadGame[] = [];

  for (const ev of ss?.events ?? []) {
    const isCompleted =
      ev.status === 'post' || ev.statusType?.state === 'post' || ev.statusType?.completed === true;
    if (!isCompleted) continue;
    const comps = ev.competitors ?? [];
    const away = comps.find((c) => c.homeAway === 'away') ?? comps[1];
    const home = comps.find((c) => c.homeAway === 'home') ?? comps[0];
    if (!away || !home) continue;
    const awayAbbr = (away.team?.abbreviation || 'AWY').toUpperCase();
    const homeAbbr = (home.team?.abbreviation || 'HOM').toUpperCase();
    h2hGames.push({
      id: ev.id ? String(ev.id) : `h2h-${h2hGames.length}`,
      dateLabel: formatShortMonthDay(ev.date),
      awayAbbr,
      awayScore: readAnyScore(away.score),
      homeAbbr,
      homeScore: readAnyScore(home.score),
      winnerAbbr: away.winner ? awayAbbr : home.winner ? homeAbbr : undefined,
    });
    if (h2hGames.length >= 5) break;
  }

  let predictor: MatchupPreviewData['predictor'];
  const rawAwayProj = Number(data.predictor?.awayTeam?.gameProjection);
  const rawHomeProj = Number(data.predictor?.homeTeam?.gameProjection);
  if (Number.isFinite(rawAwayProj) && Number.isFinite(rawHomeProj)) {
    predictor = {
      awayPct: Math.round(rawAwayProj),
      homePct: Math.round(rawHomeProj),
    };
  }

  const pair = findBoxTeamPair(game, data.lastFiveGames);
  const awayL5 = mapLastFiveList(pair.away);
  const homeL5 = mapLastFiveList(pair.home);
  const lastFive = awayL5.length > 0 || homeL5.length > 0 ? { away: awayL5, home: homeL5 } : undefined;

  if (!ss?.summary && h2hGames.length === 0 && !predictor && !lastFive) {
    return undefined;
  }

  return {
    seriesTitle: ss?.title,
    seriesSummary: ss?.summary,
    h2hGames,
    predictor,
    lastFive,
  };
}

function toHttpsUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('http://')) return `https://${trimmed.slice(7)}`;
  if (trimmed.startsWith('https://')) return trimmed;
  return undefined;
}

function extractHighlights(data: RawSummaryResponse): GameHighlightClip[] | undefined {
  const rawVideos = data.videos ?? [];
  if (rawVideos.length === 0) return undefined;
  const clips: GameHighlightClip[] = [];

  for (let i = 0; i < rawVideos.length; i += 1) {
    const v = rawVideos[i];
    const src = v.links?.source;
    const mp4Url = toHttpsUrl(
      src?.HD?.href || src?.full?.href || src?.href || src?.mezzanine?.href,
    );
    if (!mp4Url) continue;
    const headline = (v.headline || '').trim();
    if (!headline) continue;
    clips.push({
      id: v.id !== undefined ? String(v.id) : `clip-${i}`,
      headline,
      description: v.description?.trim() || undefined,
      durationSec: typeof v.duration === 'number' && v.duration > 0 ? Math.round(v.duration) : undefined,
      mp4Url,
      thumbnailUrl: toHttpsUrl(v.thumbnail),
    });
    if (clips.length >= 12) break;
  }

  return clips.length > 0 ? clips : undefined;
}

function parseShooterName(text: string): string | undefined {
  const m = text.match(/^(.+?)\s+(?:makes|misses|Wrist Shot|Snap Shot|Slap Shot|Backhand|Tip-In|Deflected|Wrap-around)/i);
  if (m && m[1]) {
    const name = m[1].trim();
    if (name.length > 0 && name.length <= 36) return name;
  }
  return undefined;
}

function extractShotChart(
  game: NormalizedGame,
  data: RawSummaryResponse,
): ShotChartPoint[] | undefined {
  if (game.sport !== 'basketball' && game.sport !== 'hockey') return undefined;
  const plays = data.plays ?? [];
  if (plays.length === 0) return undefined;

  const points: ShotChartPoint[] = [];
  for (let i = 0; i < plays.length; i += 1) {
    const raw = plays[i];
    const x = raw.coordinate?.x;
    const y = raw.coordinate?.y;
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      Math.abs(x) > 150 ||
      Math.abs(y) > 150
    ) {
      continue;
    }

    const text = (raw.text || raw.shortText || '').trim();
    const typeText = (raw.type?.text || '').toLowerCase();

    if (game.sport === 'basketball') {
      if (/\bfree throw\b/i.test(text)) continue;
      const isShot =
        raw.shootingPlay === true ||
        /\b(jumper|layup|dunk|three point|hook|tip|floating)\b/i.test(text);
      if (!isShot) continue;
      if (x < 0 || x > 50 || y < -5 || y > 47) continue;
    } else {
      const isShot =
        raw.scoringPlay === true ||
        /\b(shot|goal|miss|block)\b/i.test(typeText);
      if (!isShot) continue;
      if (x < -100 || x > 100 || y < -43 || y > 43) continue;
    }

    const matched = matchTeam(game, raw.team?.id, raw.team?.abbreviation ?? raw.team?.displayName);
    const teamSide: 'away' | 'home' = matched.teamId === game.home.id ? 'home' : 'away';
    const periodNum = typeof raw.period?.number === 'number' && raw.period.number > 0 ? raw.period.number : 1;
    const made = raw.scoringPlay === true;
    const pts =
      game.sport === 'hockey'
        ? made
          ? 1
          : 0
        : typeof raw.scoreValue === 'number' && raw.scoreValue > 0
          ? raw.scoreValue
          : /\bthree point\b/i.test(text)
            ? 3
            : 2;

    points.push({
      id: raw.id !== undefined ? `sh-${raw.id}` : `sh-${i}`,
      x,
      y,
      made,
      points: pts,
      period: periodNum,
      periodLabel: getPeriodShortLabel(game, periodNum),
      clock: raw.clock?.displayValue?.trim() ?? '',
      text,
      shooter: parseShooterName(text),
      teamSide,
      teamAbbr: teamSide === 'home' ? game.home.abbr : game.away.abbr,
      teamColor: teamSide === 'home' ? game.home.color : game.away.color,
    });
  }

  return points.length > 0 ? points : undefined;
}

function parseFieldSpotPct(game: NormalizedGame, spotText?: string): number | undefined {
  if (!spotText) return undefined;
  const trimmed = spotText.trim().toUpperCase();
  if (trimmed === '50') return 50;
  const m = trimmed.match(/^([A-Z0-9]+)\s+(\d{1,2})$/);
  if (!m) return undefined;
  const abbr = m[1];
  const yd = Number.parseInt(m[2], 10);
  if (!Number.isFinite(yd) || yd < 0 || yd > 50) return undefined;
  if (abbr === game.away.abbr) return yd;
  if (abbr === game.home.abbr) return 100 - yd;
  return 50;
}

function extractFootballDrives(
  game: NormalizedGame,
  data: RawSummaryResponse,
): FootballDriveItem[] | undefined {
  if (game.sport !== 'football' || !data.drives) return undefined;
  const rawList: Array<{ raw: RawDrive; isCurrent: boolean }> = [];
  for (const d of data.drives.previous ?? []) {
    rawList.push({ raw: d, isCurrent: false });
  }
  if (data.drives.current) {
    rawList.push({ raw: data.drives.current, isCurrent: true });
  }
  if (rawList.length === 0) return undefined;

  const drives: FootballDriveItem[] = [];
  rawList.forEach(({ raw, isCurrent }, idx) => {
    const matched = matchTeam(game, raw.team?.id, raw.team?.abbreviation ?? raw.team?.displayName);
    const teamSide: 'away' | 'home' = matched.teamId === game.home.id ? 'home' : 'away';
    const startText = raw.start?.text?.trim() || '';
    const endText = raw.end?.text?.trim() || '';
    const fallbackStart = teamSide === 'away' ? 25 : 75;
    const startPct = parseFieldSpotPct(game, startText) ?? fallbackStart;
    const yards = typeof raw.yards === 'number' && Number.isFinite(raw.yards) ? raw.yards : 0;
    const derivedEnd = teamSide === 'away' ? startPct + yards : startPct - yards;
    const endPct = Math.max(0, Math.min(100, parseFieldSpotPct(game, endText) ?? derivedEnd));
    const periodNum = raw.start?.period?.number ?? raw.plays?.[0]?.period?.number ?? 1;
    const resultCode = (raw.result || raw.shortDisplayResult || (isCurrent ? 'IN PROG' : '')).trim().toUpperCase();
    const displayResult = (raw.displayResult || raw.shortDisplayResult || resultCode || (isCurrent ? 'IN PROGRESS' : 'DRIVE')).trim();

    const rawPlays = (raw.plays ?? []).slice(-20);
    const plays: PlayByPlayItem[] = rawPlays.map((p, pIdx) => ({
      id: p.id !== undefined ? `drv-${idx}-${p.id}` : `drv-${idx}-p-${pIdx}`,
      clock: formatPlayClock(game, p.period, p.clock?.displayValue?.trim() ?? ''),
      text: (p.text || p.shortText || '').trim(),
      teamId: matched.teamId,
      teamAbbr: teamSide === 'home' ? game.home.abbr : game.away.abbr,
      teamColor: teamSide === 'home' ? game.home.color : game.away.color,
      typeText: p.type?.text,
      scoringPlay: Boolean(p.scoringPlay),
      scoreValue: typeof p.scoreValue === 'number' ? p.scoreValue : undefined,
      awayScore: scoreToString(p.awayScore),
      homeScore: scoreToString(p.homeScore),
    }));

    drives.push({
      id: raw.id ? String(raw.id) : `drive-${idx + 1}`,
      number: idx + 1,
      teamId: matched.teamId,
      teamAbbr: teamSide === 'home' ? game.home.abbr : game.away.abbr,
      teamColor: teamSide === 'home' ? game.home.color : game.away.color,
      teamSide,
      result: resultCode || (isCurrent ? 'IN PROG' : 'END'),
      displayResult,
      isScore: Boolean(raw.isScore),
      isCurrent,
      playsCount: typeof raw.offensivePlays === 'number' ? raw.offensivePlays : (raw.plays?.length ?? 0),
      yards,
      timeElapsed: raw.timeElapsed?.displayValue?.trim() || '',
      periodLabel: getPeriodShortLabel(game, periodNum),
      startClock: raw.start?.clock?.displayValue?.trim() || '',
      startText: startText || '—',
      endText: endText || '—',
      startPct,
      endPct,
      plays,
    });
  });

  return drives.length > 0 ? drives : undefined;
}

function parseAmericanImpliedProb(rawOdds?: string | number): number | null {
  if (rawOdds === undefined || rawOdds === null) return null;
  const n = typeof rawOdds === 'number' ? rawOdds : Number.parseFloat(String(rawOdds).replace(/[+]/g, ''));
  if (!Number.isFinite(n) || n === 0) return null;
  if (n > 0) return 100 / (n + 100);
  const abs = Math.abs(n);
  return abs / (abs + 100);
}

function formatMoveLabel(openRaw?: string, closeRaw?: string): string | undefined {
  if (!openRaw || !closeRaw) return undefined;
  const cleanNum = (s: string) => Number.parseFloat(s.replace(/^[ou]/i, '').replace(/[+]/g, ''));
  const o = cleanNum(openRaw);
  const c = cleanNum(closeRaw);
  if (!Number.isFinite(o) || !Number.isFinite(c)) return undefined;
  const diff = c - o;
  if (Math.abs(diff) < 0.05) return 'HOLD';
  return `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(diff % 1 === 0 ? 0 : 1)}`;
}

function formatSignedLine(raw?: string): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  return s || undefined;
}

function formatMlString(raw?: string | number): string | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw > 0 ? `+${Math.round(raw)}` : String(Math.round(raw));
  }
  const s = String(raw).trim();
  return s || undefined;
}

function extractBettingEdge(
  game: NormalizedGame,
  data: RawSummaryResponse,
  matchupPreview?: MatchupPreviewData,
): BettingEdgeData | undefined {
  const list = data.pickcenter ?? [];
  const pc =
    list.find((item) => item.provider?.name?.toLowerCase().includes('draftkings')) ?? list[0];

  const atsList = data.againstTheSpread ?? [];
  const findAts = (teamId: string, abbr: string): string | undefined => {
    const entry = atsList.find(
      (a) =>
        (teamId && a.team?.id === teamId) ||
        (abbr && a.team?.abbreviation?.toUpperCase() === abbr.toUpperCase()),
    );
    const rec = entry?.records?.[0];
    return (rec?.summary || rec?.displayValue || '').trim() || undefined;
  };
  const awayAtsRecord = findAts(game.away.id, game.away.abbr);
  const homeAtsRecord = findAts(game.home.id, game.home.abbr);

  if (!pc && !awayAtsRecord && !homeAtsRecord) return undefined;

  const openSpreadHome = formatSignedLine(pc?.pointSpread?.home?.open?.line);
  const closeSpreadHome = formatSignedLine(pc?.pointSpread?.home?.close?.line);
  const openSpread = openSpreadHome ? `${game.home.abbr} ${openSpreadHome}` : undefined;
  const currentSpread = closeSpreadHome
    ? `${game.home.abbr} ${closeSpreadHome}`
    : pc?.details?.trim() || undefined;

  const cleanTotal = (s?: string) => (s ? s.replace(/^[ou]/i, '').trim() : undefined);
  const openTotal = cleanTotal(pc?.total?.over?.open?.line);
  const currentTotal =
    cleanTotal(pc?.total?.over?.close?.line) ??
    (typeof pc?.overUnder === 'number' ? String(pc.overUnder) : undefined);

  const openAwayML = formatMlString(pc?.moneyline?.away?.open?.odds);
  const currentAwayML = formatMlString(
    pc?.moneyline?.away?.close?.odds ?? pc?.awayTeamOdds?.moneyLine,
  );
  const openHomeML = formatMlString(pc?.moneyline?.home?.open?.odds);
  const currentHomeML = formatMlString(
    pc?.moneyline?.home?.close?.odds ?? pc?.homeTeamOdds?.moneyLine,
  );

  const rawAwayP = parseAmericanImpliedProb(currentAwayML);
  const rawHomeP = parseAmericanImpliedProb(currentHomeML);
  let awayImpliedPct: number | undefined;
  let homeImpliedPct: number | undefined;
  if (rawAwayP !== null && rawHomeP !== null && rawAwayP + rawHomeP > 0) {
    awayImpliedPct = Math.round((rawAwayP / (rawAwayP + rawHomeP)) * 100);
    homeImpliedPct = 100 - awayImpliedPct;
  }

  const modelAwayPct =
    game.state === 'in' && game.winProb ? game.winProb.awayPct : matchupPreview?.predictor?.awayPct;
  const modelHomePct =
    game.state === 'in' && game.winProb ? game.winProb.homePct : matchupPreview?.predictor?.homePct;

  let edgeSide: 'away' | 'home' | undefined;
  let edgeTeamAbbr: string | undefined;
  let edgePct: number | undefined;
  if (
    typeof awayImpliedPct === 'number' &&
    typeof homeImpliedPct === 'number' &&
    typeof modelAwayPct === 'number' &&
    typeof modelHomePct === 'number'
  ) {
    const awayDiff = modelAwayPct - awayImpliedPct;
    const homeDiff = modelHomePct - homeImpliedPct;
    if (awayDiff >= 3 && awayDiff >= homeDiff) {
      edgeSide = 'away';
      edgeTeamAbbr = game.away.abbr;
      edgePct = Math.round(awayDiff);
    } else if (homeDiff >= 3) {
      edgeSide = 'home';
      edgeTeamAbbr = game.home.abbr;
      edgePct = Math.round(homeDiff);
    }
  }

  return {
    provider: pc?.provider?.name || 'DraftKings',
    openSpread,
    currentSpread,
    spreadMove: formatMoveLabel(openSpreadHome, closeSpreadHome),
    openTotal,
    currentTotal,
    totalMove: formatMoveLabel(openTotal, currentTotal),
    openAwayML,
    currentAwayML,
    openHomeML,
    currentHomeML,
    awayImpliedPct,
    homeImpliedPct,
    modelAwayPct,
    modelHomePct,
    edgeSide,
    edgeTeamAbbr,
    edgePct,
    awayAtsRecord,
    homeAtsRecord,
  };
}

function extractMetarInfo(
  game: NormalizedGame,
  data: RawSummaryResponse,
): GameMetarInfo | undefined {
  const gi = data.gameInfo;
  const v = gi?.venue;
  const w = gi?.weather;
  const officials = (gi?.officials ?? [])
    .map((o) => (o.displayName || o.fullName || '').trim())
    .filter(Boolean);
  const leadOfficial = officials[0];
  const tempF =
    typeof w?.temperature === 'number' && Number.isFinite(w.temperature)
      ? Math.round(w.temperature)
      : game.venue?.weatherTempF;
  const condition = (w?.displayValue || game.venue?.weatherDesc || '').trim() || undefined;
  const windMph = typeof w?.gust === 'number' && w.gust > 0 ? Math.round(w.gust) : undefined;
  const precipPct =
    typeof w?.precipitation === 'number' && w.precipitation > 0
      ? Math.round(w.precipitation)
      : undefined;
  const attendance =
    typeof gi?.attendance === 'number' && gi.attendance > 0
      ? gi.attendance
      : game.venue?.attendance;
  const isIndoor =
    typeof v?.indoor === 'boolean' ? v.indoor : game.venue?.indoor;
  const isGrass =
    typeof v?.grass === 'boolean' ? v.grass : game.venue?.grass;

  let surface: string | undefined;
  if (game.sport === 'hockey') surface = 'ICE';
  else if (game.sport === 'basketball') surface = 'HARDWOOD';
  else if (isGrass === true) surface = 'GRASS';
  else if (isGrass === false && (game.sport === 'football' || game.sport === 'soccer')) surface = 'TURF';
  else if (isIndoor === true) surface = 'INDOOR';
  else if (isIndoor === false) surface = 'OUTDOOR';

  const venueName = (v?.fullName || game.venue?.name || '').trim();
  const hasWeather = tempF !== undefined || Boolean(condition) || windMph !== undefined;
  if (!venueName && !hasWeather && !attendance && !leadOfficial && !surface) {
    return undefined;
  }

  const prefix = isIndoor === true && !hasWeather ? 'ENV //' : 'METAR //';
  const parts: string[] = [];
  if (venueName) parts.push(venueName.toUpperCase());
  if (tempF !== undefined) {
    parts.push(`${tempF}°F${condition ? ` ${condition.toUpperCase()}` : ''}`);
  } else if (condition) {
    parts.push(condition.toUpperCase());
  }
  if (windMph !== undefined) parts.push(`GUST ${windMph}MPH`);
  if (precipPct !== undefined && precipPct >= 15) parts.push(`PRECIP ${precipPct}%`);
  if (surface) parts.push(surface);
  if (attendance) parts.push(`ATT ${attendance.toLocaleString()}`);
  if (leadOfficial) parts.push(`REF ${leadOfficial.toUpperCase()}`);

  return {
    rawCode: `${prefix} ${parts.join(' · ')}`,
    tempF,
    condition,
    windMph,
    precipPct,
    surface,
    attendance,
    leadOfficial,
    officials,
  };
}

export async function fetchGamePlayByPlay(
  game: NormalizedGame,
  timeoutMs = 8_000,
): Promise<GamePlayByPlayData> {
  const eventId = resolveEspnEventId(game);
  if (!eventId) {
    return {
      plays: buildFallbackPlays(game),
      fetchedAt: Date.now(),
    };
  }

  const baseEndpoint = LEAGUE_BY_ID[game.leagueId].endpoint;
  const summaryUrl = `${baseEndpoint.replace(/\/scoreboard$/, '/summary')}?event=${encodeURIComponent(eventId)}`;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(summaryUrl, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = (await response.json()) as RawSummaryResponse;

    let plays: PlayByPlayItem[] = [];
    let driveSummary: string | undefined;
    let scoringPlayIds = new Set<string>();
    let scoringRun: ScoringRunInfo | undefined;

    if (game.state !== 'pre') {
      if (game.sport === 'football' && data.drives) {
        const fb = extractFootballPlays(game, data);
        plays = fb.plays;
        driveSummary = fb.driveSummary;
        scoringPlayIds = fb.scoringPlayIds;
      } else if (game.sport === 'soccer') {
        const soc = extractSoccerPlays(game, data);
        plays = soc.plays;
        scoringPlayIds = soc.scoringPlayIds;
      } else {
        const arr = extractArrayPlays(game, data);
        plays = arr.plays;
        scoringPlayIds = arr.scoringPlayIds;
        scoringRun = extractScoringRun(game, arr.chronological);
      }

      if (plays.length === 0) {
        plays = buildFallbackPlays(game);
      }
    }

    const teamStats = extractTeamStats(game, data);
    const playerBoxScore = game.state !== 'pre' ? extractPlayerBoxScore(game, data) : undefined;
    const winProbSeries = game.state !== 'pre' ? extractWinProbSeries(data, scoringPlayIds) : undefined;
    const fieldPosition = extractFieldPosition(game, data);
    const injuries = extractInjuries(game, data);
    const timeline = game.state !== 'pre' ? extractScoringTimeline(game, data) : undefined;
    const matchupPreview = extractMatchupPreview(game, data);
    const highlights = game.state !== 'pre' ? extractHighlights(data) : undefined;
    const shotChart = game.state !== 'pre' ? extractShotChart(game, data) : undefined;
    const drives = game.state !== 'pre' ? extractFootballDrives(game, data) : undefined;
    const bettingEdge = extractBettingEdge(game, data, matchupPreview);
    const metar = extractMetarInfo(game, data);
    const livePatch = game.state !== 'pre' ? extractLivePatch(game, data, plays[0]?.text) : undefined;

    return {
      plays,
      driveSummary,
      fetchedAt: Date.now(),
      livePatch,
      teamStats,
      playerBoxScore,
      winProbSeries,
      fieldPosition,
      scoringRun,
      injuries,
      scoringTimeline: timeline?.events,
      totalPeriods: timeline?.totalPeriods,
      matchupPreview,
      highlights,
      shotChart,
      drives,
      bettingEdge,
      metar,
    };
  } finally {
    window.clearTimeout(timer);
  }
}
