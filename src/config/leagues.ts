import type { LeagueConfig, LeagueId } from '../types/sports';

export const LEAGUES: LeagueConfig[] = [
  {
    id: 'nfl',
    label: 'NFL',
    fidsCode: 'NFL',
    sport: 'football',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
    priority: 1,
  },
  {
    id: 'cfb',
    label: 'NCAAF',
    fidsCode: 'CFB',
    sport: 'football',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard',
    priority: 2,
  },
  {
    id: 'nba',
    label: 'NBA',
    fidsCode: 'NBA',
    sport: 'basketball',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
    priority: 3,
  },
  {
    id: 'wnba',
    label: 'WNBA',
    fidsCode: 'WNBA',
    sport: 'basketball',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/basketball/wnba/scoreboard',
    priority: 4,
  },
  {
    id: 'cbb',
    label: 'NCAAB',
    fidsCode: 'CBB',
    sport: 'basketball',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard',
    priority: 5,
  },
  {
    id: 'wcbb',
    label: 'WCBB',
    fidsCode: 'WCBB',
    sport: 'basketball',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/basketball/womens-college-basketball/scoreboard',
    priority: 6,
  },
  {
    id: 'nhl',
    label: 'NHL',
    fidsCode: 'NHL',
    sport: 'hockey',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard',
    priority: 7,
  },
  {
    id: 'mlb',
    label: 'MLB',
    fidsCode: 'MLB',
    sport: 'baseball',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/scoreboard',
    priority: 8,
  },
  {
    id: 'epl',
    label: 'Premier League',
    fidsCode: 'EPL',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
    priority: 9,
  },
  {
    id: 'laliga',
    label: 'La Liga',
    fidsCode: 'LIGA',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard',
    priority: 10,
  },
  {
    id: 'seriea',
    label: 'Serie A',
    fidsCode: 'SERIE A',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard',
    priority: 11,
  },
  {
    id: 'bundesliga',
    label: 'Bundesliga',
    fidsCode: 'BUND',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ger.1/scoreboard',
    priority: 12,
  },
  {
    id: 'mls',
    label: 'MLS',
    fidsCode: 'MLS',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/usa.1/scoreboard',
    priority: 13,
  },
  {
    id: 'ucl',
    label: 'Champions League',
    fidsCode: 'UCL',
    sport: 'soccer',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard',
    priority: 14,
  },
  {
    id: 'pga',
    label: 'PGA Tour',
    fidsCode: 'PGA',
    sport: 'golf',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/golf/pga/scoreboard',
    priority: 15,
  },
  {
    id: 'atp',
    label: 'ATP Tennis',
    fidsCode: 'ATP',
    sport: 'tennis',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/tennis/atp/scoreboard',
    priority: 16,
  },
  {
    id: 'wta',
    label: 'WTA Tennis',
    fidsCode: 'WTA',
    sport: 'tennis',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/tennis/wta/scoreboard',
    priority: 17,
  },
  {
    id: 'ufc',
    label: 'UFC / MMA',
    fidsCode: 'UFC',
    sport: 'combat',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/mma/ufc/scoreboard',
    priority: 18,
  },
  {
    id: 'f1',
    label: 'Formula 1',
    fidsCode: 'F1',
    sport: 'racing',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard',
    priority: 19,
  },
  {
    id: 'nascar',
    label: 'NASCAR',
    fidsCode: 'NASCAR',
    sport: 'racing',
    endpoint: 'https://site.api.espn.com/apis/site/v2/sports/racing/nascar-premier/scoreboard',
    priority: 20,
  },
];

export const ALL_LEAGUE_IDS: LeagueId[] = LEAGUES.map((l) => l.id);

export const LEAGUE_BY_ID: Record<LeagueId, LeagueConfig> = LEAGUES.reduce(
  (acc, league) => {
    acc[league.id] = league;
    return acc;
  },
  {} as Record<LeagueId, LeagueConfig>,
);

export function isLeagueId(value: string): value is LeagueId {
  return value in LEAGUE_BY_ID;
}
