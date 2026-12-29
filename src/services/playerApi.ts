import { LEAGUE_BY_ID } from '../config/leagues';
import type { PlayerGameLogRow, PlayerProfileData, PlayerSelectionTarget } from '../types/sports';

const PLAYER_TTL_MS = 5 * 60_000;
const playerCache = new Map<string, { data: PlayerProfileData; fetchedAt: number }>();

function deriveSportLeaguePath(leagueId: PlayerSelectionTarget['leagueId']): string {
  const endpoint = LEAGUE_BY_ID[leagueId].endpoint;
  const match = endpoint.match(/\/sports\/(.+?)\/scoreboard$/);
  return match ? match[1] : 'basketball/nba';
}

interface RawAthleteResponse {
  athlete?: {
    id?: string;
    displayName?: string;
    shortName?: string;
    jersey?: string;
    displayHeight?: string;
    displayWeight?: string;
    age?: number;
    experience?: { years?: number; displayValue?: string };
    position?: { abbreviation?: string; name?: string };
    headshot?: { href?: string };
    status?: { name?: string; type?: string };
    team?: {
      displayName?: string;
      abbreviation?: string;
      color?: string;
      logos?: Array<{ href?: string }>;
    };
  };
}

interface RawOverviewResponse {
  statistics?: {
    labels?: string[];
    splits?: Array<{ displayName?: string; stats?: string[] }>;
    stats?: string[];
  };
  gameLog?: {
    statistics?: Array<{
      labels?: string[];
      events?: Array<{
        eventId?: string;
        stats?: string[];
      }>;
    }>;
    events?: Record<
      string,
      {
        gameDate?: string;
        opponent?: { abbreviation?: string };
        atVs?: string;
        score?: string;
        gameResult?: string;
      }
    >;
  };
  rotowire?: {
    headline?: string;
    shortDescription?: string;
  };
  news?: Array<{ headline?: string }>;
}

function formatDate(iso?: string): string | undefined {
  if (!iso) return undefined;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return undefined;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
    .format(new Date(ms))
    .toUpperCase();
}

export async function fetchPlayerProfile(
  target: PlayerSelectionTarget,
): Promise<PlayerProfileData> {
  const cacheKey = `${target.leagueId}:${target.athleteId}`;
  const cached = playerCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < PLAYER_TTL_MS) {
    return cached.data;
  }

  const path = deriveSportLeaguePath(target.leagueId);
  const baseUrl = `https://site.web.api.espn.com/apis/common/v3/sports/${path}/athletes/${encodeURIComponent(target.athleteId)}`;

  const [athRes, ovRes] = await Promise.allSettled([
    fetch(baseUrl, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RawAthleteResponse>;
    }),
    fetch(`${baseUrl}/overview`, { cache: 'no-store' }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RawOverviewResponse>;
    }),
  ]);

  const ath = athRes.status === 'fulfilled' ? athRes.value.athlete : undefined;
  const ov = ovRes.status === 'fulfilled' ? ovRes.value : undefined;

  if (!ath && !ov) {
    throw new Error('Player profile unavailable right now.');
  }

  const heightWeight = [ath?.displayHeight, ath?.displayWeight].filter(Boolean).join(' · ') || undefined;
  const experience =
    ath?.experience?.displayValue ||
    (typeof ath?.experience?.years === 'number' && ath.experience.years > 0
      ? `${ath.experience.years} YR`
      : undefined);

  const seasonLabels = (ov?.statistics?.labels ?? []).slice(0, 8);
  const seasonStats = (
    ov?.statistics?.stats ??
    ov?.statistics?.splits?.[0]?.stats ??
    []
  ).slice(0, 8);

  const logBlock = ov?.gameLog?.statistics?.[0];
  const logLabels = (logBlock?.labels ?? []).slice(0, 7);
  const eventMap = ov?.gameLog?.events ?? {};
  const gameLogs: PlayerGameLogRow[] = (logBlock?.events ?? [])
    .slice(0, 5)
    .map((ev, idx) => {
      const id = ev.eventId ? String(ev.eventId) : `gl-${idx}`;
      const meta = eventMap[id];
      const opp = meta?.opponent?.abbreviation
        ? `${(meta.atVs || 'vs').toUpperCase()} ${meta.opponent.abbreviation.toUpperCase()}`
        : undefined;
      return {
        eventId: id,
        dateLabel: formatDate(meta?.gameDate),
        opponent: opp,
        result: meta?.gameResult
          ? `${meta.gameResult.toUpperCase()}${meta.score ? ` ${meta.score}` : ''}`
          : meta?.score,
        stats: (ev.stats ?? []).slice(0, 7),
      };
    });

  const colorRaw = ath?.team?.color?.replace(/^#/, '');
  const teamColor = colorRaw && /^[0-9a-fA-F]{6}$/.test(colorRaw) ? `#${colorRaw}` : target.teamColor;

  const data: PlayerProfileData = {
    id: String(ath?.id ?? target.athleteId),
    leagueId: target.leagueId,
    displayName: ath?.displayName || target.name,
    shortName: ath?.shortName || ath?.displayName || target.name,
    jersey: ath?.jersey || target.jersey,
    position: ath?.position?.abbreviation || target.position,
    teamName: ath?.team?.displayName,
    teamAbbr: ath?.team?.abbreviation?.toUpperCase() || target.teamAbbr,
    teamLogo: ath?.team?.logos?.[0]?.href,
    teamColor,
    headshot: ath?.headshot?.href,
    heightWeight,
    age: typeof ath?.age === 'number' ? ath.age : undefined,
    experience,
    statusText: ath?.status?.name && ath.status.name.toLowerCase() !== 'active' ? ath.status.name.toUpperCase() : undefined,
    seasonLabels,
    seasonStats,
    logLabels,
    gameLogs,
    noteText: ov?.rotowire?.headline || ov?.news?.[0]?.headline,
  };

  playerCache.set(cacheKey, { data, fetchedAt: Date.now() });
  return data;
}
