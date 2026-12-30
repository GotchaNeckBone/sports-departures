import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useGamePlayByPlay } from '../hooks/useGamePlayByPlay';
import type { GameTelemetryResult } from '../hooks/useGamePlayByPlay';
import type { LiveGameSummaryPatch, NormalizedGame } from '../types/sports';

interface PlayByPlayFeedProps {
  game: NormalizedGame;
  mode: 'drawer' | 'fullscreen' | 'split' | 'quad';
  onLivePatch?: (patch: LiveGameSummaryPatch) => void;
  feedData?: GameTelemetryResult;
  timelineContent?: ReactNode;
  timelineCount?: number;
}

export function PlayByPlayFeed({
  game,
  mode,
  onLivePatch,
  feedData,
  timelineContent,
  timelineCount = 0,
}: PlayByPlayFeedProps) {
  const [scoringOnly, setScoringOnly] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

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
    mode === 'drawer' ? 30 : mode === 'quad' ? 2 : mode === 'split' ? 4 : 6;
  const maxExpandedCount =
    mode === 'quad' ? 8 : mode === 'split' ? 16 : mode === 'fullscreen' ? 25 : 30;
  const isExpandedList = mode === 'drawer' || expanded;
  const limit = isExpandedList ? maxExpandedCount : previewCount;
  const visiblePlays = filteredPlays.slice(0, limit);
  const canToggleExpand = mode !== 'drawer' && filteredPlays.length > previewCount;
  const showFilters = scoringCount > 0 && ((mode !== 'split' && mode !== 'quad') || expanded);
  const hasTimelineToggle = Boolean(timelineContent && timelineCount > 0 && mode !== 'quad');

  // Spotlight the newest play when viewing the full feed in drawer/fullscreen
  const useSpotlight =
    !scoringOnly &&
    visiblePlays.length > 0 &&
    (mode === 'drawer' || mode === 'fullscreen');
  const spotlightPlay = useSpotlight ? visiblePlays[0] : null;
  const listPlays = useSpotlight ? visiblePlays.slice(1) : visiblePlays;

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
          {!feedData && isLiveStreaming && (
            <span className="fids-led fids-led--green" aria-hidden="true" />
          )}
          <span className="fids-pbp__title">
            {isLiveStreaming ? 'LIVE PLAYS' : 'PLAY-BY-PLAY'}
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

          {hasTimelineToggle && (
            <button
              type="button"
              className={`fids-pbp__btn fids-pbp__btn--toggle ${showTimeline ? 'fids-pbp__btn--active' : ''}`}
              onClick={() => setShowTimeline((prev) => !prev)}
              aria-expanded={showTimeline}
            >
              {showTimeline ? 'HIDE TIMELINE' : `TIMELINE (${timelineCount})`}
            </button>
          )}

          {canToggleExpand && (
            <button
              type="button"
              className="fids-pbp__btn fids-pbp__btn--toggle"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
            >
              {expanded ? 'LESS' : `MORE (${filteredPlays.length})`}
            </button>
          )}
        </div>
      </div>

      {hasTimelineToggle && showTimeline && timelineContent}

      {spotlightPlay && (
        <div
          className={[
            'fids-pbp-spotlight',
            spotlightPlay.scoringPlay ? 'fids-pbp-spotlight--scoring' : '',
            freshPlayIds.has(spotlightPlay.id) ? 'fids-pbp__row--fresh' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            borderLeftColor:
              spotlightPlay.teamColor ||
              (spotlightPlay.scoringPlay ? '#f5b82e' : '#2de370'),
          }}
        >
          <div className="fids-pbp-spotlight__meta">
            <span className="fids-pbp-spotlight__tag">
              {game.state === 'in' ? 'LATEST PLAY' : 'FINAL PLAY'}
            </span>
            <span className="fids-pbp-spotlight__clock">{spotlightPlay.clock || '—'}</span>
            {spotlightPlay.teamAbbr && (
              <span
                className="fids-pbp__team"
                style={{ borderLeftColor: spotlightPlay.teamColor || '#303746' }}
              >
                {spotlightPlay.teamAbbr}
              </span>
            )}
            {spotlightPlay.scoringPlay &&
              spotlightPlay.awayScore !== undefined &&
              spotlightPlay.homeScore !== undefined && (
                <span className="fids-pbp__score-pill">
                  {game.away.abbr} {spotlightPlay.awayScore}-{spotlightPlay.homeScore}{' '}
                  {game.home.abbr}
                </span>
              )}
          </div>
          <div className="fids-pbp-spotlight__text">{spotlightPlay.text}</div>
          {spotlightPlay.context && (
            <div className="fids-pbp-spotlight__context">{spotlightPlay.context}</div>
          )}
        </div>
      )}

      {listPlays.length > 0 ? (
        <ul className="fids-pbp__list">
          {listPlays.map((play) => {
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

                {play.teamAbbr ? (
                  <span
                    className="fids-pbp__team"
                    style={{ borderLeftColor: play.teamColor || '#303746' }}
                  >
                    {play.teamAbbr}
                  </span>
                ) : (
                  <span className="fids-pbp__team-spacer" aria-hidden="true" />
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
      ) : !spotlightPlay ? (
        <div className="fids-pbp__empty">
          {isLoading
            ? 'Loading play-by-play feed...'
            : scoringOnly
              ? 'No scoring plays recorded yet.'
              : 'No play-by-play entries available yet.'}
        </div>
      ) : null}
    </div>
  );
}
