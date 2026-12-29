export type LeagueId =
  | 'nfl'
  | 'cfb'
  | 'nba'
  | 'wnba'
  | 'cbb'
  | 'wcbb'
  | 'mlb'
  | 'nhl'
  | 'epl'
  | 'laliga'
  | 'seriea'
  | 'bundesliga'
  | 'mls'
  | 'ucl'
  | 'pga'
  | 'atp'
  | 'wta'
  | 'ufc'
  | 'f1'
  | 'nascar';

export type SportKind =
  | 'football'
  | 'basketball'
  | 'baseball'
  | 'hockey'
  | 'soccer'
  | 'golf'
  | 'tennis'
  | 'combat'
  | 'racing';

export type GameState = 'pre' | 'in' | 'post';

export type BoardFilter = 'all' | 'favorites' | LeagueId;

export type BoardDensity = 'standard' | 'compact';

export type DateOffset = -1 | 0 | 1;

export interface LeagueConfig {
  id: LeagueId;
  label: string;
  fidsCode: string;
  sport: SportKind;
  endpoint: string;
  priority: number;
}

export interface FavoriteTeam {
  key: string;
  leagueId: LeagueId;
  abbr: string;
  name: string;
}

export interface StatItem {
  label: string;
  value: string;
}

export interface LeaderItem {
  category: string;
  athlete: string;
  athleteId?: string;
  value: string;
}

export interface TeamInfo {
  id: string;
  abbr: string;
  shortName: string;
  displayName: string;
  score: string;
  winner?: boolean;
  rank?: number;
  record?: string;
  homeRecord?: string;
  roadRecord?: string;
  confRecord?: string;
  logo?: string;
  color?: string;
  alternateColor?: string;
  linescores: string[];
  hits?: number;
  errors?: number;
  stats: StatItem[];
  leaders: LeaderItem[];
}

export interface MatchEvent {
  minute: string;
  type: 'goal' | 'own-goal' | 'penalty' | 'red-card';
  player: string;
  teamId: string;
  teamAbbr: string;
}

export interface GameSituation {
  possessionTeamId?: string;
  downDistance?: string;
  isRedZone?: boolean;
  lastPlay?: string;
  // Baseball live state
  balls?: number;
  strikes?: number;
  outs?: number;
  onFirst?: boolean;
  onSecond?: boolean;
  onThird?: boolean;
  batter?: string;
  pitcher?: string;
  // Hockey / general live state
  powerPlay?: boolean;
  powerPlayTeamId?: string;
  shotText?: string;
}

export interface GameVenue {
  name: string;
  location: string;
  attendance?: number;
  indoor?: boolean;
  grass?: boolean;
  weatherTempF?: number;
  weatherDesc?: string;
}

export interface LeaderboardEntry {
  pos: string;
  athleteId?: string;
  name: string;
  shortName: string;
  abbr: string;
  flag?: string;
  score: string;
  thru?: string;
  rounds?: string[];
}

export interface DraftKingsLine {
  details: string;
  spread?: string;
  overUnder?: string;
  awayML?: string;
  homeML?: string;
  lockedAt?: number;
  source: 'open' | 'start';
}

export interface WinProbability {
  awayPct: number;
  homePct: number;
}

export interface NormalizedGame {
  id: string;
  espnEventId?: string;
  leagueId: LeagueId;
  leagueCode: string;
  sport: SportKind;
  startTimeIso: string;
  startTimeMs: number;
  state: GameState;
  statusText: string;
  statusDetail: string;
  clock: string;
  period: number;
  neutralSite: boolean;
  away: TeamInfo;
  home: TeamInfo;
  broadcasts: string[];
  note: string;
  headline: string;
  odds: string;
  dkLine: DraftKingsLine | null;
  winProb: WinProbability | null;
  situation: GameSituation | null;
  venue: GameVenue | null;
  soccerEvents: MatchEvent[];
  leaderboard?: LeaderboardEntry[];
}

export interface ScoreDelta {
  awayChanged: boolean;
  homeChanged: boolean;
  prevAwayScore?: string;
  prevHomeScore?: string;
  eventLabel?: string;
  wentLive: boolean;
  triggeredAt: number;
}

export interface LeagueCacheEntry {
  leagueId: LeagueId;
  games: NormalizedGame[];
  fetchedAt: number;
}

export interface LeagueError {
  leagueId: LeagueId;
  message: string;
  usingCache: boolean;
}

export type PollSpeedOption = 5 | 10 | 15 | 30 | 60;

export interface PlayByPlayItem {
  id: string;
  clock: string;
  text: string;
  teamId?: string;
  teamAbbr?: string;
  teamColor?: string;
  typeText?: string;
  context?: string;
  scoringPlay: boolean;
  scoreValue?: number;
  awayScore?: string;
  homeScore?: string;
}

