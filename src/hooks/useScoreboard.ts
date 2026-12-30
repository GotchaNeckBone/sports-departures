import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LEAGUE_BY_ID } from '../config/leagues';
import { loadScoreCache, saveScoreCache } from '../services/cache';
import {
  deriveScoringEventLabel,
  fetchLeagueScoreboard,
  isCrunchTime,
} from '../services/espnApi';
import { announceGameUpdatePA, playAirportChime, sendFavoriteNotification } from '../services/alerts';
import { makeFavoriteKey } from '../types/sports';
import type {
  GameState,
  LeagueCacheEntry,
  LeagueError,
  LeagueId,
  LiveGameSummaryPatch,
  NormalizedGame,
  PollSpeedOption,
  ScoreDelta,
} from '../types/sports';

const CRUNCH_POLL_MS = 5_000;
const IDLE_POLL_MS = 300_000;
const DELTA_DURATION_MS = 3_400;

interface GameSnapshot {
  awayScore: string;
  homeScore: string;
  state: GameState;
}

interface ScoreboardOptions {
  selectedDate: string | null;
  favoriteKeys: Set<string>;
  pollSeconds: PollSpeedOption;
  alertsEnabled: boolean;
  chimeEnabled: boolean;
  paAnnouncerEnabled?: boolean;
  noSpoiler?: boolean;
}

function hydrateInitialGames(
  cache: Partial<Record<LeagueId, LeagueCacheEntry>>,
): Partial<Record<LeagueId, NormalizedGame[]>> {
  const map: Partial<Record<LeagueId, NormalizedGame[]>> = {};
  for (const [id, entry] of Object.entries(cache) as Array<[LeagueId, LeagueCacheEntry]>) {
    if (entry?.games) {
      map[id] = entry.games;
    }
  }
  return map;
}

function findLatestFetchedAt(cache: Partial<Record<LeagueId, LeagueCacheEntry>>): number | null {
  let latest: number | null = null;
  for (const entry of Object.values(cache)) {
    if (!entry) continue;
    if (latest === null || entry.fetchedAt > latest) {
      latest = entry.fetchedAt;
    }
  }
  return latest;
}

