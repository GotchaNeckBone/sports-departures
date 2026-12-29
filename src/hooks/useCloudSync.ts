import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import type { Unsubscribe } from 'firebase/firestore';
import { isLeagueId } from '../config/leagues';
import { isValidBoardPreset } from '../services/cache';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../services/firebase';
import type {
  BoardPreset,
  FavoritePlayer,
  FavoriteTeam,
  LeagueId,
  PersistedPrefs,
  PickKind,
  UserPick,
} from '../types/sports';

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'error';

const VALID_PICK_KINDS: PickKind[] = [
  'away-spread',
  'home-spread',
  'over',
  'under',
  'away-ml',
  'home-ml',
];

interface CloudSyncOptions {
  prefs: PersistedPrefs;
  onRemotePrefs: (remote: Partial<PersistedPrefs>) => void;
}

function sanitizeFavorites(raw: unknown): FavoriteTeam[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is FavoriteTeam => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Record<string, unknown>;
      return (
        typeof c.key === 'string' &&
        typeof c.leagueId === 'string' &&
        isLeagueId(c.leagueId) &&
        typeof c.abbr === 'string' &&
        typeof c.name === 'string'
      );
    })
    .slice(0, 50);
}

function sanitizeFavoritePlayers(raw: unknown): FavoritePlayer[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is FavoritePlayer => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Record<string, unknown>;
      return (
        typeof c.key === 'string' &&
        typeof c.id === 'string' &&
        typeof c.leagueId === 'string' &&
        isLeagueId(c.leagueId) &&
        typeof c.name === 'string' &&
        (c.teamAbbr === undefined || typeof c.teamAbbr === 'string') &&
        (c.position === undefined || typeof c.position === 'string') &&
        (c.headshot === undefined || typeof c.headshot === 'string')
      );
    })
    .slice(0, 30);
}

function sanitizePicks(raw: unknown): UserPick[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is UserPick => {
      if (!item || typeof item !== 'object') return false;
      const c = item as Record<string, unknown>;
      return (
        typeof c.id === 'string' &&
        typeof c.gameId === 'string' &&
        typeof c.leagueId === 'string' &&
        isLeagueId(c.leagueId) &&
        typeof c.matchup === 'string' &&
        typeof c.kind === 'string' &&
        VALID_PICK_KINDS.includes(c.kind as PickKind) &&
        typeof c.selectionLabel === 'string' &&
        (c.lineValue === undefined || (typeof c.lineValue === 'number' && Number.isFinite(c.lineValue))) &&
        (c.odds === undefined || typeof c.odds === 'string') &&
        typeof c.createdAt === 'number' &&
        Number.isFinite(c.createdAt)
      );
    })
    .slice(0, 40);
}

function sanitizePresets(raw: unknown): BoardPreset[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter(isValidBoardPreset).slice(0, 12);
}

function sanitizeLeagues(raw: unknown): LeagueId[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw.filter((id): id is LeagueId => typeof id === 'string' && isLeagueId(id));
  return list.length > 0 ? Array.from(new Set(list)).slice(0, 25) : undefined;
}

function serializeForCompare(p: PersistedPrefs): string {
  return JSON.stringify({
    favoriteTeams: p.favoriteTeams,
    favoritePlayers: p.favoritePlayers,
    visibleLeagues: p.visibleLeagues,
    density: p.density,
    autoHideEmptyLeagues: p.autoHideEmptyLeagues,
    liveOnly: p.liveOnly,
    autoPage: p.autoPage,
    autoPageSeconds: p.autoPageSeconds,
    pollSeconds: p.pollSeconds,
    alertsEnabled: p.alertsEnabled,
    chimeEnabled: p.chimeEnabled,
    flapSoundEnabled: p.flapSoundEnabled,
    paAnnouncerEnabled: p.paAnnouncerEnabled,
    keepAwake: p.keepAwake,
    clock24h: p.clock24h,
    themeAccent: p.themeAccent,
    noSpoiler: p.noSpoiler,
    picks: p.picks,
    customPresets: p.customPresets,
  });
}

