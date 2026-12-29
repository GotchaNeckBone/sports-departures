import type { NormalizedGame, WinProbPoint } from '../types/sports';

interface WinProbChartProps {
  game: NormalizedGame;
  series: WinProbPoint[];
  compact?: boolean;
}

const CHART_W = 360;
const CHART_H = 74;

export function WinProbChart({ game, series, compact = false }: WinProbChartProps) {
  if (series.length < 2) return null;

  const last = series[series.length - 1];
  const homePct = Math.round(last.homePct);
  const awayPct = Math.max(0, Math.min(100, 100 - homePct));

  const homeColor = game.home.color || '#f5b82e';
  const awayColor = game.away.color || '#47a8ff';

  const toX = (i: number) => (i / (series.length - 1)) * CHART_W;
  const toY = (pct: number) => (1 - pct / 100) * CHART_H;

  const linePoints = series.map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.homePct).toFixed(1)}`).join(' ');
  const midY = CHART_H / 2;

  // Fill polygon from polyline back to the 50% line
  const areaPath = `M 0,${midY} L ${series
    .map((pt, i) => `${toX(i).toFixed(1)},${toY(pt.homePct).toFixed(1)}`)
    .join(' L ')} L ${CHART_W},${midY} Z`;

  const scoringDots = series
    .map((pt, i) => ({ pt, x: toX(i), y: toY(pt.homePct) }))
    .filter((d) => d.pt.isScoring);

  const clipIdHome = `wp-home-${game.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const clipIdAway = `wp-away-${game.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div className={`fids-wpchart ${compact ? 'fids-wpchart--compact' : ''}`}>
      <div className="fids-wpchart__head">
        <span className="fids-wpchart__title">WIN PROBABILITY</span>
        <div className="fids-wpchart__readout">
          <span style={{ color: awayColor }}>
            {game.away.abbr} {awayPct}%
          </span>
          <span className="fids-wpchart__sep">/</span>
          <span style={{ color: homeColor }}>
            {game.home.abbr} {homePct}%
          </span>
        </div>
      </div>

      <div className="fids-wpchart__canvas">
        <span className="fids-wpchart__axis fids-wpchart__axis--top">{game.home.abbr}</span>
        <span className="fids-wpchart__axis fids-wpchart__axis--bot">{game.away.abbr}</span>

        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          preserveAspectRatio="none"
          className="fids-wpchart__svg"
          role="img"
          aria-label={`Win probability chart: ${game.home.abbr} ${homePct} percent, ${game.away.abbr} ${awayPct} percent`}
        >
          <defs>
            <clipPath id={clipIdHome}>
              <rect x="0" y="0" width={CHART_W} height={midY} />
            </clipPath>
            <clipPath id={clipIdAway}>
              <rect x="0" y={midY} width={CHART_W} height={midY} />
            </clipPath>
          </defs>

          {/* Horizontal reference grid */}
          <line x1="0" y1={CHART_H * 0.25} x2={CHART_W} y2={CHART_H * 0.25} className="fids-wpchart__grid" />
          <line x1="0" y1={midY} x2={CHART_W} y2={midY} className="fids-wpchart__mid" />
          <line x1="0" y1={CHART_H * 0.75} x2={CHART_W} y2={CHART_H * 0.75} className="fids-wpchart__grid" />

          {/* Team-colored shaded momentum zones */}
          <path d={areaPath} fill={homeColor} fillOpacity="0.24" clipPath={`url(#${clipIdHome})`} />
          <path d={areaPath} fill={awayColor} fillOpacity="0.24" clipPath={`url(#${clipIdAway})`} />

          {/* Momentum line */}
          <polyline points={linePoints} fill="none" className="fids-wpchart__line" vectorEffect="non-scaling-stroke" />

          {/* Scoring-play markers */}
          {scoringDots.map((d) => (
            <circle
              key={`dot-${d.pt.index}`}
              cx={d.x}
              cy={d.y}
              r={compact ? 2.2 : 2.8}
              className="fids-wpchart__dot"
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
