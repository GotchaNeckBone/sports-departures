import { useCallback, useEffect, useRef, useState } from 'react';
import { buildFallbackPlays, fetchGamePlayByPlay } from '../services/playByPlayApi';
import type {
  BettingEdgeData,
  FootballDriveItem,
  FootballFieldPosition,
  GameHighlightClip,
  GameMetarInfo,
  GamePlayByPlayData,
  InjuryEntry,
  LiveGameSummaryPatch,
  MatchupPreviewData,
  NormalizedGame,
  PlayByPlayItem,
  ScoringRunInfo,
  ScoringTimelineEvent,
  ShotChartPoint,
  TeamPlayerBoxScore,
  TeamStatComparison,
  WinProbPoint,
} from '../types/sports';

const summaryCache = new Map<string, GamePlayByPlayData>();
const FINAL_CACHE_TTL_MS = 60_000;
const PRE_CACHE_TTL_MS = 120_000;
const FRESH_HIGHLIGHT_MS = 3_200;

export interface GameTelemetryResult {
  plays: PlayByPlayItem[];
  driveSummary?: string;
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
  isLoading: boolean;
  isLiveStreaming: boolean;
  freshPlayIds: Set<string>;
  refreshPlays: () => void;
}

interface UseGamePlayByPlayOptions {
  enabled?: boolean;
  livePollMs?: number;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
}

interface FeedState {
  gameId: string;
  plays: PlayByPlayItem[];
  driveSummary?: string;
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
  isLoading: boolean;
  freshPlayIds: Set<string>;
}

function getInitialFeedState(game: NormalizedGame | null): FeedState {
  if (!game) {
    return {
      gameId: '',
      plays: [],
      isLoading: false,
      freshPlayIds: new Set(),
    };
  }
  const cached = summaryCache.get(game.id);
  if (cached) {
    return {
      gameId: game.id,
      plays: cached.plays,
      driveSummary: cached.driveSummary,
      teamStats: cached.teamStats,
      playerBoxScore: cached.playerBoxScore,
      winProbSeries: cached.winProbSeries,
      fieldPosition: cached.fieldPosition,
      scoringRun: cached.scoringRun,
      injuries: cached.injuries,
      scoringTimeline: cached.scoringTimeline,
      totalPeriods: cached.totalPeriods,
      matchupPreview: cached.matchupPreview,
      highlights: cached.highlights,
      shotChart: cached.shotChart,
      drives: cached.drives,
      bettingEdge: cached.bettingEdge,
      metar: cached.metar,
      isLoading: false,
      freshPlayIds: new Set(),
    };
  }
  return {
    gameId: game.id,
    plays: game.state !== 'pre' ? buildFallbackPlays(game) : [],
    isLoading: true,
    freshPlayIds: new Set(),
  };
}

