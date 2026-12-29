import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardHeader } from './components/BoardHeader';
import { ConfigTray } from './components/ConfigTray';
import { GameFullscreenOverlay } from './components/GameFullscreenOverlay';
import { HeadlinesTicker } from './components/HeadlinesTicker';
import { HeatRadarBar } from './components/HeatRadarBar';
import { LeagueFilterBar } from './components/LeagueFilterBar';
import { MiniPipTicker } from './components/MiniPipTicker';
import { MobileBottomBar } from './components/MobileBottomBar';
import { PicksDrawer } from './components/PicksDrawer';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { PresetsBar } from './components/PresetsBar';
import { RankingsDrawer } from './components/RankingsDrawer';
import { ScoreboardTable } from './components/ScoreboardTable';
import { TeamProfileModal } from './components/TeamProfileModal';
import { LEAGUE_BY_ID, LEAGUES } from './config/leagues';
import { BUILT_IN_PRESETS } from './config/presets';
import { useBoardPrefs } from './hooks/useBoardPrefs';
import { useCloudSync } from './hooks/useCloudSync';
import { useMiniPip } from './hooks/useMiniPip';
import { useScoreboard } from './hooks/useScoreboard';
import { useWakeLock } from './hooks/useWakeLock';
import { setFlapSoundEnabled } from './services/alerts';
import {
  evaluateUserPick,
  extractAvailableChannels,
  formatCountdownMs,
  formatSelectedDateLabel,
  isActiveSlateGame,
  sortBoardGames,
} from './services/espnApi';
import { makeFavoriteKey, makeFavoritePlayerKey } from './types/sports';
import type {
  BoardPreset,
  FavoriteTeam,
  LeagueId,
  NormalizedGame,
  PlayerSelectionTarget,
  TeamSelectionTarget,
} from './types/sports';

function countLive(games: NormalizedGame[]): number {
  return games.reduce((sum, g) => sum + (g.state === 'in' ? 1 : 0), 0);
}

