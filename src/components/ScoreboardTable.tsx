import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { isOldFinal } from '../services/espnApi';
import type {
  FavoriteTeam,
  LiveGameSummaryPatch,
  NormalizedGame,
  PlayerSelectionTarget,
  ScoreDelta,
  TeamSelectionTarget,
  UserPick,
} from '../types/sports';
import { GameRow } from './GameRow';

interface ScoreboardTableProps {
  id?: string;
  sectionTitle: string;
  sectionMeta?: string;
  sectionAccent?: 'amber' | 'default';
  games: NormalizedGame[];
  deltas: Record<string, ScoreDelta>;
  expandedGameId: string | null;
  favoriteKeys: Set<string>;
  favoritePlayerIds?: Set<string>;
  favoritePlayerNames?: Set<string>;
  nowMs?: number;
  groupByState?: boolean;
  foldOldFinals?: boolean;
  autoPage?: boolean;
  autoPageSeconds?: number;
  pageSize?: number;
  noSpoiler?: boolean;
  revealedGameIds?: Set<string>;
  userPicks?: UserPick[];
  onToggleExpand: (gameId: string) => void;
  onToggleFavorite: (team: Omit<FavoriteTeam, 'key'>) => void;
  onToggleAutoPage?: () => void;
  onFullscreenGame?: (gameId: string) => void;
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  onRevealGame?: (gameId: string) => void;
  onOpenTeam?: (target: TeamSelectionTarget) => void;
  onOpenPlayer?: (target: PlayerSelectionTarget) => void;
  onTogglePick?: (pick: UserPick) => void;
  extraHeaderContent?: ReactNode;
  emptyContent?: ReactNode;
}

