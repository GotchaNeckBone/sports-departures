import { useState } from 'react';
import type { NormalizedGame, ScoringTimelineEvent } from '../types/sports';

interface ScoringTimelineProps {
  game: NormalizedGame;
  events: ScoringTimelineEvent[];
  totalPeriods?: number;
  compact?: boolean;
}

function getSegmentLabel(game: NormalizedGame, idx: number): string {
  if (game.sport === 'baseball') return String(idx + 1);
  if (game.sport === 'soccer') return `${idx + 1}H`;
  if (game.sport === 'hockey') return idx < 3 ? `P${idx + 1}` : idx === 3 ? 'OT' : 'SO';
  if (game.leagueId === 'cbb') return idx < 2 ? `H${idx + 1}` : idx === 2 ? 'OT' : `${idx - 1}OT`;
  return idx < 4 ? `Q${idx + 1}` : idx === 4 ? 'OT' : `${idx - 3}OT`;
}

export function ScoringTimeline({
  game,
  events,
  totalPeriods,
  compact = false,
}: ScoringTimelineProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (events.length === 0) return null;

  const defaultPeriods =
    game.sport === 'hockey'
      ? 3
      : game.sport === 'baseball'
        ? 9
        : game.sport === 'soccer' || game.leagueId === 'cbb'
          ? 2
          : 4;
  const periodCount = Math.max(1, totalPeriods ?? defaultPeriods);
  const periods = Array.from({ length: periodCount }, (_, i) => i);

  const foundIdx = selectedId ? events.findIndex((e) => e.id === selectedId) : -1;
  const activeIdx = foundIdx !== -1 ? foundIdx : events.length - 1;
  const active = events[activeIdx];

  const handlePrev = () => {
    const nextIdx = (activeIdx - 1 + events.length) % events.length;
    setSelectedId(events[nextIdx].id);
  };

  const handleNext = () => {
    const nextIdx = (activeIdx + 1) % events.length;
    setSelectedId(events[nextIdx].id);
  };

  return (
    <div
      className={`fids-timeline ${compact ? 'fids-timeline--compact' : ''}`}
      aria-label="Interactive scoring timeline"
    >
      <div className="fids-timeline__head">
        <span className="fids-timeline__title">
          SCORING TIMELINE ({events.length})
        </span>
        <div className="fids-timeline__nav">
          <button
            type="button"
            className="fids-pbp__btn"
            onClick={handlePrev}
            aria-label="Previous scoring play"
          >
            &lsaquo; PREV
          </button>
          <span className="fids-timeline__pos">
            {activeIdx + 1}/{events.length}
          </span>
          <button
            type="button"
            className="fids-pbp__btn"
            onClick={handleNext}
            aria-label="Next scoring play"
          >
            NEXT &rsaquo;
          </button>
        </div>
      </div>

      <div className="fids-timeline__track">
        <div className="fids-timeline__axis" aria-hidden="true" />
        <div className="fids-timeline__periods" aria-hidden="true">
          {periods.map((i) => (
            <div key={i} className="fids-timeline__period">
              <span>{getSegmentLabel(game, i)}</span>
            </div>
          ))}
        </div>

        {events.map((ev, idx) => {
          const isHome = ev.teamId === game.home.id || ev.teamAbbr === game.home.abbr;
          const isActive = idx === activeIdx;
          const color =
            ev.teamColor || (isHome ? game.home.color : game.away.color) || '#f5b82e';
          const isBig = Boolean(
            ev.isLeadChange ||
              (ev.scoreValue !== undefined && ev.scoreValue >= 3) ||
              game.sport === 'hockey' ||
              game.sport === 'soccer',
          );
          const classes = [
            'fids-timeline__marker',
            isHome ? 'fids-timeline__marker--home' : 'fids-timeline__marker--away',
            isBig ? 'fids-timeline__marker--big' : '',
            ev.isLeadChange ? 'fids-timeline__marker--lead' : '',
            isActive ? 'fids-timeline__marker--active' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={ev.id}
              type="button"
              className={classes}
              style={{ left: `${ev.progressPct}%`, backgroundColor: color }}
              title={`${ev.clock} ${ev.teamAbbr ?? ''} — ${ev.text}`}
              aria-label={`Scoring play ${idx + 1}: ${ev.clock} ${ev.teamAbbr ?? ''}`}
              aria-pressed={isActive}
              onClick={() => setSelectedId(ev.id)}
            />
          );
        })}
      </div>

      <div className="fids-timeline__callout" role="status">
        <span className="fids-timeline__clock">{active.clock || active.periodLabel}</span>
        {active.teamAbbr && (
          <span
            className="fids-pbp__team"
            style={{ borderLeftColor: active.teamColor || '#f5b82e' }}
          >
            {active.teamAbbr}
          </span>
        )}
        {active.isLeadChange && (
          <span className="fids-timeline__lc-tag">LEAD CHANGE</span>
        )}
        <span className="fids-timeline__text">{active.text}</span>
        {active.awayScore !== undefined && active.homeScore !== undefined && (
          <span className="fids-pbp__score-pill">
            {game.away.abbr} {active.awayScore}-{active.homeScore} {game.home.abbr}
          </span>
        )}
      </div>
    </div>
  );
}
