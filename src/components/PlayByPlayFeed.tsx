import { useMemo, useState } from 'react';
import { useGamePlayByPlay } from '../hooks/useGamePlayByPlay';
import type { GameTelemetryResult } from '../hooks/useGamePlayByPlay';
import type { LiveGameSummaryPatch, NormalizedGame } from '../types/sports';

interface PlayByPlayFeedProps {
  game: NormalizedGame;
  mode: 'drawer' | 'fullscreen' | 'split' | 'quad';
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  feedData?: GameTelemetryResult;
}

export function PlayByPlayFeed({ game, mode, onLivePatch, feedData }: PlayByPlayFeedProps) {
  const [scoringOnly, setScoringOnly] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const internalFeed = useGamePlayByPlay(game, {
    enabled: !feedData && game.state !== 'pre',
    livePollMs: 4_000,
    onLivePatch,
  });

  const { plays, driveSummary, isLoading, isLiveStreaming, freshPlayIds } =
    feedData ?? internalFeed;

  const scoringCount = useMemo(
    () => plays.reduce((sum, p) => sum + (p.scoringPlay ? 1 : 0), 0),
    [plays],
  );

  const filteredPlays = useMemo(
    () => (scoringOnly ? plays.filter((p) => p.scoringPlay) : plays),
    [plays, scoringOnly],
  );

  if (game.state === 'pre') return null;

  const previewCount =
    mode === 'drawer' ? 25 : mode === 'quad' ? 2 : mode === 'split' ? 3 : 4;
  const maxExpandedCount =
    mode === 'quad' ? 8 : mode === 'split' ? 14 : mode === 'fullscreen' ? 20 : 25;
  const isExpandedList = mode === 'drawer' || expanded;
  const limit = isExpandedList ? maxExpandedCount : previewCount;
  const visiblePlays = filteredPlays.slice(0, limit);
  const canToggleExpand = mode !== 'drawer' && filteredPlays.length > previewCount;
  const showFilters = scoringCount > 0 && ((mode !== 'split' && mode !== 'quad') || expanded);

  const containerClasses = [
    'fids-pbp',
    `fids-pbp--${mode}`,
    isExpandedList && mode !== 'drawer' ? 'fids-pbp--expanded' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={containerClasses} aria-label="Play-by-play feed">
      <div className="fids-pbp__head">
        <div className="fids-pbp__title-group">
          {isLiveStreaming && <span className="fids-led fids-led--green" aria-hidden="true" />}
          <span className="fids-pbp__title">
            {isLiveStreaming ? 'LIVE PLAY-BY-PLAY · 4S' : 'PLAY-BY-PLAY LOG'}
          </span>
          {driveSummary && mode !== 'quad' && (
            <span className="fids-pbp__drive">{driveSummary}</span>
          )}
        </div>

        <div className="fids-pbp__controls">
          {showFilters && (
            <div className="fids-pbp__filter-group" role="group" aria-label="Play filter">
              <button
                type="button"
                className={`fids-pbp__btn ${!scoringOnly ? 'fids-pbp__btn--active' : ''}`}
                onClick={() => setScoringOnly(false)}
                aria-pressed={!scoringOnly}
              >
                ALL
              </button>
              <button
                type="button"
                className={`fids-pbp__btn ${scoringOnly ? 'fids-pbp__btn--active' : ''}`}
                onClick={() => setScoringOnly(true)}
                aria-pressed={scoringOnly}
              >
                SCORING ({scoringCount})
              </button>
            </div>
          )}

          {canToggleExpand && (
            <button
              type="button"
              className="fids-pbp__btn fids-pbp__btn--toggle"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
            >
              {expanded ? 'COLLAPSE' : `EXPAND (${filteredPlays.length})`}
            </button>
          )}
        </div>
      </div>

      {visiblePlays.length > 0 ? (
        <ul className="fids-pbp__list">
          {visiblePlays.map((play) => {
            const isFresh = freshPlayIds.has(play.id);
            const rowClasses = [
              'fids-pbp__row',
              play.scoringPlay ? 'fids-pbp__row--scoring' : '',
              isFresh ? 'fids-pbp__row--fresh' : '',
            ]
              .filter(Boolean)
              .join(' ');

            const hasScores =
              play.scoringPlay &&
              play.awayScore !== undefined &&
              play.homeScore !== undefined;

            return (
              <li key={play.id} className={rowClasses}>
                <span className="fids-pbp__clock">{play.clock || '—'}</span>

                {play.teamAbbr && (
                  <span
                    className="fids-pbp__team"
                    style={{ borderLeftColor: play.teamColor || '#303746' }}
                  >
                    {play.teamAbbr}
                  </span>
                )}

                <span className="fids-pbp__body">
                  <span className="fids-pbp__text">{play.text}</span>
                  {play.context && mode !== 'quad' && (
                    <span className="fids-pbp__context">{play.context}</span>
                  )}
                </span>

                {play.scoringPlay && (
                  <span className="fids-pbp__score-pill">
                    {hasScores
                      ? `${game.away.abbr} ${play.awayScore}-${play.homeScore} ${game.home.abbr}`
                      : 'SCORE'}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="fids-pbp__empty">
          {isLoading
            ? 'Loading play-by-play feed...'
            : scoringOnly
              ? 'No scoring plays recorded yet.'
              : 'No play-by-play entries available yet.'}
        </div>
      )}
    </div>
  );
}