export function App() {
  const {
    prefs,
    favoriteKeys,
    favoritePlayerKeys,
    favoritePlayerIds,
    favoritePlayerNames,
    toggleFavoriteTeam,
    toggleFavoritePlayer,
    toggleVisibleLeague,
    setAllLeaguesVisible,
    setActiveFilter,
    toggleDensity,
    toggleAutoHideEmpty,
    toggleLiveOnly,
    setLiveOnly,
    toggleAutoPage,
    setAutoPageSeconds,
    setPollSeconds,
    cyclePollSeconds,
    setAlertsEnabled,
    toggleChimeEnabled,
    toggleFlapSound,
    togglePaAnnouncer,
    toggleKeepAwake,
    toggleClock24h,
    setThemeAccent,
    toggleNoSpoiler,
    togglePick,
    removePick,
    clearSettledPicks,
    applyPreset,
    saveCustomPreset,
    deleteCustomPreset,
    replaceSyncedPrefs,
  } = useBoardPrefs();

  const wakeLock = useWakeLock(prefs.keepAwake);
  const miniPip = useMiniPip(prefs.themeAccent);

  useEffect(() => {
    setFlapSoundEnabled(prefs.flapSoundEnabled);
  }, [prefs.flapSoundEnabled]);

  const cloudSync = useCloudSync({
    prefs,
    onRemotePrefs: replaceSyncedPrefs,
  });

  const [configOpen, setConfigOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [broadcastFilter, setBroadcastFilter] = useState('');
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [picksOpen, setPicksOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<TeamSelectionTarget | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerSelectionTarget | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGameId, setExpandedGameId] = useState<string | null>(null);
  const [fullscreenGameId, setFullscreenGameId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [kioskMode, setKioskMode] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [revealedGameIds, setRevealedGameIds] = useState<Set<string>>(() => new Set());
  const [pullDistance, setPullDistance] = useState(0);

  const cursorTimerRef = useRef<number | null>(null);
  const ptrStartYRef = useRef<number | null>(null);

  const isToday = selectedDate === null;

  const handleApplyPreset = useCallback(
    (preset: BoardPreset) => {
      applyPreset(preset);
      setBroadcastFilter(preset.broadcastFilter ?? '');
      setActivePresetId(preset.id);
      setExpandedGameId(null);
    },
    [applyPreset],
  );

  const handleSavePreset = useCallback(
    (name: string) => {
      saveCustomPreset(name, broadcastFilter);
    },
    [saveCustomPreset, broadcastFilter],
  );

  const handleDeletePreset = useCallback(
    (id: string) => {
      deleteCustomPreset(id);
      setActivePresetId((prev) => (prev === id ? null : prev));
    },
    [deleteCustomPreset],
  );

  const handleRevealGame = useCallback((gameId: string) => {
    setRevealedGameIds((prev) => {
      const next = new Set(prev);
      next.add(gameId);
      return next;
    });
  }, []);

  const handleToggleNoSpoiler = useCallback(() => {
    toggleNoSpoiler();
    setRevealedGameIds(new Set());
  }, [toggleNoSpoiler]);

  const handleToggleLiveOnly = useCallback(() => {
    if (!prefs.liveOnly && selectedDate !== null) {
      setSelectedDate(null);
    }
    toggleLiveOnly();
    setExpandedGameId(null);
  }, [prefs.liveOnly, selectedDate, toggleLiveOnly]);

  const leaguesToFetch = useMemo<LeagueId[]>(() => {
    const set = new Set<LeagueId>(prefs.visibleLeagues);
    for (const fav of prefs.favoriteTeams) {
      set.add(fav.leagueId);
    }
    return LEAGUES.map((l) => l.id).filter((id) => set.has(id));
  }, [prefs.visibleLeagues, prefs.favoriteTeams]);

  const {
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
  } = useScoreboard(leaguesToFetch, {
    selectedDate,
    favoriteKeys,
    pollSeconds: prefs.pollSeconds,
    alertsEnabled: prefs.alertsEnabled,
    chimeEnabled: prefs.chimeEnabled,
    paAnnouncerEnabled: prefs.paAnnouncerEnabled,
    noSpoiler: prefs.noSpoiler,
  });

  const [mountNow] = useState<number>(() => Date.now());
  const nowMs = lastUpdated ?? mountNow;

  // Hide cursor after 3s idle while in kiosk mode
  useEffect(() => {
    if (!kioskMode) {
      if (cursorTimerRef.current) window.clearTimeout(cursorTimerRef.current);
      return;
    }

    const scheduleHide = () => {
      setCursorHidden(false);
      if (cursorTimerRef.current) window.clearTimeout(cursorTimerRef.current);
      cursorTimerRef.current = window.setTimeout(() => {
        setCursorHidden(true);
      }, 3000);
    };

    scheduleHide();
    window.addEventListener('mousemove', scheduleHide);
    window.addEventListener('mousedown', scheduleHide);
    window.addEventListener('keydown', scheduleHide);

    return () => {
      if (cursorTimerRef.current) window.clearTimeout(cursorTimerRef.current);
      window.removeEventListener('mousemove', scheduleHide);
      window.removeEventListener('mousedown', scheduleHide);
      window.removeEventListener('keydown', scheduleHide);
    };
  }, [kioskMode]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const currentFs = doc.fullscreenElement ?? doc.webkitFullscreenElement;
    if (!currentFs) {
      const req = docEl.requestFullscreen?.() ?? docEl.webkitRequestFullscreen?.();
      if (req && typeof (req as Promise<void>).then === 'function') {
        void (req as Promise<void>)
          .then(() => setIsFullscreen(true))
          .catch(() => {
            setKioskMode(true);
            setConfigOpen(false);
            setPresetsOpen(false);
            setExpandedGameId(null);
          });
      } else if (!docEl.requestFullscreen && !docEl.webkitRequestFullscreen) {
        setKioskMode((prev) => !prev);
        setConfigOpen(false);
        setPresetsOpen(false);
        setExpandedGameId(null);
      }
    } else {
      const exit = doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      if (exit && typeof (exit as Promise<void>).catch === 'function') {
        void (exit as Promise<void>).catch(() => {});
      }
      setIsFullscreen(false);
    }
  }, []);

  const toggleKiosk = useCallback(() => {
    setKioskMode((prev) => {
      const next = !prev;
      if (next) {
        setConfigOpen(false);
        setPresetsOpen(false);
        setExpandedGameId(null);
      } else {
        setCursorHidden(false);
      }
      return next;
    });
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        if (e.key === 'Escape') target?.blur();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (selectedPlayer) {
          setSelectedPlayer(null);
        } else if (selectedTeam) {
          setSelectedTeam(null);
        } else if (picksOpen) {
          setPicksOpen(false);
        } else if (rankingsOpen) {
          setRankingsOpen(false);
        } else if (fullscreenGameId) {
          setFullscreenGameId(null);
        } else if (kioskMode) {
          setKioskMode(false);
          setCursorHidden(false);
        } else if (expandedGameId) {
          setExpandedGameId(null);
        } else if (presetsOpen) {
          setPresetsOpen(false);
        } else if (configOpen) {
          setConfigOpen(false);
        }
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        manualRefresh();
      } else if (key === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (key === 'k') {
        e.preventDefault();
        toggleKiosk();
      } else if (key === 'p') {
        e.preventDefault();
        toggleAutoPage();
      } else if (key === 'l') {
        e.preventDefault();
        handleToggleLiveOnly();
      } else if (key === 'h') {
        e.preventDefault();
        handleToggleNoSpoiler();
      } else if (key === '0') {
        setActiveFilter('all');
        setExpandedGameId(null);
      } else if (key === 's' || key === '*') {
        setActiveFilter('favorites');
        setExpandedGameId(null);
      } else if (key >= '1' && key <= '8') {
        const idx = Number(key) - 1;
        const league = LEAGUES[idx];
        if (league && prefs.visibleLeagues.includes(league.id)) {
          setActiveFilter(league.id);
          setExpandedGameId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedPlayer,
    selectedTeam,
    picksOpen,
    rankingsOpen,
    fullscreenGameId,
    kioskMode,
    expandedGameId,
    presetsOpen,
    configOpen,
    manualRefresh,
    toggleFullscreen,
    toggleKiosk,
    toggleAutoPage,
    handleToggleLiveOnly,
    handleToggleNoSpoiler,
    setActiveFilter,
    prefs.visibleLeagues,
  ]);

  // Mobile pull-to-refresh handlers
  const handlePtrTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      window.scrollY > 0 ||
      fullscreenGameId ||
      rankingsOpen ||
      picksOpen ||
      selectedTeam
    ) {
      ptrStartYRef.current = null;
      return;
    }
    ptrStartYRef.current = e.touches[0]?.clientY ?? null;
  };

  const handlePtrTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (ptrStartYRef.current === null || window.scrollY > 0) return;
    const currentY = e.touches[0]?.clientY ?? ptrStartYRef.current;
    const dy = currentY - ptrStartYRef.current;
    if (dy > 12) {
      setPullDistance(Math.min(92, Math.round(dy * 0.55)));
    } else if (pullDistance > 0) {
      setPullDistance(0);
    }
  };

  const handlePtrTouchEnd = () => {
    if (pullDistance >= 52) {
      manualRefresh();
    }
    ptrStartYRef.current = null;
    setPullDistance(0);
  };

  const allLoadedGames = useMemo<NormalizedGame[]>(() => {
    const flat: NormalizedGame[] = [];
    for (const leagueId of leaguesToFetch) {
      const list = gamesByLeague[leagueId];
      if (list) flat.push(...list);
    }
    return sortBoardGames(flat);
  }, [gamesByLeague, leaguesToFetch]);

  const availableChannels = useMemo(
    () => extractAvailableChannels(allLoadedGames),
    [allLoadedGames],
  );

  const gamesById = useMemo(() => {
    const map = new Map<string, NormalizedGame>();
    for (const g of allLoadedGames) {
      map.set(g.id, g);
    }
    return map;
  }, [allLoadedGames]);

  const picksRecordLabel = useMemo(() => {
    if (prefs.picks.length === 0) return undefined;
    if (prefs.noSpoiler) return String(prefs.picks.length);
    let w = 0;
    let l = 0;
    for (const p of prefs.picks) {
      const ev = evaluateUserPick(p, gamesById.get(p.gameId));
      if (ev.status === 'won') w += 1;
      else if (ev.status === 'lost') l += 1;
    }
    return w + l > 0 ? `${w}-${l}` : String(prefs.picks.length);
  }, [prefs.picks, prefs.noSpoiler, gamesById]);

  const liveCountsByLeague = useMemo<Partial<Record<LeagueId, number>>>(() => {
    const counts: Partial<Record<LeagueId, number>> = {};
    for (const league of LEAGUES) {
      const list = gamesByLeague[league.id];
      if (list) {
        counts[league.id] = countLive(list);
      }
    }
    return counts;
  }, [gamesByLeague]);

  const activeCountsByLeague = useMemo<Partial<Record<LeagueId, number>>>(() => {
    const counts: Partial<Record<LeagueId, number>> = {};
    for (const league of LEAGUES) {
      const list = gamesByLeague[league.id];
      if (!list) continue;
      counts[league.id] = isToday
        ? list.filter((g) => isActiveSlateGame(g, nowMs)).length
        : list.length;
    }
    return counts;
  }, [gamesByLeague, isToday, nowMs]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const normalizedChannel = broadcastFilter.trim().toLowerCase();

  const matchesSearch = useCallback(
    (g: NormalizedGame) => {
      if (normalizedChannel) {
        const hasCh = g.broadcasts.some(
          (b) => b.trim().toLowerCase() === normalizedChannel,
        );
        if (!hasCh) return false;
      }
      if (!normalizedQuery) return true;
      return (
        g.away.displayName.toLowerCase().includes(normalizedQuery) ||
        g.home.displayName.toLowerCase().includes(normalizedQuery) ||
        g.away.abbr.toLowerCase().includes(normalizedQuery) ||
        g.home.abbr.toLowerCase().includes(normalizedQuery) ||
        g.leagueCode.toLowerCase().includes(normalizedQuery)
      );
    },
    [normalizedQuery, normalizedChannel],
  );

  const favoriteGames = useMemo<NormalizedGame[]>(() => {
    if (favoriteKeys.size === 0) return [];
    return sortBoardGames(
      allLoadedGames.filter(
        (g) =>
          (!prefs.liveOnly || g.state === 'in') &&
          matchesSearch(g) &&
          (favoriteKeys.has(makeFavoriteKey(g.leagueId, g.away.abbr)) ||
            favoriteKeys.has(makeFavoriteKey(g.leagueId, g.home.abbr))),
      ),
    );
  }, [allLoadedGames, favoriteKeys, prefs.liveOnly, matchesSearch]);

  const favoriteNextCountdowns = useMemo(() => {
    if (prefs.favoriteTeams.length === 0) return [];
    const results: Array<{ team: FavoriteTeam; nextGame: NormalizedGame; label: string }> = [];
    for (const team of prefs.favoriteTeams) {
      const list = gamesByLeague[team.leagueId] ?? [];
      const teamGames = list.filter(
        (g) =>
          makeFavoriteKey(g.leagueId, g.away.abbr) === team.key ||
          makeFavoriteKey(g.leagueId, g.home.abbr) === team.key,
      );
      const hasLiveOrToday = teamGames.some(
        (g) => g.state === 'in' || isActiveSlateGame(g, nowMs),
      );
      if (hasLiveOrToday) continue;
      const upcoming = teamGames
        .filter((g) => g.state === 'pre' && g.startTimeMs > nowMs)
        .sort((a, b) => a.startTimeMs - b.startTimeMs)[0];
      if (upcoming) {
        results.push({
          team,
          nextGame: upcoming,
          label: `IN ${formatCountdownMs(upcoming.startTimeMs - nowMs)}`,
        });
      }
    }
    return results;
  }, [prefs.favoriteTeams, gamesByLeague, nowMs]);

  const favoriteGameIds = useMemo(
    () => new Set(favoriteGames.map((g) => g.id)),
    [favoriteGames],
  );

  const activeSlateGames = useMemo<NormalizedGame[]>(() => {
    const visibleSet = new Set<LeagueId>(prefs.visibleLeagues);
    return sortBoardGames(
      allLoadedGames.filter(
        (g) =>
          visibleSet.has(g.leagueId) &&
          matchesSearch(g) &&
          (prefs.liveOnly
            ? g.state === 'in'
            : !isToday || isActiveSlateGame(g, nowMs)) &&
          !favoriteGameIds.has(g.id),
      ),
    );
  }, [allLoadedGames, prefs.visibleLeagues, prefs.liveOnly, isToday, nowMs, favoriteGameIds, matchesSearch]);

  const selectedLeagueGames = useMemo<NormalizedGame[]>(() => {
    if (prefs.activeFilter === 'all' || prefs.activeFilter === 'favorites') {
      return [];
    }
    const list = gamesByLeague[prefs.activeFilter] ?? [];
    return sortBoardGames(
      list.filter((g) => (!prefs.liveOnly || g.state === 'in') && matchesSearch(g)),
    );
  }, [gamesByLeague, prefs.activeFilter, prefs.liveOnly, matchesSearch]);

  const isNextSlateOnly = useMemo(() => {
    if (!isToday || selectedLeagueGames.length === 0) return false;
    return selectedLeagueGames.every((g) => !isActiveSlateGame(g, nowMs));
  }, [selectedLeagueGames, isToday, nowMs]);

  const quickPinSuggestions = useMemo<FavoriteTeam[]>(() => {
    const seen = new Set<string>();
    const list: FavoriteTeam[] = [];
    for (const game of allLoadedGames) {
      for (const team of [game.away, game.home]) {
        const key = makeFavoriteKey(game.leagueId, team.abbr);
        if (seen.has(key) || favoriteKeys.has(key)) continue;
        seen.add(key);
        list.push({
          key,
          leagueId: game.leagueId,
          abbr: team.abbr,
          name: team.displayName,
        });
        if (list.length >= 6) return list;
      }
    }
    return list;
  }, [allLoadedGames, favoriteKeys]);

  const displayedStats = useMemo(() => {
    if (prefs.activeFilter === 'all') {
      const combined = [...favoriteGames, ...activeSlateGames];
      return { live: countLive(combined), total: combined.length };
    }
    if (prefs.activeFilter === 'favorites') {
      return { live: countLive(favoriteGames), total: favoriteGames.length };
    }
    return { live: countLive(selectedLeagueGames), total: selectedLeagueGames.length };
  }, [prefs.activeFilter, favoriteGames, activeSlateGames, selectedLeagueGames]);

  const radarGames = useMemo(() => {
    if (prefs.activeFilter === 'favorites') return favoriteGames;
    if (prefs.activeFilter !== 'all') return selectedLeagueGames;
    return [...favoriteGames, ...activeSlateGames];
  }, [prefs.activeFilter, favoriteGames, activeSlateGames, selectedLeagueGames]);

  const activePresetName = useMemo(() => {
    if (!activePresetId) return undefined;
    return (
      BUILT_IN_PRESETS.find((p) => p.id === activePresetId)?.name ??
      prefs.customPresets.find((p) => p.id === activePresetId)?.name
    );
  }, [activePresetId, prefs.customPresets]);

  const handleToggleExpand = (gameId: string) => {
    setExpandedGameId((prev) => (prev === gameId ? null : gameId));
  };

  const handleTestFlap = () => {
    let candidateId: string | undefined;
    if (prefs.activeFilter === 'all') {
      candidateId = favoriteGames[0]?.id ?? activeSlateGames[0]?.id;
    } else if (prefs.activeFilter === 'favorites') {
      candidateId = favoriteGames[0]?.id;
    } else {
      candidateId = selectedLeagueGames[0]?.id;
    }
    triggerTestFlap(candidateId);
  };

  const failedCodes = leagueErrors
    .map((e) => LEAGUE_BY_ID[e.leagueId].fidsCode)
    .join(', ');
  const anyUsingCache = leagueErrors.some((e) => e.usingCache);

  const selectedLeagueConfig =
    prefs.activeFilter !== 'all' && prefs.activeFilter !== 'favorites'
      ? LEAGUE_BY_ID[prefs.activeFilter]
      : null;

  const dateLabel = formatSelectedDateLabel(selectedDate, nowMs);

  const nextCountdownStrip =
    favoriteNextCountdowns.length > 0 ? (
      <div className="fids-next-strip" aria-label="Next game countdowns for pinned teams">
        <span className="fids-next-strip__label">NEXT UP:</span>
        {favoriteNextCountdowns.map(({ team, nextGame, label }) => {
          const opp = nextGame.away.abbr === team.abbr ? `vs ${nextGame.home.abbr}` : `@ ${nextGame.away.abbr}`;
          return (
            <span key={team.key} className="fids-next-chip">
              <strong>{team.abbr}</strong> {opp} &middot; <em>{label}</em>
            </span>
          );
        })}
      </div>
    ) : null;

  const shellClasses = [
    'fids-shell',
    prefs.density === 'compact' ? 'fids-shell--compact' : '',
    kioskMode ? 'fids-shell--kiosk' : '',
    kioskMode && cursorHidden ? 'fids-shell--cursor-hidden' : '',
    !kioskMode ? 'fids-shell--has-mobile-bar' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={shellClasses}
      data-theme={prefs.themeAccent}
      onTouchStart={handlePtrTouchStart}
      onTouchMove={handlePtrTouchMove}
      onTouchEnd={handlePtrTouchEnd}
    >
      {pullDistance > 0 && (
        <div
          className="fids-ptr-banner"
          style={{ height: `${Math.min(48, pullDistance)}px` }}
          role="status"
        >
          <span>{pullDistance >= 52 ? 'RELEASE TO REFRESH FEEDS' : 'PULL TO REFRESH...'}</span>
        </div>
      )}

      {!kioskMode && (
        <>
          <BoardHeader
            hasLiveGames={hasLiveGames}
            hasCrunchTimeGames={hasCrunchTimeGames}
            isRefreshing={isRefreshing}
            lastUpdated={lastUpdated}
            secondsUntilPoll={secondsUntilPoll}
            pollIntervalMs={pollIntervalMs}
            selectedDate={selectedDate}
            density={prefs.density}
            clock24h={prefs.clock24h}
            kioskMode={kioskMode}
            isFullscreen={isFullscreen}
            autoPage={prefs.autoPage}
            noSpoiler={prefs.noSpoiler}
            keepAwake={prefs.keepAwake}
            wakeLockActive={wakeLock.active}
            wakeLockMode={wakeLock.mode}
            pipOpen={miniPip.isOpen}
            picksCount={prefs.picks.length}
            picksRecordLabel={picksRecordLabel}
            presetsOpen={presetsOpen}
            activePresetName={activePresetName}
            syncStatus={cloudSync.status}
            configOpen={configOpen}
            onRefresh={manualRefresh}
            onToggleDensity={toggleDensity}
            onToggleKiosk={toggleKiosk}
            onToggleFullscreen={toggleFullscreen}
            onToggleAutoPage={toggleAutoPage}
            onToggleNoSpoiler={handleToggleNoSpoiler}
            onToggleKeepAwake={toggleKeepAwake}
            onTogglePip={() => {
              void miniPip.togglePip();
            }}
            onTogglePresets={() => setPresetsOpen((prev) => !prev)}
            onCyclePollSpeed={cyclePollSeconds}
            onOpenPicks={() => setPicksOpen(true)}
            onOpenRankings={() => setRankingsOpen(true)}
            onToggleConfig={() => setConfigOpen((prev) => !prev)}
          />

          {presetsOpen && (
            <PresetsBar
              customPresets={prefs.customPresets}
              activePresetId={activePresetId}
              onApplyPreset={handleApplyPreset}
              onSavePreset={handleSavePreset}
              onDeletePreset={handleDeletePreset}
              onClose={() => setPresetsOpen(false)}
            />
          )}

          <LeagueFilterBar
            activeFilter={prefs.activeFilter}
            visibleLeagues={prefs.visibleLeagues}
            activeCountsByLeague={activeCountsByLeague}
            liveCountsByLeague={liveCountsByLeague}
            autoHideEmptyLeagues={prefs.autoHideEmptyLeagues}
            liveOnly={prefs.liveOnly}
            selectedDate={selectedDate}
            searchQuery={searchQuery}
            broadcastFilter={broadcastFilter}
            availableChannels={availableChannels}
            favoritesCount={prefs.favoriteTeams.length}
            displayedLiveCount={displayedStats.live}
            displayedGameCount={displayedStats.total}
            onSelectFilter={(filter) => {
              setActiveFilter(filter);
              setActivePresetId(null);
              setExpandedGameId(null);
            }}
            onSelectDate={(dateParam) => {
              setSelectedDate(dateParam);
              if (dateParam !== null && prefs.liveOnly) {
                setLiveOnly(false);
              }
              setExpandedGameId(null);
            }}
            onToggleLiveOnly={handleToggleLiveOnly}
            onSearchChange={setSearchQuery}
            onSelectBroadcastFilter={(ch) => {
              setBroadcastFilter(ch);
              setExpandedGameId(null);
            }}
            onOpenConfig={() => setConfigOpen(true)}
          />

          {configOpen && (
            <ConfigTray
              visibleLeagues={prefs.visibleLeagues}
              favoriteTeams={prefs.favoriteTeams}
              favoritePlayers={prefs.favoritePlayers}
              favoriteKeys={favoriteKeys}
              allLoadedGames={allLoadedGames}
              density={prefs.density}
              autoHideEmptyLeagues={prefs.autoHideEmptyLeagues}
              liveOnly={prefs.liveOnly}
              noSpoiler={prefs.noSpoiler}
              autoPage={prefs.autoPage}
              autoPageSeconds={prefs.autoPageSeconds}
              pollSeconds={prefs.pollSeconds}
              alertsEnabled={prefs.alertsEnabled}
              chimeEnabled={prefs.chimeEnabled}
              flapSoundEnabled={prefs.flapSoundEnabled}
              paAnnouncerEnabled={prefs.paAnnouncerEnabled}
              keepAwake={prefs.keepAwake}
              clock24h={prefs.clock24h}
              themeAccent={prefs.themeAccent}
              wakeLockSupported={wakeLock.supported}
              wakeLockMode={wakeLock.mode}
              syncUser={cloudSync.user}
              syncStatus={cloudSync.status}
              syncError={cloudSync.errorMessage}
              syncPopupFallbackUrl={cloudSync.popupFallbackUrl}
              onToggleLeague={toggleVisibleLeague}
              onShowAllLeagues={setAllLeaguesVisible}
              onToggleFavorite={toggleFavoriteTeam}
              onToggleFavoritePlayer={toggleFavoritePlayer}
              onOpenPlayer={(target) => {
                setSelectedPlayer(target);
              }}
              onToggleDensity={toggleDensity}
              onToggleAutoHideEmpty={toggleAutoHideEmpty}
              onToggleLiveOnly={handleToggleLiveOnly}
              onToggleNoSpoiler={handleToggleNoSpoiler}
              onToggleAutoPage={toggleAutoPage}
              onSetAutoPageSeconds={setAutoPageSeconds}
              onSetPollSeconds={setPollSeconds}
              onSetAlertsEnabled={setAlertsEnabled}
              onToggleChimeEnabled={toggleChimeEnabled}
              onToggleFlapSound={toggleFlapSound}
              onTogglePaAnnouncer={togglePaAnnouncer}
              onToggleKeepAwake={toggleKeepAwake}
              onToggleClock24h={toggleClock24h}
              onSetThemeAccent={setThemeAccent}
              onToggleKiosk={toggleKiosk}
              onTestFlap={handleTestFlap}
              onSignIn={() => {
                void cloudSync.signIn();
              }}
              onSignOut={() => {
                void cloudSync.signOut();
              }}
            />
          )}
        </>
      )}

      {kioskMode && !cursorHidden && (
        <button
          type="button"
          className="fids-kiosk-exit"
          onClick={toggleKiosk}
          title="Exit kiosk mode (K or Esc)"
        >
          EXIT KIOSK (ESC)
        </button>
      )}

      <main className="fids-main">
        {leagueErrors.length > 0 && !kioskMode && (
          <div className="fids-alert-strip" role="status" id="feed-error-banner">
            <div className="fids-alert-strip__msg">
              <span className="fids-led fids-led--amber" aria-hidden="true" />
              <span>
                FEED NOTICE: {failedCodes} UNAVAILABLE
                {anyUsingCache ? ' — SHOWING CACHED BOARD' : ' — WILL RETRY AUTOMATICALLY'}
              </span>
            </div>
            <button type="button" className="fids-ctrl-btn" onClick={manualRefresh}>
              RETRY
            </button>
          </div>
        )}

        {hasLoadedOnce && !kioskMode && (
          <HeatRadarBar
            games={radarGames}
            deltas={deltas}
            noSpoiler={prefs.noSpoiler}
            onSelectGame={(id) => setFullscreenGameId(id)}
          />
        )}

        {!hasLoadedOnce && isRefreshing && (
          <section className="fids-board">
            <div className="fids-empty">
              <span>SYNCHRONIZING ESPN SCOREBOARD FEEDS...</span>
            </div>
          </section>
        )}

        {hasLoadedOnce && prefs.activeFilter === 'all' && (
          <>
            {favoriteGames.length > 0 ? (
              <ScoreboardTable
                id="favorites-board"
                sectionTitle="PRIORITY GATE // FAVORITES"
                sectionMeta={`${countLive(favoriteGames)} LIVE · ${favoriteGames.length} MATCH${favoriteGames.length === 1 ? '' : 'ES'}`}
                sectionAccent="amber"
                games={favoriteGames}
                deltas={deltas}
                expandedGameId={expandedGameId}
                favoriteKeys={favoriteKeys}
                nowMs={nowMs}
                noSpoiler={prefs.noSpoiler}
                revealedGameIds={revealedGameIds}
                userPicks={prefs.picks}
                extraHeaderContent={nextCountdownStrip}
                onToggleExpand={handleToggleExpand}
                onToggleFavorite={toggleFavoriteTeam}
                onFullscreenGame={setFullscreenGameId}
                onLivePatch={applyLiveSummaryPatch}
                onRevealGame={handleRevealGame}
                onOpenTeam={setSelectedTeam}
                onOpenPlayer={setSelectedPlayer}
                favoritePlayerIds={favoritePlayerIds}
                favoritePlayerNames={favoritePlayerNames}
                onTogglePick={togglePick}
              />
            ) : (
              <>
                {nextCountdownStrip && (
                  <section className="fids-board" aria-label="Pinned team countdowns">
                    {nextCountdownStrip}
                  </section>
                )}
                {!kioskMode && prefs.favoriteTeams.length === 0 && (
                  <div className="fids-tip-bar" id="favorites-tip-bar">
                    <span>
                      Click <strong>&#9734;</strong> on any card (or press <strong>S</strong>) to pin favorite teams to your top gate.
                    </span>
                    <button
                      type="button"
                      className="fids-link-btn"
                      onClick={() => setConfigOpen(true)}
                    >
                      OPEN CONFIG
                    </button>
                  </div>
                )}
              </>
            )}

            <ScoreboardTable
              id="active-board"
              sectionTitle={prefs.liveOnly ? 'DEPARTURES // LIVE NOW ONLY' : `DEPARTURES // ${dateLabel}`}
              sectionMeta={`${countLive(activeSlateGames)} LIVE · ${activeSlateGames.length} GAME${activeSlateGames.length === 1 ? '' : 'S'}`}
              games={activeSlateGames}
              deltas={deltas}
              expandedGameId={expandedGameId}
              favoriteKeys={favoriteKeys}
              nowMs={nowMs}
              groupByState={isToday && !prefs.liveOnly}
              foldOldFinals={isToday && !prefs.liveOnly}
              autoPage={prefs.autoPage}
              autoPageSeconds={prefs.autoPageSeconds}
              pageSize={6}
              noSpoiler={prefs.noSpoiler}
              revealedGameIds={revealedGameIds}
              userPicks={prefs.picks}
              onToggleExpand={handleToggleExpand}
              onToggleFavorite={toggleFavoriteTeam}
              onToggleAutoPage={toggleAutoPage}
              onFullscreenGame={setFullscreenGameId}
              onLivePatch={applyLiveSummaryPatch}
              onRevealGame={handleRevealGame}
              onOpenTeam={setSelectedTeam}
              onOpenPlayer={setSelectedPlayer}
              favoritePlayerIds={favoritePlayerIds}
              favoritePlayerNames={favoritePlayerNames}
              onTogglePick={togglePick}
              emptyContent={
                broadcastFilter ? (
                  <>
                    <span>No games currently listed on {broadcastFilter}.</span>
                    <button
                      type="button"
                      className="fids-ctrl-btn fids-ctrl-btn--active"
                      onClick={() => setBroadcastFilter('')}
                    >
                      CLEAR CHANNEL FILTER
                    </button>
                  </>
                ) : prefs.liveOnly ? (
                  <>
                    <span>No live games are being played right now for your selected leagues.</span>
                    <button
                      type="button"
                      className="fids-ctrl-btn fids-ctrl-btn--active"
                      onClick={() => setLiveOnly(false)}
                    >
                      SHOW ALL GAMES
                    </button>
                  </>
                ) : (
                  <>
                    <span>
                      {isToday
                        ? 'No games inside the active 36h / +48h window for your selected leagues.'
                        : `No games scheduled for ${dateLabel.toLowerCase()} across your selected leagues.`}
                    </span>
                    <span>
                      Select an individual league tab or switch dates above to inspect more slates.
                    </span>
                  </>
                )
              }
            />
          </>
        )}

        {hasLoadedOnce && prefs.activeFilter === 'favorites' && (
          <ScoreboardTable
            id="favorites-board"
            sectionTitle={prefs.liveOnly ? 'PRIORITY GATE // LIVE FAVORITES' : 'PRIORITY GATE // FAVORITES'}
            sectionMeta={`${prefs.favoriteTeams.length} PINNED · ${favoriteGames.length} MATCH${favoriteGames.length === 1 ? '' : 'ES'}`}
            sectionAccent="amber"
            games={favoriteGames}
            deltas={deltas}
            expandedGameId={expandedGameId}
            favoriteKeys={favoriteKeys}
            nowMs={nowMs}
            groupByState={isToday && !prefs.liveOnly}
            noSpoiler={prefs.noSpoiler}
            revealedGameIds={revealedGameIds}
            userPicks={prefs.picks}
            extraHeaderContent={nextCountdownStrip}
            onToggleExpand={handleToggleExpand}
            onToggleFavorite={toggleFavoriteTeam}
            onFullscreenGame={setFullscreenGameId}
            onLivePatch={applyLiveSummaryPatch}
            onRevealGame={handleRevealGame}
            onOpenTeam={setSelectedTeam}
            onOpenPlayer={setSelectedPlayer}
            favoritePlayerIds={favoritePlayerIds}
            favoritePlayerNames={favoritePlayerNames}
            onTogglePick={togglePick}
            emptyContent={
              prefs.liveOnly && prefs.favoriteTeams.length > 0 ? (
                <>
                  <span>None of your pinned teams are playing live right now.</span>
                  <button
                    type="button"
                    className="fids-ctrl-btn fids-ctrl-btn--active"
                    onClick={() => setLiveOnly(false)}
                  >
                    SHOW ALL GAMES
                  </button>
                </>
              ) : prefs.favoriteTeams.length === 0 ? (
                <>
                  <span>No favorite teams pinned yet. Pick from active clubs below or click &#9734; on any card:</span>
                  {quickPinSuggestions.length > 0 && (
                    <div className="fids-chip-list">
                      {quickPinSuggestions.map((team) => (
                        <button
                          key={team.key}
                          type="button"
                          className="fids-chip fids-chip--add"
                          onClick={() => toggleFavoriteTeam(team)}
                        >
                          &#9734; {LEAGUE_BY_ID[team.leagueId].fidsCode} {team.abbr}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <span>
                  None of your pinned teams have games on this date.
                </span>
              )
            }
          />
        )}

        {hasLoadedOnce && selectedLeagueConfig && (
          <ScoreboardTable
            id="league-board"
            sectionTitle={
              prefs.liveOnly
                ? `${selectedLeagueConfig.label.toUpperCase()} // LIVE ONLY`
                : `${selectedLeagueConfig.label.toUpperCase()} // ${selectedLeagueConfig.fidsCode} BOARD`
            }
            sectionMeta={
              isNextSlateOnly
                ? `NEXT SLATE · ${selectedLeagueGames.length} GAME${selectedLeagueGames.length === 1 ? '' : 'S'}`
                : `${countLive(selectedLeagueGames)} LIVE · ${selectedLeagueGames.length} GAME${selectedLeagueGames.length === 1 ? '' : 'S'}`
            }
            games={selectedLeagueGames}
            deltas={deltas}
            expandedGameId={expandedGameId}
            favoriteKeys={favoriteKeys}
            nowMs={nowMs}
            groupByState={isToday && !prefs.liveOnly}
            foldOldFinals={isToday && !prefs.liveOnly}
            autoPage={prefs.autoPage}
            autoPageSeconds={prefs.autoPageSeconds}
            pageSize={6}
            noSpoiler={prefs.noSpoiler}
            revealedGameIds={revealedGameIds}
            userPicks={prefs.picks}
            onToggleExpand={handleToggleExpand}
            onToggleFavorite={toggleFavoriteTeam}
            onToggleAutoPage={toggleAutoPage}
            onFullscreenGame={setFullscreenGameId}
            onLivePatch={applyLiveSummaryPatch}
            onRevealGame={handleRevealGame}
            onOpenTeam={setSelectedTeam}
            onOpenPlayer={setSelectedPlayer}
            favoritePlayerIds={favoritePlayerIds}
            favoritePlayerNames={favoritePlayerNames}
            onTogglePick={togglePick}
            emptyContent={
              prefs.liveOnly ? (
                <>
                  <span>No live {selectedLeagueConfig.label} games right now.</span>
                  <button
                    type="button"
                    className="fids-ctrl-btn fids-ctrl-btn--active"
                    onClick={() => setLiveOnly(false)}
                  >
                    SHOW ALL GAMES
                  </button>
                </>
              ) : (
                <span>
                  No {selectedLeagueConfig.label} events returned for this date.
                </span>
              )
            }
          />
        )}
      </main>

      {fullscreenGameId && (() => {
        const fsGames =
          prefs.activeFilter === 'all'
            ? [...favoriteGames, ...activeSlateGames]
            : prefs.activeFilter === 'favorites'
              ? favoriteGames
              : selectedLeagueGames;
        const pool = fsGames.some((g) => g.id === fullscreenGameId) ? fsGames : allLoadedGames;
        const fsGame = pool.find((g) => g.id === fullscreenGameId);
        if (!fsGame) return null;
        return (
          <GameFullscreenOverlay
            game={fsGame}
            delta={deltas[fsGame.id]}
            games={pool}
            deltas={deltas}
            keepAwake={prefs.keepAwake}
            wakeLockSupported={wakeLock.supported}
            noSpoiler={prefs.noSpoiler}
            revealedGameIds={revealedGameIds}
            onToggleKeepAwake={toggleKeepAwake}
            onSelectGame={setFullscreenGameId}
            onLivePatch={applyLiveSummaryPatch}
            onOpenPlayer={setSelectedPlayer}
            onRevealGame={handleRevealGame}
            onClose={() => setFullscreenGameId(null)}
          />
        );
      })()}

      {rankingsOpen && (
        <RankingsDrawer
          initialLeague={selectedLeagueConfig?.id ?? 'cbb'}
          favoriteKeys={favoriteKeys}
          noSpoiler={prefs.noSpoiler}
          onToggleFavorite={toggleFavoriteTeam}
          onOpenTeam={(target) => {
            setSelectedTeam(target);
          }}
          onClose={() => setRankingsOpen(false)}
        />
      )}

      {picksOpen && (
        <PicksDrawer
          picks={prefs.picks}
          gamesById={gamesById}
          noSpoiler={prefs.noSpoiler}
          onRemovePick={removePick}
          onClearSettled={clearSettledPicks}
          onSelectGame={(id) => setFullscreenGameId(id)}
          onClose={() => setPicksOpen(false)}
        />
      )}

      {selectedTeam && (
        <TeamProfileModal
          target={selectedTeam}
          isFavorited={favoriteKeys.has(makeFavoriteKey(selectedTeam.leagueId, selectedTeam.abbr))}
          onToggleFavorite={toggleFavoriteTeam}
          onClose={() => setSelectedTeam(null)}
        />
      )}

      {selectedPlayer && (
        <PlayerProfileModal
          target={selectedPlayer}
          isFavorited={favoritePlayerKeys.has(
            makeFavoritePlayerKey(selectedPlayer.leagueId, selectedPlayer.athleteId),
          )}
          onToggleFavoritePlayer={toggleFavoritePlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      <MiniPipTicker
        games={allLoadedGames}
        favoriteKeys={favoriteKeys}
        noSpoiler={prefs.noSpoiler}
        pipContainer={miniPip.pipContainer}
        dockOpen={miniPip.dockOpen}
        isExternalWindow={miniPip.isExternalWindow}
        onSelectGame={(id) => setFullscreenGameId(id)}
        onClose={miniPip.closePip}
      />

      {!kioskMode && (
        <>
          <HeadlinesTicker
            games={allLoadedGames}
            noSpoiler={prefs.noSpoiler}
            onSelectGame={(id) => setFullscreenGameId(id)}
          />
          <footer className="fids-footer">
            <span>DATA: ESPN PUBLIC SCOREBOARD JSON &middot; NO API KEY REQUIRED</span>
            <span>CLICK ANY CARD FOR TELEMETRY &amp; BOX SCORE &middot; CLICK TEAM FOR SCHEDULE</span>
          </footer>
          <MobileBottomBar
            activeFilter={prefs.activeFilter}
            liveOnly={prefs.liveOnly}
            favoritesCount={prefs.favoriteTeams.length}
            picksCount={prefs.picks.length}
            onSelectFilter={(filter) => {
              setActiveFilter(filter);
              setExpandedGameId(null);
            }}
            onToggleLiveOnly={handleToggleLiveOnly}
            onOpenPicks={() => setPicksOpen(true)}
            onOpenRankings={() => setRankingsOpen(true)}
          />
        </>
      )}
    </div>
  );
}

export default App;
