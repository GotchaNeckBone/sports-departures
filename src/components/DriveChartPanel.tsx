import { useMemo, useState } from 'react';
import type { FootballDriveItem, NormalizedGame } from '../types/sports';

interface DriveChartPanelProps {
  game: NormalizedGame;
  drives: FootballDriveItem[];
}

function resultBadgeTone(drive: FootballDriveItem): 'score' | 'turn' | 'live' | 'punt' {
  if (drive.isCurrent) return 'live';
  if (drive.isScore || /\b(TD|FG|SF|SAFETY)\b/.test(drive.result)) return 'score';
  if (/\b(INT|FUM|TO|DOWNS|MISSED)\b/.test(drive.result)) return 'turn';
  return 'punt';
}

export function DriveChartPanel({ game, drives }: DriveChartPanelProps) {
  const [scoringOnly, setScoringOnly] = useState(false);
  const [newestFirst, setNewestFirst] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visibleDrives = useMemo(() => {
    const filtered = scoringOnly ? drives.filter((d) => d.isScore || d.isCurrent) : drives;
    return newestFirst ? [...filtered].reverse() : filtered;
  }, [drives, scoringOnly, newestFirst]);

  if (drives.length === 0) {
    return <div className="fids-pbp__empty">No drive chart data posted yet.</div>;
  }

  return (
    <div className="fids-drives">
      <div className="fids-drives__controls">
        <div className="fids-pbp__filter-group" role="group" aria-label="Filter drives">
          <button
            type="button"
            className={`fids-pbp__btn ${!scoringOnly ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setScoringOnly(false)}
          >
            ALL DRIVES ({drives.length})
          </button>
          <button
            type="button"
            className={`fids-pbp__btn ${scoringOnly ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setScoringOnly(true)}
          >
            SCORING
          </button>
        </div>

        <button
          type="button"
          className="fids-pbp__btn"
          onClick={() => setNewestFirst((prev) => !prev)}
        >
          {newestFirst ? 'NEWEST FIRST' : '1ST → LAST'}
        </button>
      </div>

      <div className="fids-drives__ruler" aria-hidden="true">
        <span>&larr; {game.away.abbr} EZ</span>
        <span>20</span>
        <span>40</span>
        <span>50</span>
        <span>40</span>
        <span>20</span>
        <span>{game.home.abbr} EZ &rarr;</span>
      </div>

      <div className="fids-drives__list">
        {visibleDrives.map((drive) => {
          const left = Math.max(0, Math.min(98, Math.min(drive.startPct, drive.endPct)));
          const width = Math.max(2.5, Math.min(100 - left, Math.abs(drive.endPct - drive.startPct)));
          const isExpanded = expandedId === drive.id;
          const tone = resultBadgeTone(drive);
          const color = drive.teamColor || (drive.teamSide === 'home' ? '#f5b82e' : '#38bdf8');
          const goingRight = drive.endPct >= drive.startPct;

          return (
            <div key={drive.id} className="fids-drive-item">
              <button
                type="button"
                className="fids-drive-row"
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? null : drive.id)}
              >
                <div className="fids-drive-row__meta">
                  <span className="fids-drive-team" style={{ borderLeftColor: color }}>
                    {drive.teamAbbr}
                  </span>
                  <span className="fids-drive-clock">
                    {drive.periodLabel} {drive.startClock}
                  </span>
                  <span className="fids-drive-stats">
                    {drive.playsCount}P · {drive.yards}Y{drive.timeElapsed ? ` · ${drive.timeElapsed}` : ''}
                  </span>
                  <span className={`fids-drive-badge fids-drive-badge--${tone}`}>
                    {drive.result}
                  </span>
                </div>

                <div className="fids-drive-track" aria-hidden="true">
                  <span className="fids-drive-track__mid" />
                  <div
                    className="fids-drive-bar"
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      backgroundColor: color,
                    }}
                  >
                    <span className={`fids-drive-arrow ${goingRight ? 'fids-drive-arrow--r' : 'fids-drive-arrow--l'}`}>
                      {goingRight ? '▸' : '◂'}
                    </span>
                  </div>
                </div>
              </button>

              {isExpanded && (
                <div className="fids-drive-plays">
                  <div className="fids-drive-plays__head">
                    {drive.startText} &rarr; {drive.endText} &middot; {drive.displayResult}
                  </div>
                  {drive.plays.length > 0 ? (
                    <ul className="fids-drive-plays__list">
                      {drive.plays.map((p) => (
                        <li
                          key={p.id}
                          className={`fids-drive-play ${p.scoringPlay ? 'fids-drive-play--score' : ''}`}
                        >
                          <span className="fids-pbp__clock">{p.clock}</span>
                          <span className="fids-drive-play__text">{p.text}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="fids-pbp__empty">No play details recorded for this drive.</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