export interface LiveGameSummaryPatch {
  gameId: string;
  leagueId: LeagueId;
  state?: GameState;
  statusText?: string;
  statusDetail?: string;
  clock?: string;
  period?: number;
  awayScore?: string;
  homeScore?: string;
  lastPlay?: string;
}

export interface TeamStatComparison {
  name: string;
  label: string;
  awayValue: string;
  homeValue: string;
  awayNum?: number;
  homeNum?: number;
  lowerIsBetter?: boolean;
}

export interface PlayerBoxScoreRow {
  id: string;
  name: string;
  position?: string;
  jersey?: string;
  starter?: boolean;
  subStatus?: string;
  stats: string[];
}

export interface PlayerBoxScoreGroup {
  title: string;
  columns: string[];
  rows: PlayerBoxScoreRow[];
  dnpNames?: string[];
}

export interface TeamPlayerBoxScore {
  away: PlayerBoxScoreGroup[];
  home: PlayerBoxScoreGroup[];
}

export interface WinProbPoint {
  index: number;
  homePct: number;
  playId?: string;
  isScoring?: boolean;
}

export interface FootballFieldPosition {
  possessionTeamId?: string;
  possessionAbbr: string;
  possessionColor?: string;
  yardLineFromOwn: number;
  firstDownYardLine?: number;
  downDistanceText?: string;
  spotText?: string;
  isRedZone: boolean;
}

export interface ScoringRunInfo {
  teamId?: string;
  teamAbbr: string;
  teamColor?: string;
  teamPts: number;
  oppPts: number;
  label: string;
}

export interface InjuryEntry {
  player: string;
  position?: string;
  status: string;
  detail?: string;
}

export interface GameHeatInfo {
  score: number;
  tier: 'classic' | 'hot' | 'upset';
  label: string;
  reasons: string[];
}

export interface BoardPreset {
  id: string;
  name: string;
  builtIn?: boolean;
  visibleLeagues: LeagueId[];
  activeFilter: BoardFilter;
  liveOnly: boolean;
  density: BoardDensity;
  pollSeconds: PollSpeedOption;
  autoPage: boolean;
  themeAccent: ThemeAccent;
  noSpoiler: boolean;
  broadcastFilter?: string;
}

export interface ScoringTimelineEvent {
  id: string;
  period: number;
  periodLabel: string;
  clock: string;
  progressPct: number;
  teamId?: string;
  teamAbbr?: string;
  teamColor?: string;
  text: string;
  scoreValue?: number;
  awayScore?: string;
  homeScore?: string;
  isLeadChange?: boolean;
}

export interface HeadToHeadGame {
  id: string;
  dateLabel: string;
  awayAbbr: string;
  awayScore: string;
  homeAbbr: string;
  homeScore: string;
  winnerAbbr?: string;
}

export interface LastFiveEntry {
  id: string;
  dateLabel: string;
  atVs: string;
  opponentAbbr: string;
  score: string;
  result: 'W' | 'L' | 'D' | 'T';
}

export interface MatchupPreviewData {
  seriesTitle?: string;
  seriesSummary?: string;
  h2hGames: HeadToHeadGame[];
  predictor?: { awayPct: number; homePct: number };
  lastFive?: { away: LastFiveEntry[]; home: LastFiveEntry[] };
}

export interface GameHighlightClip {
  id: string;
  headline: string;
  description?: string;
  durationSec?: number;
  mp4Url: string;
  thumbnailUrl?: string;
}

export interface ShotChartPoint {
  id: string;
  x: number;
  y: number;
  made: boolean;
  points: number;
  period: number;
  periodLabel: string;
  clock: string;
  text: string;
  shooter?: string;
  teamSide: 'away' | 'home';
  teamAbbr: string;
  teamColor?: string;
}

export interface FootballDriveItem {
  id: string;
  number: number;
  teamId?: string;
  teamAbbr: string;
  teamColor?: string;
  teamSide: 'away' | 'home';
  result: string;
  displayResult: string;
  isScore: boolean;
  isCurrent?: boolean;
  playsCount: number;
  yards: number;
  timeElapsed: string;
  periodLabel: string;
  startClock: string;
  startText: string;
  endText: string;
  startPct: number;
  endPct: number;
  plays: PlayByPlayItem[];
}

export interface BettingEdgeData {
  provider: string;
  openSpread?: string;
  currentSpread?: string;
  spreadMove?: string;
  openTotal?: string;
  currentTotal?: string;
  totalMove?: string;
  openAwayML?: string;
  currentAwayML?: string;
  openHomeML?: string;
  currentHomeML?: string;
  awayImpliedPct?: number;
  homeImpliedPct?: number;
  modelAwayPct?: number;
  modelHomePct?: number;
  edgeSide?: 'away' | 'home';
  edgeTeamAbbr?: string;
  edgePct?: number;
  awayAtsRecord?: string;
  homeAtsRecord?: string;
}

