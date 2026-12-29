import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeAccent } from '../types/sports';

interface DocumentPipApi {
  requestWindow: (opts?: { width?: number; height?: number }) => Promise<Window>;
}

function getDocumentPipApi(): DocumentPipApi | null {
  if (typeof window === 'undefined') return null;
  const api = (window as unknown as { documentPictureInPicture?: DocumentPipApi })
    .documentPictureInPicture;
  return api && typeof api.requestWindow === 'function' ? api : null;
}

function copyStylesToPipWindow(pipWin: Window): void {
  const destHead = pipWin.document.head;
  Array.from(document.querySelectorAll('style, link[rel="stylesheet"]')).forEach((node) => {
    try {
      destHead.appendChild(node.cloneNode(true));
    } catch {
      // Ignore cross-origin stylesheet clone errors
    }
  });
}

export function useMiniPip(themeAccent: ThemeAccent) {
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const pipWinRef = useRef<Window | null>(null);

  const closePip = useCallback(() => {
    if (pipWinRef.current && !pipWinRef.current.closed) {
      pipWinRef.current.close();
    }
    pipWinRef.current = null;
    setPipContainer(null);
    setDockOpen(false);
  }, []);

  const togglePip = useCallback(async () => {
    if (pipWinRef.current && !pipWinRef.current.closed) {
      closePip();
      return;
    }
    if (dockOpen) {
      setDockOpen(false);
      return;
    }

    const api = getDocumentPipApi();
    if (api) {
      try {
        const pipWin = await api.requestWindow({ width: 460, height: 340 });
        pipWinRef.current = pipWin;
        pipWin.document.title = 'Terminal Scores // Mini Ticker';
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.background = '#0a0b0d';
        pipWin.document.body.style.color = '#f3f1e8';
        copyStylesToPipWindow(pipWin);

        const root = pipWin.document.createElement('div');
        root.className = 'fids-shell fids-pip-root';
        root.setAttribute('data-theme', themeAccent);
        pipWin.document.body.appendChild(root);

        pipWin.addEventListener('pagehide', () => {
          pipWinRef.current = null;
          setPipContainer(null);
        });

        setPipContainer(root);
        setDockOpen(false);
        return;
      } catch {
        // Fallback to in-page floating dock
      }
    }

    setDockOpen(true);
  }, [closePip, dockOpen, themeAccent]);

  useEffect(() => {
    if (pipContainer) {
      pipContainer.setAttribute('data-theme', themeAccent);
    }
  }, [pipContainer, themeAccent]);

  useEffect(() => {
    return () => {
      if (pipWinRef.current && !pipWinRef.current.closed) {
        pipWinRef.current.close();
      }
    };
  }, []);

  return {
    isOpen: Boolean(pipContainer) || dockOpen,
    isExternalWindow: Boolean(pipContainer),
    pipContainer,
    dockOpen,
    togglePip,
    closePip,
  };
}
