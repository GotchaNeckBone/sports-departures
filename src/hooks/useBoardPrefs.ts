import { useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_LEAGUE_IDS } from '../config/leagues';
import { loadPrefs, savePrefs } from '../services/cache';
import { makeFavoriteKey, makeFavoritePlayerKey } from '../types/sports';
import type {
  BoardFilter,
  BoardPreset,
  FavoritePlayer,
  FavoriteTeam,
  LeagueId,
  PersistedPrefs,
  PollSpeedOption,
  ThemeAccent,
  UserPick,
} from '../types/sports';

export function useBoardPrefs() {
  const [prefs, setPrefs] = useState<PersistedPrefs>(() => loadPrefs());

  useEffect(() => {
    savePrefs(prefs);
  }, [prefs]);

  const favoriteKeys = useMemo(
    () => new Set(prefs.favoriteTeams.map((t) => t.key)),
    [prefs.favoriteTeams],
  );

  const favoritePlayerKeys = useMemo(
    () => new Set(prefs.favoritePlayers.map((p) => p.key)),
    [prefs.favoritePlayers],
  );

  const favoritePlayerIds = useMemo(
    () => new Set(prefs.favoritePlayers.map((p) => p.id)),
    [prefs.favoritePlayers],
  );

  const favoritePlayerNames = useMemo(
    () => new Set(prefs.favoritePlayers.map((p) => p.name.trim().toLowerCase())),
    [prefs.favoritePlayers],
  );

  const toggleFavoritePlayer = useCallback((player: Omit<FavoritePlayer, 'key'> & { key?: string }) => {
    const key = player.key ?? makeFavoritePlayerKey(player.leagueId, player.id);
    setPrefs((prev) => {
      const exists = prev.favoritePlayers.some((p) => p.key === key);
      const favoritePlayers = exists
        ? prev.favoritePlayers.filter((p) => p.key !== key)
        : [
            {
              key,
              id: player.id.trim(),
              leagueId: player.leagueId,
              name: player.name,
              teamAbbr: player.teamAbbr,
              position: player.position,
              headshot: player.headshot,
            },
            ...prev.favoritePlayers,
          ].slice(0, 30);
      return { ...prev, favoritePlayers };
    });
  }, []);

  const toggleFavoriteTeam = useCallback((team: Omit<FavoriteTeam, 'key'> & { key?: string }) => {
    const key = team.key ?? makeFavoriteKey(team.leagueId, team.abbr);
    setPrefs((prev) => {
      const exists = prev.favoriteTeams.some((t) => t.key === key);
      const favoriteTeams = exists
        ? prev.favoriteTeams.filter((t) => t.key !== key)
        : [
            ...prev.favoriteTeams,
            {
              key,
              leagueId: team.leagueId,
              abbr: team.abbr.toUpperCase(),
              name: team.name,
            },
          ];
      return { ...prev, favoriteTeams };
    });
  }, []);

  const isTeamFavorited = useCallback(
    (leagueId: LeagueId, abbr: string) => favoriteKeys.has(makeFavoriteKey(leagueId, abbr)),
    [favoriteKeys],
  );

  const toggleVisibleLeague = useCallback((leagueId: LeagueId) => {
    setPrefs((prev) => {
      const isVisible = prev.visibleLeagues.includes(leagueId);
      if (isVisible && prev.visibleLeagues.length <= 1) {
        return prev;
      }
      const visibleLeagues = isVisible
        ? prev.visibleLeagues.filter((id) => id !== leagueId)
        : ALL_LEAGUE_IDS.filter((id) => id === leagueId || prev.visibleLeagues.includes(id));

      const activeFilter =
        prev.activeFilter !== 'all' &&
        prev.activeFilter !== 'favorites' &&
        !visibleLeagues.includes(prev.activeFilter)
          ? 'all'
          : prev.activeFilter;

      return { ...prev, visibleLeagues, activeFilter };
    });
  }, []);

  const setAllLeaguesVisible = useCallback(() => {
    setPrefs((prev) => ({ ...prev, visibleLeagues: [...ALL_LEAGUE_IDS] }));
  }, []);

  const setActiveFilter = useCallback((activeFilter: BoardFilter) => {
    setPrefs((prev) => ({ ...prev, activeFilter }));
  }, []);

  const toggleDensity = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      density: prev.density === 'standard' ? 'compact' : 'standard',
    }));
  }, []);

  const toggleAutoHideEmpty = useCallback(() => {
    setPrefs((prev) => ({ ...prev, autoHideEmptyLeagues: !prev.autoHideEmptyLeagues }));
  }, []);

  const toggleLiveOnly = useCallback(() => {
    setPrefs((prev) => ({ ...prev, liveOnly: !prev.liveOnly }));
  }, []);

  const setLiveOnly = useCallback((liveOnly: boolean) => {
    setPrefs((prev) => ({ ...prev, liveOnly }));
  }, []);

  const toggleAutoPage = useCallback(() => {
    setPrefs((prev) => ({ ...prev, autoPage: !prev.autoPage }));
  }, []);

  const setAutoPageSeconds = useCallback((seconds: number) => {
    const clamped = Math.max(5, Math.min(60, Math.round(seconds)));
    setPrefs((prev) => ({ ...prev, autoPageSeconds: clamped }));
  }, []);

  const setPollSeconds = useCallback((pollSeconds: PollSpeedOption) => {
    setPrefs((prev) => ({ ...prev, pollSeconds }));
  }, []);

  const cyclePollSeconds = useCallback(() => {
    const order: PollSpeedOption[] = [15, 10, 5, 60, 30];
    setPrefs((prev) => {
      const idx = order.indexOf(prev.pollSeconds);
      const next = order[(idx + 1) % order.length] ?? 10;
      return { ...prev, pollSeconds: next };
    });
  }, []);

  const setAlertsEnabled = useCallback((enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, alertsEnabled: enabled }));
  }, []);

  const toggleChimeEnabled = useCallback(() => {
    setPrefs((prev) => ({ ...prev, chimeEnabled: !prev.chimeEnabled }));
  }, []);

  const toggleFlapSound = useCallback(() => {
    setPrefs((prev) => ({ ...prev, flapSoundEnabled: !prev.flapSoundEnabled }));
  }, []);

  const togglePaAnnouncer = useCallback(() => {
    setPrefs((prev) => ({ ...prev, paAnnouncerEnabled: !prev.paAnnouncerEnabled }));
  }, []);

  const toggleKeepAwake = useCallback(() => {
    setPrefs((prev) => ({ ...prev, keepAwake: !prev.keepAwake }));
  }, []);

  const toggleClock24h = useCallback(() => {
    setPrefs((prev) => ({ ...prev, clock24h: !prev.clock24h }));
  }, []);

  const setThemeAccent = useCallback((themeAccent: ThemeAccent) => {
    setPrefs((prev) => ({ ...prev, themeAccent }));
  }, []);

  const toggleNoSpoiler = useCallback(() => {
    setPrefs((prev) => ({ ...prev, noSpoiler: !prev.noSpoiler }));
  }, []);

  const togglePick = useCallback((pick: UserPick) => {
    setPrefs((prev) => {
      const exists = prev.picks.some((p) => p.id === pick.id);
      if (exists) {
        return { ...prev, picks: prev.picks.filter((p) => p.id !== pick.id) };
      }
      return { ...prev, picks: [pick, ...prev.picks].slice(0, 40) };
    });
  }, []);

  const removePick = useCallback((pickId: string) => {
    setPrefs((prev) => ({ ...prev, picks: prev.picks.filter((p) => p.id !== pickId) }));
  }, []);

  const clearSettledPicks = useCallback((settledIds: Set<string>) => {
    setPrefs((prev) => ({ ...prev, picks: prev.picks.filter((p) => !settledIds.has(p.id)) }));
  }, []);

  const applyPreset = useCallback((preset: BoardPreset) => {
    setPrefs((prev) => ({
      ...prev,
      visibleLeagues:
        preset.visibleLeagues.length > 0 ? [...preset.visibleLeagues] : prev.visibleLeagues,
      activeFilter: preset.activeFilter,
      liveOnly: preset.liveOnly,
      density: preset.density,
      pollSeconds: preset.pollSeconds,
      autoPage: preset.autoPage,
      themeAccent: preset.themeAccent,
      noSpoiler: preset.noSpoiler,
    }));
  }, []);

  const saveCustomPreset = useCallback((rawName: string, broadcastFilter = '') => {
    const name = rawName.trim().toUpperCase().slice(0, 28);
    if (!name) return;
    setPrefs((prev) => {
      const slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'preset';
      const id = `custom-${slug}`;
      const nextPreset: BoardPreset = {
        id,
        name,
        visibleLeagues: [...prev.visibleLeagues],
        activeFilter: prev.activeFilter,
        liveOnly: prev.liveOnly,
        density: prev.density,
        pollSeconds: prev.pollSeconds,
        autoPage: prev.autoPage,
        themeAccent: prev.themeAccent,
        noSpoiler: prev.noSpoiler,
        broadcastFilter,
      };
      const filtered = prev.customPresets.filter(
        (p) => p.name.trim().toUpperCase() !== name && p.id !== id,
      );
      return {
        ...prev,
        customPresets: [nextPreset, ...filtered].slice(0, 12),
      };
    });
  }, []);

  const deleteCustomPreset = useCallback((presetId: string) => {
    setPrefs((prev) => ({
      ...prev,
      customPresets: prev.customPresets.filter((p) => p.id !== presetId),
    }));
  }, []);

  const replaceSyncedPrefs = useCallback((partial: Partial<PersistedPrefs>) => {
    setPrefs((prev) => ({
      ...prev,
      favoriteTeams: Array.isArray(partial.favoriteTeams) ? partial.favoriteTeams : prev.favoriteTeams,
      favoritePlayers: Array.isArray(partial.favoritePlayers)
        ? partial.favoritePlayers.slice(0, 30)
        : prev.favoritePlayers,
      visibleLeagues:
        Array.isArray(partial.visibleLeagues) && partial.visibleLeagues.length > 0
          ? partial.visibleLeagues
          : prev.visibleLeagues,
      density:
        partial.density === 'standard' || partial.density === 'compact'
          ? partial.density
          : prev.density,
      autoHideEmptyLeagues:
        typeof partial.autoHideEmptyLeagues === 'boolean'
          ? partial.autoHideEmptyLeagues
          : prev.autoHideEmptyLeagues,
      liveOnly: typeof partial.liveOnly === 'boolean' ? partial.liveOnly : prev.liveOnly,
      autoPage: typeof partial.autoPage === 'boolean' ? partial.autoPage : prev.autoPage,
      autoPageSeconds:
        typeof partial.autoPageSeconds === 'number' ? partial.autoPageSeconds : prev.autoPageSeconds,
      pollSeconds:
        partial.pollSeconds === 5 ||
        partial.pollSeconds === 10 ||
        partial.pollSeconds === 15 ||
        partial.pollSeconds === 30 ||
        partial.pollSeconds === 60
          ? partial.pollSeconds
          : prev.pollSeconds,
      alertsEnabled:
        typeof partial.alertsEnabled === 'boolean' ? partial.alertsEnabled : prev.alertsEnabled,
      chimeEnabled:
        typeof partial.chimeEnabled === 'boolean' ? partial.chimeEnabled : prev.chimeEnabled,
      flapSoundEnabled:
        typeof partial.flapSoundEnabled === 'boolean'
          ? partial.flapSoundEnabled
          : prev.flapSoundEnabled,
      paAnnouncerEnabled:
        typeof partial.paAnnouncerEnabled === 'boolean'
          ? partial.paAnnouncerEnabled
          : prev.paAnnouncerEnabled,
      keepAwake: typeof partial.keepAwake === 'boolean' ? partial.keepAwake : prev.keepAwake,
      clock24h: typeof partial.clock24h === 'boolean' ? partial.clock24h : prev.clock24h,
      themeAccent:
        partial.themeAccent === 'amber' ||
        partial.themeAccent === 'green' ||
        partial.themeAccent === 'ice' ||
        partial.themeAccent === 'oled'
          ? partial.themeAccent
          : prev.themeAccent,
      noSpoiler: typeof partial.noSpoiler === 'boolean' ? partial.noSpoiler : prev.noSpoiler,
      picks: Array.isArray(partial.picks) ? partial.picks.slice(0, 40) : prev.picks,
      customPresets: Array.isArray(partial.customPresets)
        ? partial.customPresets.slice(0, 12)
        : prev.customPresets,
    }));
  }, []);

  return {
    prefs,
    favoriteKeys,
    favoritePlayerKeys,
    favoritePlayerIds,
    favoritePlayerNames,
    toggleFavoriteTeam,
    toggleFavoritePlayer,
    isTeamFavorited,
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
  };
}
