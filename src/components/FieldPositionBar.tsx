import type { FootballFieldPosition, NormalizedGame } from '../types/sports';

interface FieldPositionBarProps {
  game: NormalizedGame;
  field: FootballFieldPosition;
  compact?: boolean;
}

const YARD_MARKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];
const YARD_LABELS = ['10', '20', '30', '40', '50', '40', '30', '20', '10'];

export function FieldPositionBar({ game, field, compact = false }: FieldPositionBarProps) {
  const ballPct = Math.max(2, Math.min(98, field.yardLineFromOwn));
  const firstDownPct =
    typeof field.firstDownYardLine === 'number'
      ? Math.max(0, Math.min(100, field.firstDownYardLine))
      : null;

  const isHomeOffense = field.possessionTeamId === game.home.id;
  const ownColor = field.possessionColor || (isHomeOffense ? game.home.color : game.away.color) || '#f5b82e';
  const defColor = isHomeOffense ? game.away.color || '#303746' : game.home.color || '#303746';

  return (
    <div
      className={`fids-fieldbar ${compact ? 'fids-fieldbar--compact' : ''} ${field.isRedZone ? 'fids-fieldbar--rz' : ''}`}
      aria-label={`Field position: ${field.possessionAbbr} ball ${field.downDistanceText ?? ''} ${field.spotText ?? ''}`}
    >
      <div className="fids-fieldbar__head">
        <div className="fids-fieldbar__meta">
          <span className="fids-fieldbar__poss" style={{ borderLeftColor: ownColor }}>
            {field.possessionAbbr} BALL
          </span>
          {field.downDistanceText && (
            <span className="fids-fieldbar__dd">{field.downDistanceText}</span>
          )}
          {field.spotText && <span className="fids-fieldbar__spot">{field.spotText}</span>}
        </div>
        {field.isRedZone && <span className="fids-sit-tag fids-sit-tag--rz">RED ZONE</span>}
      </div>

      <div className="fids-fieldbar__track">
        {/* Left & right end zones */}
        <div
          className="fids-fieldbar__ez fids-fieldbar__ez--left"
          style={{ backgroundColor: ownColor }}
        />
        <div
          className="fids-fieldbar__ez fids-fieldbar__ez--right"
          style={{ backgroundColor: defColor }}
        />

        {/* Red-zone highlight (final 20 yards) */}
        <div className="fids-fieldbar__rz-zone" aria-hidden="true" />

        {/* Progress shading from own goal line to ball spot */}
        <div
          className="fids-fieldbar__fill"
          style={{ width: `${ballPct}%`, backgroundColor: ownColor }}
          aria-hidden="true"
        />

        {/* 10-yard grid lines */}
        {YARD_MARKS.map((mark, idx) => (
          <div
            key={mark}
            className={`fids-fieldbar__tick ${mark === 50 ? 'fids-fieldbar__tick--mid' : ''}`}
            style={{ left: `${mark}%` }}
            aria-hidden="true"
          >
            {!compact && <span className="fids-fieldbar__label">{YARD_LABELS[idx]}</span>}
          </div>
        ))}

        {/* First-down marker */}
        {firstDownPct !== null && (
          <div
            className="fids-fieldbar__firstdown"
            style={{ left: `${firstDownPct}%` }}
            title="Line to gain"
            aria-hidden="true"
          />
        )}

        {/* Ball marker */}
        <div
          className="fids-fieldbar__ball"
          style={{ left: `${ballPct}%` }}
          title={field.spotText || `${ballPct} yd line`}
        >
          <span className="fids-fieldbar__ball-arrow" aria-hidden="true">&#9656;</span>
        </div>
      </div>
    </div>
  );
}