export function useScoreboard(leaguesToFetch: LeagueId[], options: ScoreboardOptions) {
  const {
    selectedDate,
    favoriteKeys,
    pollSeconds,
    alertsEnabled,
    chimeEnabled,
    paAnnouncerEnabled = false,
    noSpoiler = false,
  } = options;

  const [initialCache] = useState<Partial<Record<LeagueId, LeagueCacheEntry>>>(() =>
    loadScoreCache(),
  );

  const [gamesByLeague, setGamesByLeague] = useState<Partial<Record<LeagueId, NormalizedGame[]>>>(
    () => hydrateInitialGames(initialCache),
  );
  const [leagueErrors, setLeagueErrors] = useState<LeagueError[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState<boolean>(
    () => Object.keys(initialCache).length > 0,
  );
  const [lastUpdated, setLastUpdated] = useState<number | null>(() =>
    findLatestFetchedAt(initialCache),
  );
  const [deltas, setDeltas] = useState<Record<string, ScoreDelta>>({});

  const cacheRef = useRef<Partial<Record<LeagueId, LeagueCacheEntry>>>({});
  const gamesByLeagueRef = useRef<Partial<Record<LeagueId, NormalizedGame[]>>>({});
  const prevSnapshotRef = useRef<Map<string, GameSnapshot>>(new Map());
  const deltaTimersRef = useRef<Map<string, number>>(new Map());
  const requestIdRef = useRef(0);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const favoriteKeysRef = useRef(favoriteKeys);
  const alertsEnabledRef = useRef(alertsEnabled);
  const chimeEnabledRef = useRef(chimeEnabled);
  const paAnnouncerEnabledRef = useRef(paAnnouncerEnabled);
  const noSpoilerRef = useRef(noSpoiler);
  const selectedDateRef = useRef<string | null>(selectedDate);

  useEffect(() => {
    favoriteKeysRef.current = favoriteKeys;
    alertsEnabledRef.current = alertsEnabled;
    chimeEnabledRef.current = chimeEnabled;
    paAnnouncerEnabledRef.current = paAnnouncerEnabled;
    noSpoilerRef.current = noSpoiler;
  }, [favoriteKeys, alertsEnabled, chimeEnabled, paAnnouncerEnabled, noSpoiler]);

  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    if (Object.keys(cacheRef.current).length === 0 && Object.keys(initialCache).length > 0) {
      cacheRef.current = initialCache;
    }
  }, [initialCache]);

  useEffect(() => {
    gamesByLeagueRef.current = gamesByLeague;
  }, [gamesByLeague]);

  useEffect(() => {
    mountedRef.current = true;
    const timers = deltaTimersRef.current;
    return () => {
      mountedRef.current = false;
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const scheduleDeltaClear = useCallback((gameIds: string[]) => {
    for (const id of gameIds) {
      const existing = deltaTimersRef.current.get(id);
      if (existing) {
        window.clearTimeout(existing);
      }
      const timerId = window.setTimeout(() => {
        deltaTimersRef.current.delete(id);
        if (!mountedRef.current) return;
        setDeltas((prev) => {
          if (!(id in prev)) return prev;
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }, DELTA_DURATION_MS);
      deltaTimersRef.current.set(id, timerId);
    }
  }, []);

  const leaguesKey = leaguesToFetch.join(',');
  const stableLeagues = useMemo<LeagueId[]>(
    () => (leaguesKey ? (leaguesKey.split(',') as LeagueId[]) : []),
    [leaguesKey],
  );

  const { hasLiveGames, hasCrunchTimeGames } = useMemo(() => {
    if (selectedDate !== null) return { hasLiveGames: false, hasCrunchTimeGames: false };
    let live = false;
    let crunch = false;
    for (const leagueId of stableLeagues) {
      const list = gamesByLeague[leagueId];
      if (!list) continue;
      for (const g of list) {
        if (g.state === 'in') {
          live = true;
          if (isCrunchTime(g)) {
            crunch = true;
            break;
          }
        }
      }
      if (crunch) break;
    }
    return { hasLiveGames: live, hasCrunchTimeGames: crunch };
  }, [gamesByLeague, stableLeagues, selectedDate]);

  // Auto-boost live polling to 5s when any game is in crunch time
  const livePollMs = hasCrunchTimeGames
    ? Math.min(pollSeconds * 1000, CRUNCH_POLL_MS)
    : pollSeconds * 1000;
  const pollIntervalMs = hasLiveGames ? livePollMs : IDLE_POLL_MS;
  const [secondsUntilPoll, setSecondsUntilPoll] = useState<number>(() =>
    Math.round(pollIntervalMs / 1000),
  );
  const nextPollAtRef = useRef<number>(0);

  const fetchAll = useCallback(
    async (targets: LeagueId[] = stableLeagues, targetDate: string | null = selectedDateRef.current) => {
      if (targets.length === 0) return;
      const currentReqId = ++requestIdRef.current;
      inFlightRef.current = true;
      setIsRefreshing(true);

      const dateParam = targetDate ?? undefined;

      try {
        const results = await Promise.allSettled(
          targets.map(async (leagueId) => ({
            leagueId,
            games: await fetchLeagueScoreboard(LEAGUE_BY_ID[leagueId], dateParam),
          })),
        );

        if (!mountedRef.current || currentReqId !== requestIdRef.current) {
          return;
        }

        const now = Date.now();
        const isToday = targetDate === null;
        const updatedMap: Partial<Record<LeagueId, NormalizedGame[]>> =
          isToday ? { ...gamesByLeagueRef.current } : {};
        const updatedCache: Partial<Record<LeagueId, LeagueCacheEntry>> = {
          ...cacheRef.current,
        };
        const errors: LeagueError[] = [];
        const newDeltas: Record<string, ScoreDelta> = {};
        let anySuccess = false;
        let playedChimeThisCycle = false;

        results.forEach((result, index) => {
          const leagueId = targets[index];
          if (result.status === 'fulfilled') {
            anySuccess = true;
            const prevGames = gamesByLeagueRef.current[leagueId];
            const prevById =
              prevGames && prevGames.length > 0
                ? new Map(prevGames.map((g) => [g.id, g]))
                : null;
            const games = prevById
              ? result.value.games.map((incoming) => {
                  if (incoming.state !== 'in' || incoming.situation?.lastPlay) {
                    return incoming;
                  }
                  const existing = prevById.get(incoming.id);
                  if (existing?.state === 'in' && existing.situation?.lastPlay) {
                    return {
                      ...incoming,
                      situation: {
                        ...(incoming.situation ?? {}),
                        lastPlay: existing.situation.lastPlay,
                      },
                    };
                  }
                  return incoming;
                })
              : result.value.games;
            updatedMap[leagueId] = games;
            if (isToday) {
              updatedCache[leagueId] = { leagueId, games, fetchedAt: now };

              for (const game of games) {
                const prev = prevSnapshotRef.current.get(game.id);
                if (prev) {
                  const awayChanged =
                    game.state !== 'pre' && prev.state !== 'pre' && prev.awayScore !== game.away.score;
                  const homeChanged =
                    game.state !== 'pre' && prev.state !== 'pre' && prev.homeScore !== game.home.score;
                  const wentLive = prev.state === 'pre' && game.state === 'in';
                  const wentFinal = prev.state === 'in' && game.state === 'post';

                  if (awayChanged || homeChanged || wentLive || wentFinal) {
                    const awayDiff = awayChanged
                      ? Math.max(0, Number.parseInt(game.away.score, 10) - Number.parseInt(prev.awayScore, 10))
                      : 0;
                    const homeDiff = homeChanged
                      ? Math.max(0, Number.parseInt(game.home.score, 10) - Number.parseInt(prev.homeScore, 10))
                      : 0;
                    const eventLabel = wentLive
                      ? 'LIVE'
                      : wentFinal
                        ? 'FINAL'
                        : deriveScoringEventLabel(game, awayDiff, homeDiff);

                    newDeltas[game.id] = {
                      awayChanged,
                      homeChanged,
                      prevAwayScore: awayChanged ? prev.awayScore : undefined,
                      prevHomeScore: homeChanged ? prev.homeScore : undefined,
                      eventLabel,
                      wentLive,
                      triggeredAt: now,
                    };

                    const isFav =
                      favoriteKeysRef.current.has(makeFavoriteKey(game.leagueId, game.away.abbr)) ||
                      favoriteKeysRef.current.has(makeFavoriteKey(game.leagueId, game.home.abbr));

                    if (isFav) {
                      if (paAnnouncerEnabledRef.current && !noSpoilerRef.current && !playedChimeThisCycle) {
                        playedChimeThisCycle = true;
                        announceGameUpdatePA(
                          game,
                          wentFinal ? 'final' : wentLive ? 'live' : 'score',
                          eventLabel,
                        );
                      } else if (chimeEnabledRef.current && !playedChimeThisCycle) {
                        playedChimeThisCycle = true;
                        playAirportChime();
                      }
                      if (alertsEnabledRef.current && !noSpoilerRef.current && !wentFinal) {
                        sendFavoriteNotification(game, wentLive ? 'live' : 'score');
                      }
                    }
                  }
                }
                prevSnapshotRef.current.set(game.id, {
                  awayScore: game.away.score,
                  homeScore: game.home.score,
                  state: game.state,
                });
              }
            }
          } else {
            const reason =
              result.reason instanceof Error
                ? result.reason.message
                : 'Network error';
            const hasFallback = isToday && Boolean(gamesByLeagueRef.current[leagueId]?.length);
            if (hasFallback) {
              updatedMap[leagueId] = gamesByLeagueRef.current[leagueId];
            }
            errors.push({
              leagueId,
              message: reason,
              usingCache: hasFallback,
            });
          }
        });

        if (isToday && anySuccess) {
          cacheRef.current = updatedCache;
          saveScoreCache(updatedCache);
          setLastUpdated(now);
        } else if (anySuccess) {
          setLastUpdated(now);
        }

        setGamesByLeague(updatedMap);
        setLeagueErrors(errors);
        setHasLoadedOnce(true);
        setIsRefreshing(false);

        const changedIds = Object.keys(newDeltas);
        if (changedIds.length > 0) {
          setDeltas((prev) => ({ ...prev, ...newDeltas }));
          scheduleDeltaClear(changedIds);
        }
      } finally {
        if (currentReqId === requestIdRef.current) {
          inFlightRef.current = false;
        }
      }
    },
    [scheduleDeltaClear, stableLeagues],
  );

  // Patch a single live game with fresher score/clock/play from the 4s summary stream
  const applyLiveSummaryPatch = useCallback(
    (patch: LiveGameSummaryPatch) => {
      if (selectedDateRef.current !== null) return;
      const list = gamesByLeagueRef.current[patch.leagueId];
      if (!list) return;
      const idx = list.findIndex((g) => g.id === patch.gameId);
      if (idx === -1) return;

      const current = list[idx];
      const nextState = patch.state ?? current.state;
      const nextAwayScore = patch.awayScore ?? current.away.score;
      const nextHomeScore = patch.homeScore ?? current.home.score;
      const nextStatusText = patch.statusText ?? current.statusText;
      const nextStatusDetail = patch.statusDetail ?? current.statusDetail;
      const nextClock = patch.clock ?? current.clock;
      const nextPeriod = patch.period ?? current.period;
      const nextLastPlay = patch.lastPlay ?? current.situation?.lastPlay;

      const unchanged =
        nextState === current.state &&
        nextAwayScore === current.away.score &&
        nextHomeScore === current.home.score &&
        nextStatusText === current.statusText &&
        nextStatusDetail === current.statusDetail &&
        nextClock === current.clock &&
        nextPeriod === current.period &&
        nextLastPlay === current.situation?.lastPlay;
      if (unchanged) return;

      const now = Date.now();
      const updatedGame: NormalizedGame = {
        ...current,
        state: nextState,
        statusText: nextStatusText,
        statusDetail: nextStatusDetail,
        clock: nextClock,
        period: nextPeriod,
        away:
          nextAwayScore !== current.away.score
            ? { ...current.away, score: nextAwayScore }
            : current.away,
        home:
          nextHomeScore !== current.home.score
            ? { ...current.home, score: nextHomeScore }
            : current.home,
        situation:
          nextLastPlay !== undefined
            ? { ...(current.situation ?? {}), lastPlay: nextLastPlay }
            : current.situation,
      };

      const nextList = [...list];
      nextList[idx] = updatedGame;
      const updatedMap: Partial<Record<LeagueId, NormalizedGame[]>> = {
        ...gamesByLeagueRef.current,
        [patch.leagueId]: nextList,
      };
      gamesByLeagueRef.current = updatedMap;
      setGamesByLeague(updatedMap);
      setLastUpdated(now);

      const awayChanged =
        updatedGame.state !== 'pre' &&
        current.state !== 'pre' &&
        current.away.score !== updatedGame.away.score;
      const homeChanged =
        updatedGame.state !== 'pre' &&
        current.state !== 'pre' &&
        current.home.score !== updatedGame.home.score;
      const wentLive = current.state === 'pre' && updatedGame.state === 'in';
      const wentFinal = current.state === 'in' && updatedGame.state === 'post';

      prevSnapshotRef.current.set(updatedGame.id, {
        awayScore: updatedGame.away.score,
        homeScore: updatedGame.home.score,
        state: updatedGame.state,
      });

      if (awayChanged || homeChanged || wentLive || wentFinal) {
        const awayDiff = awayChanged
          ? Math.max(0, Number.parseInt(updatedGame.away.score, 10) - Number.parseInt(current.away.score, 10))
          : 0;
        const homeDiff = homeChanged
          ? Math.max(0, Number.parseInt(updatedGame.home.score, 10) - Number.parseInt(current.home.score, 10))
          : 0;
        const eventLabel = wentLive
          ? 'LIVE'
          : wentFinal
            ? 'FINAL'
            : deriveScoringEventLabel(updatedGame, awayDiff, homeDiff);

        setDeltas((prev) => ({
          ...prev,
          [updatedGame.id]: {
            awayChanged,
            homeChanged,
            prevAwayScore: awayChanged ? current.away.score : undefined,
            prevHomeScore: homeChanged ? current.home.score : undefined,
            eventLabel,
            wentLive,
            triggeredAt: now,
          },
        }));
        scheduleDeltaClear([updatedGame.id]);

        const isFav =
          favoriteKeysRef.current.has(makeFavoriteKey(updatedGame.leagueId, updatedGame.away.abbr)) ||
          favoriteKeysRef.current.has(makeFavoriteKey(updatedGame.leagueId, updatedGame.home.abbr));
        if (isFav) {
          if (paAnnouncerEnabledRef.current && !noSpoilerRef.current) {
            announceGameUpdatePA(
              updatedGame,
              wentFinal ? 'final' : wentLive ? 'live' : 'score',
              eventLabel,
            );
          } else if (chimeEnabledRef.current) {
            playAirportChime();
          }
          if (alertsEnabledRef.current && !noSpoilerRef.current && !wentFinal) {
            sendFavoriteNotification(updatedGame, wentLive ? 'live' : 'score');
          }
        }
      }
    },
    [scheduleDeltaClear],
  );

  // Fetch when leagues or selected date changes
  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      void fetchAll(stableLeagues, selectedDate);
    }, 0);
    return () => window.clearTimeout(startTimer);
  }, [fetchAll, stableLeagues, selectedDate]);

  // Smart polling scheduler: pauses when tab is hidden, skips overlapping auto-polls, refreshes on return
  useEffect(() => {
    if (selectedDate !== null) return;
    nextPollAtRef.current = Date.now() + pollIntervalMs;

    const timerId = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      const remainingMs = nextPollAtRef.current - Date.now();
      if (remainingMs <= 0) {
        if (inFlightRef.current) return;
        nextPollAtRef.current = Date.now() + pollIntervalMs;
        setSecondsUntilPoll(Math.round(pollIntervalMs / 1000));
        void fetchAll(stableLeagues, null);
      } else {
        setSecondsUntilPoll(Math.max(1, Math.ceil(remainingMs / 1000)));
      }
    }, 1000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        nextPollAtRef.current = Date.now() + pollIntervalMs;
        setSecondsUntilPoll(Math.round(pollIntervalMs / 1000));
        void fetchAll(stableLeagues, null);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchAll, pollIntervalMs, stableLeagues, selectedDate]);

  const manualRefresh = useCallback(() => {
    nextPollAtRef.current = Date.now() + pollIntervalMs;
    setSecondsUntilPoll(Math.round(pollIntervalMs / 1000));
    void fetchAll(stableLeagues, selectedDateRef.current);
  }, [fetchAll, pollIntervalMs, stableLeagues]);

  const triggerTestFlap = useCallback(
    (gameId?: string) => {
      const allGames = Object.values(gamesByLeagueRef.current)
        .flat()
        .filter((g): g is NormalizedGame => Boolean(g));
      const targetGame = gameId
        ? allGames.find((g) => g.id === gameId) ?? allGames[0]
        : allGames[0];
      if (!targetGame) return;

      const awayNum = Number.parseInt(targetGame.away.score, 10);
      const homeNum = Number.parseInt(targetGame.home.score, 10);
      const prevAwayScore = Number.isFinite(awayNum) && awayNum > 0 ? String(Math.max(0, awayNum - 3)) : undefined;
      const prevHomeScore = Number.isFinite(homeNum) && homeNum > 0 ? String(Math.max(0, homeNum - 3)) : undefined;
      const eventLabel = deriveScoringEventLabel(targetGame, 3, 3) ?? '+3';

      const now = Date.now();
      setDeltas((prev) => ({
        ...prev,
        [targetGame.id]: {
          awayChanged: true,
          homeChanged: true,
          prevAwayScore,
          prevHomeScore,
          eventLabel,
          wentLive: true,
          triggeredAt: now,
        },
      }));
      scheduleDeltaClear([targetGame.id]);
    },
    [scheduleDeltaClear],
  );

  return {
    gamesByLeague,
    leagueErrors,
    isRefreshing,
    hasLoadedOnce,
    lastUpdated,
    hasLiveGames,
    hasCrunchTimeGames,
    pollIntervalMs,
    secondsUntilPoll,
    deltas,
    manualRefresh,
    triggerTestFlap,
    applyLiveSummaryPatch,
  };
}