export function ScoreboardTable({
  id,
  sectionTitle,
  sectionMeta,
  sectionAccent = 'default',
  games,
  deltas,
  expandedGameId,
  favoriteKeys,
  favoritePlayerIds,
  favoritePlayerNames,
  nowMs = 0,
  groupByState = false,
  foldOldFinals = false,
  autoPage = false,
  autoPageSeconds = 12,
  pageSize = 6,
  noSpoiler = false,
  revealedGameIds,
  userPicks = [],
  onToggleExpand,
  onToggleFavorite,
  onToggleAutoPage,
  onFullscreenGame,
  onLivePatch,
  onRevealGame,
  onOpenTeam,
  onOpenPlayer,
  onTogglePick,
  extraHeaderContent,
  emptyContent,
}: ScoreboardTableProps) {
  const [showOldFinals, setShowOldFinals] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);

  const { visibleGames, oldFinals } = useMemo(() => {
    if (!foldOldFinals || nowMs === 0) {
      return { visibleGames: games, oldFinals: [] as NormalizedGame[] };
    }
    const vis: NormalizedGame[] = [];
    const old: NormalizedGame[] = [];
    for (const g of games) {
      if (isOldFinal(g, nowMs)) {
        old.push(g);
      } else {
        vis.push(g);
      }
    }
    return { visibleGames: vis, oldFinals: old };
  }, [games, foldOldFinals, nowMs]);

  const activeList = useMemo(
    () => (showOldFinals ? [...visibleGames, ...oldFinals] : visibleGames),
    [showOldFinals, visibleGames, oldFinals],
  );
  const totalPages = autoPage ? Math.max(1, Math.ceil(activeList.length / pageSize)) : 1;
  const safePageIndex = totalPages > 0 ? pageIndex % totalPages : 0;

  useEffect(() => {
    if (!autoPage || totalPages <= 1 || expandedGameId !== null) return;
    const intervalId = window.setInterval(() => {
      setPageIndex((prev) => (prev + 1) % totalPages);
    }, autoPageSeconds * 1000);
    return () => window.clearInterval(intervalId);
  }, [autoPage, autoPageSeconds, totalPages, expandedGameId]);

  const pagedGames = useMemo(() => {
    if (!autoPage || totalPages <= 1) return activeList;
    const start = safePageIndex * pageSize;
    return activeList.slice(start, start + pageSize);
  }, [activeList, autoPage, totalPages, safePageIndex, pageSize]);

  const grouped = useMemo(() => {
    if (!groupByState) return null;
    const live: NormalizedGame[] = [];
    const pre: NormalizedGame[] = [];
    const post: NormalizedGame[] = [];
    for (const g of pagedGames) {
      if (g.state === 'in') live.push(g);
      else if (g.state === 'pre') pre.push(g);
      else post.push(g);
    }
    return { live, pre, post };
  }, [groupByState, pagedGames]);

  const renderCards = (list: NormalizedGame[]) => (
    <div className="fids-card-grid">
      {list.map((game) => (
        <GameRow
          key={game.id}
          game={game}
          delta={deltas[game.id]}
          isExpanded={expandedGameId === game.id}
          favoriteKeys={favoriteKeys}
          noSpoiler={noSpoiler}
          isRevealed={Boolean(revealedGameIds?.has(game.id))}
          userPicks={userPicks}
          onToggleExpand={onToggleExpand}
          onToggleFavorite={onToggleFavorite}
          onFullscreenGame={onFullscreenGame}
          onLivePatch={onLivePatch}
          onRevealGame={onRevealGame}
          onOpenTeam={onOpenTeam}
          onOpenPlayer={onOpenPlayer}
          onTogglePick={onTogglePick}
          favoritePlayerIds={favoritePlayerIds}
          favoritePlayerNames={favoritePlayerNames}
        />
      ))}
    </div>
  );

  const showPager = autoPage && totalPages > 1;

  return (
    <section id={id} className="fids-board" aria-label={sectionTitle}>
      <div
        className={`fids-section-banner ${sectionAccent === 'amber' ? 'fids-section-banner--amber' : ''}`}
      >
        <h2 className="fids-section-banner__title">
          {sectionAccent === 'amber' && <span aria-hidden="true">&#9733;</span>}
          {sectionTitle}
        </h2>
        <div className="fids-section-banner__right">
          {showPager && (
            <div className="fids-pager" aria-label="Board paging controls">
              <button
                type="button"
                className="fids-pager__btn"
                onClick={() => setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)}
                title="Previous page"
                aria-label="Previous page"
              >
                &lsaquo;
              </button>
              <span className="fids-pager__label" id={`${id ?? 'board'}-page-indicator`}>
                PAGE {safePageIndex + 1}/{totalPages}
              </span>
              <button
                type="button"
                className="fids-pager__btn"
                onClick={() => setPageIndex((prev) => (prev + 1) % totalPages)}
                title="Next page"
                aria-label="Next page"
              >
                &rsaquo;
              </button>
              {onToggleAutoPage && (
                <button
                  type="button"
                  className="fids-pager__btn"
                  onClick={onToggleAutoPage}
                  title="Pause auto-paging (P)"
                  aria-label="Pause auto-paging"
                >
                  &#10074;&#10074;
                </button>
              )}
            </div>
          )}
          {sectionMeta && <span className="fids-section-banner__meta">{sectionMeta}</span>}
        </div>
      </div>

      {extraHeaderContent}

      {pagedGames.length > 0 ? (
        grouped ? (
          <div className="fids-bands">
            {grouped.live.length > 0 && (
              <div className="fids-band">
                <div className="fids-band__header fids-band__header--live">
                  <span className="fids-led fids-led--green" aria-hidden="true" />
                  <span>LIVE NOW ({grouped.live.length})</span>
                </div>
                {renderCards(grouped.live)}
              </div>
            )}
            {grouped.pre.length > 0 && (
              <div className="fids-band">
                <div className="fids-band__header fids-band__header--pre">
                  <span className="fids-led fids-led--amber" aria-hidden="true" />
                  <span>UPCOMING ({grouped.pre.length})</span>
                </div>
                {renderCards(grouped.pre)}
              </div>
            )}
            {grouped.post.length > 0 && (
              <div className="fids-band">
                <div className="fids-band__header fids-band__header--post">
                  <span className="fids-led fids-led--silver" aria-hidden="true" />
                  <span>FINAL ({grouped.post.length})</span>
                </div>
                {renderCards(grouped.post)}
              </div>
            )}
          </div>
        ) : (
          renderCards(pagedGames)
        )
      ) : (
        <div className="fids-empty">
          {emptyContent ?? <span>No games currently scheduled on this board.</span>}
        </div>
      )}

      {foldOldFinals && oldFinals.length > 0 && (
        <div className="fids-old-finals-bar">
          <button
            type="button"
            className="fids-old-finals-btn"
            onClick={() => setShowOldFinals((prev) => !prev)}
          >
            {showOldFinals
              ? `HIDE ${oldFinals.length} EARLIER FINAL${oldFinals.length === 1 ? '' : 'S'}`
              : `SHOW ${oldFinals.length} EARLIER FINAL${oldFinals.length === 1 ? '' : 'S'}`}
          </button>
        </div>
      )}
    </section>
  );
}