export interface GameMetarInfo {
  rawCode: string;
  tempF?: number;
  condition?: string;
  windMph?: number;
  precipPct?: number;
  surface?: string;
  attendance?: number;
  leadOfficial?: string;
  officials: string[];
}

export interface FavoritePlayer {
  key: string;
  id: string;
  leagueId: LeagueId;
  name: string;
  teamAbbr?: string;
  position?: string;
  headshot?: string;
}

export interface PlayerSelectionTarget {
  leagueId: LeagueId;
  athleteId: string;
  name: string;
  teamAbbr?: string;
  teamColor?: string;
  position?: string;
  jersey?: string;
}

export interface PlayerGameLogRow {
  eventId: string;
  dateLabel?: string;
  opponent?: string;
  result?: string;
  stats: string[];
}

export interface PlayerProfileData {
  id: string;
  leagueId: LeagueId;
  displayName: string;
  shortName: string;
  jersey?: string;
  position?: string;
  teamName?: string;
  teamAbbr?: string;
  teamLogo?: string;
  teamColor?: string;
  headshot?: string;
  heightWeight?: string;
  age?: number;
  experience?: string;
  statusText?: string;
  seasonLabels: string[];
  seasonStats: string[];
  logLabels: string[];
  gameLogs: PlayerGameLogRow[];
  noteText?: string;
}

export interface StarWatchBadge {
  id: string;
  label: string;
  kind: 'pinned' | 'milestone';
  athleteId?: string;
  athleteName: string;
}

export interface GamePlayByPlayData {
  plays: PlayByPlayItem[];
  driveSummary?: string;
  fetchedAt: number;
  livePatch?: LiveGameSummaryPatch;
  teamStats?: TeamStatComparison[];
  playerBoxScore?: TeamPlayerBoxScore;
  winProbSeries?: WinProbPoint[];
  fieldPosition?: FootballFieldPosition;
  scoringRun?: ScoringRunInfo;
  injuries?: { away: InjuryEntry[]; home: InjuryEntry[] };
  scoringTimeline?: ScoringTimelineEvent[];
  totalPeriods?: number;
  matchupPreview?: MatchupPreviewData;
  highlights?: GameHighlightClip[];
  shotChart?: ShotChartPoint[];
  drives?: FootballDriveItem[];
  bettingEdge?: BettingEdgeData;
  metar?: GameMetarInfo;
}

export type PickKind = 'away-spread' | 'home-spread' | 'over' | 'under' | 'away-ml' | 'home-ml';

export interface UserPick {
  id: string;
  gameId: string;
  leagueId: LeagueId;
  matchup: string;
  kind: PickKind;
  selectionLabel: string;
  lineValue?: number;
  odds?: string;
  createdAt: number;
}

export interface LeagueTeamDirectoryItem {
  id: string;
  leagueId: LeagueId;
  abbr: string;
  displayName: string;
  shortName: string;
  logo?: string;
  color?: string;
}

export interface TeamScheduleGame {
  id: string;
  dateIso: string;
  state: GameState;
  opponentAbbr: string;
  opponentName: string;
  opponentLogo?: string;
  isHome: boolean;
  scoreText: string;
  result?: 'W' | 'L' | 'T';
  statusText: string;
  broadcasts: string[];
}

export interface TeamProfileData {
  teamId: string;
  leagueId: LeagueId;
  abbr: string;
  displayName: string;
  logo?: string;
  color?: string;
  recordSummary: string;
  standingSummary: string;
  form: Array<'W' | 'L' | 'T'>;
  lastGames: TeamScheduleGame[];
  nextGames: TeamScheduleGame[];
}

export interface TeamSelectionTarget {
  leagueId: LeagueId;
  teamId?: string;
  abbr: string;
  displayName: string;
  logo?: string;
  color?: string;
}

export type ThemeAccent = 'amber' | 'green' | 'ice' | 'oled';

export interface PersistedPrefs {
  favoriteTeams: FavoriteTeam[];
  favoritePlayers: FavoritePlayer[];
  visibleLeagues: LeagueId[];
  activeFilter: BoardFilter;
  density: BoardDensity;
  autoHideEmptyLeagues: boolean;
  liveOnly: boolean;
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
  noSpoiler: boolean;
  picks: UserPick[];
  customPresets: BoardPreset[];
}

export function makeFavoriteKey(leagueId: LeagueId, abbr: string): string {
  return `${leagueId}:${abbr.trim().toUpperCase()}`;
}

export function makeFavoritePlayerKey(leagueId: LeagueId, athleteId: string): string {
  return `${leagueId}:${athleteId.trim()}`;
}