export function useGamePlayByPlay(
  game: NormalizedGame | null,
  options: UseGamePlayByPlayOptions = {},
): GameTelemetryResult {
  const { enabled = true, livePollMs = 4_000, onLivePatch } = options;

  const [state, setState] = useState<FeedState>(() => getInitialFeedState(game));

  const onLivePatchRef = useRef(onLivePatch);
  const gameRef = useRef(game);
  const seenIdsByGameRef = useRef<Map<string, Set<string>>>(new Map());
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const activeGameIdRef = useRef<string | null>(game?.id ?? null);
  const freshTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onLivePatchRef.current = onLivePatch;
  }, [onLivePatch]);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    activeGameIdRef.current = game?.id ?? null;
  }, [game?.id]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (freshTimerRef.current !== null) {
        window.clearTimeout(freshTimerRef.current);
      }
    };
  }, []);

  const gameId = game?.id ?? null;
  const gameState = game?.state ?? 'pre';
  const isLiveStreaming = Boolean(enabled && gameId && gameState === 'in');

  const loadSummary = useCallback(async (force = false) => {
    const currentGame = gameRef.current;
    if (!currentGame) return;
    if (inFlightRef.current && !force) return;

    const targetId = currentGame.id;
    const cached = summaryCache.get(targetId);
    if (!force && cached) {
      const ttl =
        currentGame.state === 'post'
          ? FINAL_CACHE_TTL_MS
          : currentGame.state === 'pre'
            ? PRE_CACHE_TTL_MS
            : 0;
      if (ttl > 0 && Date.now() - cached.fetchedAt < ttl) {
        return;
      }
    }

    inFlightRef.current = true;
    try {
      const data = await fetchGamePlayByPlay(currentGame);
      if (!mountedRef.current || activeGameIdRef.current !== targetId) return;

      summaryCache.set(targetId, data);

      let seen = seenIdsByGameRef.current.get(targetId);
      const newlyArrived = new Set<string>();
      if (!seen) {
        seen = new Set(data.plays.map((p) => p.id));
        seenIdsByGameRef.current.set(targetId, seen);
      } else {
        for (const p of data.plays) {
          if (!seen.has(p.id)) {
            newlyArrived.add(p.id);
            seen.add(p.id);
          }
        }
      }

      setState({
        gameId: targetId,
        plays: data.plays,
        driveSummary: data.driveSummary,
        teamStats: data.teamStats,
        playerBoxScore: data.playerBoxScore,
        winProbSeries: data.winProbSeries,
        fieldPosition: data.fieldPosition,
        scoringRun: data.scoringRun,
        injuries: data.injuries,
        scoringTimeline: data.scoringTimeline,
        totalPeriods: data.totalPeriods,
        matchupPreview: data.matchupPreview,
        highlights: data.highlights,
        shotChart: data.shotChart,
        drives: data.drives,
        bettingEdge: data.bettingEdge,
        metar: data.metar,
        isLoading: false,
        freshPlayIds: newlyArrived,
      });

      if (newlyArrived.size > 0) {
        if (freshTimerRef.current !== null) {
          window.clearTimeout(freshTimerRef.current);
        }
        freshTimerRef.current = window.setTimeout(() => {
          freshTimerRef.current = null;
          if (!mountedRef.current) return;
          setState((prev) =>
            prev.gameId === targetId && prev.freshPlayIds.size > 0
              ? { ...prev, freshPlayIds: new Set() }
              : prev,
          );
        }, FRESH_HIGHLIGHT_MS);
      }

      if (data.livePatch) {
        onLivePatchRef.current?.(data.livePatch);
      }
    } catch {
      if (!mountedRef.current || activeGameIdRef.current !== targetId) return;
      setState((prev) => {
        if (prev.gameId !== targetId) return prev;
        return {
          ...prev,
          plays:
            prev.plays.length > 0
              ? prev.plays
              : currentGame.state !== 'pre'
                ? buildFallbackPlays(currentGame)
                : [],
          isLoading: false,
        };
      });
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  // Hydrate and fetch summary whenever focused game or state changes
  useEffect(() => {
    if (!enabled || !gameId) return;

    const initTimer = window.setTimeout(() => {
      const currentGame = gameRef.current;
      if (!currentGame || currentGame.id !== gameId) return;
      const cached = summaryCache.get(gameId);
      if (cached) {
        setState({
          gameId,
          plays: cached.plays,
          driveSummary: cached.driveSummary,
          teamStats: cached.teamStats,
          playerBoxScore: cached.playerBoxScore,
          winProbSeries: cached.winProbSeries,
          fieldPosition: cached.fieldPosition,
          scoringRun: cached.scoringRun,
          injuries: cached.injuries,
          scoringTimeline: cached.scoringTimeline,
          totalPeriods: cached.totalPeriods,
          matchupPreview: cached.matchupPreview,
          highlights: cached.highlights,
          shotChart: cached.shotChart,
          drives: cached.drives,
          bettingEdge: cached.bettingEdge,
          metar: cached.metar,
          isLoading: false,
          freshPlayIds: new Set(),
        });
        if (!seenIdsByGameRef.current.has(gameId)) {
          seenIdsByGameRef.current.set(gameId, new Set(cached.plays.map((p) => p.id)));
        }
      } else {
        setState({
          gameId,
          plays: currentGame.state !== 'pre' ? buildFallbackPlays(currentGame) : [],
          isLoading: true,
          freshPlayIds: new Set(),
        });
      }
      void loadSummary(gameState === 'in');
    }, 0);

    return () => window.clearTimeout(initTimer);
  }, [enabled, gameId, gameState, loadSummary]);

  // 4-second live polling while focused on an in-progress game
  useEffect(() => {
    if (!isLiveStreaming) return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      void loadSummary(false);
    }, livePollMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadSummary(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLiveStreaming, livePollMs, loadSummary]);

  const refreshPlays = useCallback(() => {
    void loadSummary(true);
  }, [loadSummary]);

  const matchesCurrent = state.gameId === (gameId ?? '');
  return {
    plays: matchesCurrent
      ? state.plays
      : game && game.state !== 'pre'
        ? buildFallbackPlays(game)
        : [],
    driveSummary: matchesCurrent ? state.driveSummary : undefined,
    teamStats: matchesCurrent ? state.teamStats : undefined,
    playerBoxScore: matchesCurrent ? state.playerBoxScore : undefined,
    winProbSeries: matchesCurrent ? state.winProbSeries : undefined,
    fieldPosition: matchesCurrent ? state.fieldPosition : undefined,
    scoringRun: matchesCurrent ? state.scoringRun : undefined,
    injuries: matchesCurrent ? state.injuries : undefined,
    scoringTimeline: matchesCurrent ? state.scoringTimeline : undefined,
    totalPeriods: matchesCurrent ? state.totalPeriods : undefined,
    matchupPreview: matchesCurrent ? state.matchupPreview : undefined,
    highlights: matchesCurrent ? state.highlights : undefined,
    shotChart: matchesCurrent ? state.shotChart : undefined,
    drives: matchesCurrent ? state.drives : undefined,
    bettingEdge: matchesCurrent ? state.bettingEdge : undefined,
    metar: matchesCurrent ? state.metar : undefined,
    isLoading: matchesCurrent ? state.isLoading : Boolean(enabled && game),
    isLiveStreaming,
    freshPlayIds: matchesCurrent ? state.freshPlayIds : new Set<string>(),
    refreshPlays,
  };
}
