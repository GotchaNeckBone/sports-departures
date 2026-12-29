import { useState } from 'react';
import type { GameHighlightClip } from '../types/sports';

interface HighlightsPanelProps {
  clips: GameHighlightClip[];
  compact?: boolean;
}

function formatDuration(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function HighlightsPanel({ clips, compact = false }: HighlightsPanelProps) {
  const [selectedId, setSelectedId] = useState<string>(() => clips[0]?.id ?? '');

  if (clips.length === 0) {
    return <div className="fids-pbp__empty">No video highlights available for this event yet.</div>;
  }

  const active = clips.find((c) => c.id === selectedId) ?? clips[0];

  return (
    <div className={`fids-highlights ${compact ? 'fids-highlights--compact' : ''}`}>
      <div className="fids-highlights__player-wrap">
        <video
          key={active.id}
          className="fids-highlights__video"
          src={active.mp4Url}
          poster={active.thumbnailUrl}
          controls
          playsInline
          preload="metadata"
        />
        <div className="fids-highlights__caption">
          <span className="fids-highlights__headline">{active.headline}</span>
          {active.durationSec && (
            <span className="fids-highlights__dur">{formatDuration(active.durationSec)}</span>
          )}
        </div>
        {active.description && !compact && (
          <p className="fids-highlights__desc">{active.description}</p>
        )}
      </div>

      {clips.length > 1 && (
        <div className="fids-highlights__list" role="list" aria-label="Highlight clips">
          {clips.map((clip) => {
            const isSelected = clip.id === active.id;
            return (
              <button
                key={clip.id}
                type="button"
                className={`fids-highlight-item ${isSelected ? 'fids-highlight-item--active' : ''}`}
                onClick={() => setSelectedId(clip.id)}
              >
                {clip.thumbnailUrl ? (
                  <img
                    src={clip.thumbnailUrl}
                    alt=""
                    className="fids-highlight-item__thumb"
                    loading="lazy"
                  />
                ) : (
                  <span className="fids-highlight-item__thumb fids-highlight-item__thumb--empty">
                    &#9654;
                  </span>
                )}
                <div className="fids-highlight-item__meta">
                  <span className="fids-highlight-item__title">{clip.headline}</span>
                  {clip.durationSec && (
                    <span className="fids-highlight-item__dur">
                      {formatDuration(clip.durationSec)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