export function useCloudSync({ prefs, onRemotePrefs }: CloudSyncOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<SyncStatus>('off');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [popupFallbackUrl, setPopupFallbackUrl] = useState<string | null>(null);

  const lastSyncedJsonRef = useRef<string>('');
  const prefsRef = useRef<PersistedPrefs>(prefs);
  const onRemotePrefsRef = useRef(onRemotePrefs);
  const hasHydratedRemoteRef = useRef(false);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  useEffect(() => {
    onRemotePrefsRef.current = onRemotePrefs;
  }, [onRemotePrefs]);

  useEffect(() => {
    let unsubDoc: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      unsubDoc?.();
      unsubDoc = null;
      setUser(nextUser);
      hasHydratedRemoteRef.current = false;

      if (!nextUser) {
        setStatus('off');
        setErrorMessage(null);
        return;
      }

      setStatus('syncing');
      const userDocPath = `users/${nextUser.uid}`;
      const userDocRef = doc(db, 'users', nextUser.uid);

      unsubDoc = onSnapshot(
        userDocRef,
        (snap) => {
          setErrorMessage(null);
          if (snap.exists()) {
            const data = snap.data() as Record<string, unknown>;
            const remotePartial: Partial<PersistedPrefs> = {
              favoriteTeams: sanitizeFavorites(data.favoriteTeams),
              favoritePlayers: sanitizeFavoritePlayers(data.favoritePlayers),
              visibleLeagues: sanitizeLeagues(data.visibleLeagues),
              density:
                data.density === 'standard' || data.density === 'compact'
                  ? data.density
                  : undefined,
              autoHideEmptyLeagues:
                typeof data.autoHideEmptyLeagues === 'boolean'
                  ? data.autoHideEmptyLeagues
                  : undefined,
              liveOnly: typeof data.liveOnly === 'boolean' ? data.liveOnly : undefined,
              autoPage: typeof data.autoPage === 'boolean' ? data.autoPage : undefined,
              autoPageSeconds:
                typeof data.autoPageSeconds === 'number' ? data.autoPageSeconds : undefined,
              pollSeconds:
                data.pollSeconds === 5 ||
                data.pollSeconds === 10 ||
                data.pollSeconds === 15 ||
                data.pollSeconds === 30 ||
                data.pollSeconds === 60
                  ? data.pollSeconds
                  : undefined,
              alertsEnabled:
                typeof data.alertsEnabled === 'boolean' ? data.alertsEnabled : undefined,
              chimeEnabled:
                typeof data.chimeEnabled === 'boolean' ? data.chimeEnabled : undefined,
              flapSoundEnabled:
                typeof data.flapSoundEnabled === 'boolean' ? data.flapSoundEnabled : undefined,
              paAnnouncerEnabled:
                typeof data.paAnnouncerEnabled === 'boolean' ? data.paAnnouncerEnabled : undefined,
              keepAwake: typeof data.keepAwake === 'boolean' ? data.keepAwake : undefined,
              clock24h: typeof data.clock24h === 'boolean' ? data.clock24h : undefined,
              themeAccent:
                data.themeAccent === 'amber' ||
                data.themeAccent === 'green' ||
                data.themeAccent === 'ice' ||
                data.themeAccent === 'oled'
                  ? data.themeAccent
                  : undefined,
              noSpoiler: typeof data.noSpoiler === 'boolean' ? data.noSpoiler : undefined,
              picks: sanitizePicks(data.picks),
              customPresets: sanitizePresets(data.customPresets),
            };
            const merged = { ...prefsRef.current, ...remotePartial };
            lastSyncedJsonRef.current = serializeForCompare(merged);
            hasHydratedRemoteRef.current = true;
            onRemotePrefsRef.current(remotePartial);
            setStatus('synced');
          } else {
            // Seed cloud doc from current local prefs on first sign-in
            hasHydratedRemoteRef.current = true;
            const current = prefsRef.current;
            const serialized = serializeForCompare(current);
            lastSyncedJsonRef.current = serialized;
            void setDoc(userDocRef, {
              favoriteTeams: current.favoriteTeams.slice(0, 50),
              favoritePlayers: current.favoritePlayers.slice(0, 30),
              visibleLeagues: current.visibleLeagues.slice(0, 25),
              density: current.density,
              autoHideEmptyLeagues: current.autoHideEmptyLeagues,
              liveOnly: current.liveOnly,
              autoPage: current.autoPage,
              autoPageSeconds: current.autoPageSeconds,
              pollSeconds: current.pollSeconds,
              alertsEnabled: current.alertsEnabled,
              chimeEnabled: current.chimeEnabled,
              flapSoundEnabled: current.flapSoundEnabled,
              paAnnouncerEnabled: current.paAnnouncerEnabled,
              keepAwake: current.keepAwake,
              clock24h: current.clock24h,
              themeAccent: current.themeAccent,
              noSpoiler: current.noSpoiler,
              picks: current.picks.slice(0, 40),
              customPresets: current.customPresets.slice(0, 12),
              updatedAt: serverTimestamp(),
            })
              .then(() => setStatus('synced'))
              .catch((err) => {
                setStatus('error');
                setErrorMessage('Could not initialize synced preferences.');
                handleFirestoreError(err, OperationType.WRITE, userDocPath);
              });
          }
        },
        (err) => {
          setStatus('error');
          setErrorMessage('Unable to sync right now.');
          handleFirestoreError(err, OperationType.GET, userDocPath);
        },
      );
    });

    return () => {
      unsubDoc?.();
      unsubAuth();
    };
  }, []);

  // Push local changes to Firestore whenever prefs change after initial hydration
  useEffect(() => {
    if (!user || !hasHydratedRemoteRef.current) return;
    const serialized = serializeForCompare(prefs);
    if (serialized === lastSyncedJsonRef.current) return;

    const timer = window.setTimeout(() => {
      lastSyncedJsonRef.current = serialized;
      setStatus('syncing');
      const userDocPath = `users/${user.uid}`;
      const userDocRef = doc(db, 'users', user.uid);
      void setDoc(
        userDocRef,
        {
          favoriteTeams: prefs.favoriteTeams.slice(0, 50),
          favoritePlayers: prefs.favoritePlayers.slice(0, 30),
          visibleLeagues: prefs.visibleLeagues.slice(0, 25),
          density: prefs.density,
          autoHideEmptyLeagues: prefs.autoHideEmptyLeagues,
          liveOnly: prefs.liveOnly,
          autoPage: prefs.autoPage,
          autoPageSeconds: prefs.autoPageSeconds,
          pollSeconds: prefs.pollSeconds,
          alertsEnabled: prefs.alertsEnabled,
          chimeEnabled: prefs.chimeEnabled,
          flapSoundEnabled: prefs.flapSoundEnabled,
          paAnnouncerEnabled: prefs.paAnnouncerEnabled,
          keepAwake: prefs.keepAwake,
          clock24h: prefs.clock24h,
          themeAccent: prefs.themeAccent,
          noSpoiler: prefs.noSpoiler,
          picks: prefs.picks.slice(0, 40),
          customPresets: prefs.customPresets.slice(0, 12),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      )
        .then(() => setStatus('synced'))
        .catch((err) => {
          setStatus('error');
          setErrorMessage('Failed to save changes to cloud.');
          handleFirestoreError(err, OperationType.UPDATE, userDocPath);
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [prefs, user]);

  const signIn = useCallback(async () => {
    setErrorMessage(null);
    setPopupFallbackUrl(null);
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return;
    }

    if (window.self !== window.top) {
      setPopupFallbackUrl(standaloneUrl.toString());
      setErrorMessage('Open this app in a browser tab to sign in.');
      return;
    }

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setPopupFallbackUrl(standaloneUrl.toString());
        setErrorMessage('Sign-in popup could not complete. Open in browser to sign in.');
      } else {
        setErrorMessage('Sign-in failed. Please try again.');
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setErrorMessage(null);
    setPopupFallbackUrl(null);
    try {
      await signOut(auth);
    } catch {
      setErrorMessage('Could not sign out cleanly.');
    }
  }, []);

  return {
    user,
    status,
    errorMessage,
    popupFallbackUrl,
    signIn,
    signOut: signOutUser,
  };
}
