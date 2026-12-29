import { useEffect, useState } from 'react';

export type WakeLockMode = 'wakelock' | 'fallback' | 'off';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

const FALLBACK_VIDEO_SRC = '/keep-awake.mp4';

function createSilentVideo(): HTMLVideoElement {
  const video = document.createElement('video');
  video.src = FALLBACK_VIDEO_SRC;
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.setAttribute('muted', '');
  video.setAttribute('aria-hidden', 'true');
  video.disablePictureInPicture = true;
  video.style.position = 'fixed';
  video.style.width = '1px';
  video.style.height = '1px';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  video.style.bottom = '0';
  video.style.right = '0';
  video.style.zIndex = '-1';
  document.body.appendChild(video);
  return video;
}

export function useWakeLock(enabled: boolean): {
  supported: boolean;
  active: boolean;
  mode: WakeLockMode;
} {
  const [active, setActive] = useState(false);
  const [mode, setMode] = useState<WakeLockMode>('off');
  const hasNative =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const supported = typeof document !== 'undefined';

  useEffect(() => {
    if (!enabled || !supported) {
      return;
    }

    let sentinel: WakeLockSentinelLike | null = null;
    let video: HTMLVideoElement | null = null;
    let cancelled = false;
    let gestureRetryAttached = false;

    const cleanupVideo = () => {
      if (video) {
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        video = null;
      }
    };

    const startFallbackVideo = async () => {
      if (cancelled) return false;
      try {
        if (!video) {
          video = createSilentVideo();
        }
        await video.play();
        if (cancelled) {
          cleanupVideo();
          return false;
        }
        setMode('fallback');
        setActive(true);
        return true;
      } catch {
        return false;
      }
    };

    const detachGestureRetry = () => {
      if (!gestureRetryAttached) return;
      gestureRetryAttached = false;
      window.removeEventListener('pointerdown', handleGestureRetry);
      window.removeEventListener('keydown', handleGestureRetry);
    };

    const handleGestureRetry = () => {
      detachGestureRetry();
      void acquire();
    };

    const attachGestureRetry = () => {
      if (cancelled || gestureRetryAttached) return;
      gestureRetryAttached = true;
      window.addEventListener('pointerdown', handleGestureRetry, { passive: true });
      window.addEventListener('keydown', handleGestureRetry, { passive: true });
    };

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;

      if (hasNative) {
        try {
          const nav = navigator as Navigator & {
            wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
          };
          sentinel = await nav.wakeLock.request('screen');
          if (cancelled) {
            void sentinel.release().catch(() => {});
            return;
          }
          cleanupVideo();
          detachGestureRetry();
          setMode('wakelock');
          setActive(true);
          sentinel.addEventListener?.('release', () => {
            if (!cancelled && document.visibilityState !== 'visible') {
              setActive(false);
            }
          });
          return;
        } catch {
          // Fall through to silent looping video fallback
        }
      }

      const ok = await startFallbackVideo();
      if (!ok && !cancelled) {
        setMode('off');
        setActive(false);
        attachGestureRetry();
      } else if (ok) {
        detachGestureRetry();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      detachGestureRetry();
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
      cleanupVideo();
    };
  }, [enabled, supported, hasNative]);

  return {
    supported,
    active: enabled && supported && active,
    mode: enabled && supported && active ? mode : 'off',
  };
}
