import { useMemo, useState } from 'react';
import type { NormalizedGame, ShotChartPoint } from '../types/sports';

interface ShotChartPanelProps {
  game: NormalizedGame;
  shots: ShotChartPoint[];
  compact?: boolean;
}

export function ShotChartPanel({ game, shots, compact = false }: ShotChartPanelProps) {
  const [teamFilter, setTeamFilter] = useState<'all' | 'away' | 'home'>('all');
  const [periodFilter, setPeriodFilter] = useState<number>(0);
  const [madeOnly, setMadeOnly] = useState(false);
  const [selectedShotId, setSelectedShotId] = useState<string | null>(null);

  const periods = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of shots) {
      if (!map.has(s.period)) map.set(s.period, s.periodLabel);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [shots]);

  const filtered = useMemo(() => {
    return shots.filter((s) => {
      if (teamFilter !== 'all' && s.teamSide !== teamFilter) return false;
      if (periodFilter > 0 && s.period !== periodFilter) return false;
      if (madeOnly && !s.made) return false;
      return true;
    });
  }, [shots, teamFilter, periodFilter, madeOnly]);

  const summary = useMemo(() => {
    let made = 0;
    let total = 0;
    let made3 = 0;
    let att3 = 0;
    for (const s of shots) {
      if (teamFilter !== 'all' && s.teamSide !== teamFilter) continue;
      if (periodFilter > 0 && s.period !== periodFilter) continue;
      total += 1;
      if (s.made) made += 1;
      if (game.sport === 'basketball' && (s.points === 3 || /\bthree point\b/i.test(s.text))) {
        att3 += 1;
        if (s.made) made3 += 1;
      }
    }
    const pct = total > 0 ? Math.round((made / total) * 100) : 0;
    const pct3 = att3 > 0 ? Math.round((made3 / att3) * 100) : 0;
    return { made, total, pct, made3, att3, pct3 };
  }, [shots, teamFilter, periodFilter, game.sport]);

  const selectedShot = filtered.find((s) => s.id === selectedShotId) ?? filtered[filtered.length - 1] ?? null;

  const isBasketball = game.sport === 'basketball';

  return (
    <div className={`fids-shotchart ${compact ? 'fids-shotchart--compact' : ''}`}>
      <div className="fids-shotchart__controls">
        <div className="fids-pbp__filter-group" role="group" aria-label="Filter shots by team">
          <button
            type="button"
            className={`fids-pbp__btn ${teamFilter === 'all' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setTeamFilter('all')}
          >
            ALL
          </button>
          <button
            type="button"
            className={`fids-pbp__btn ${teamFilter === 'away' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setTeamFilter('away')}
          >
            {game.away.abbr}
          </button>
          <button
            type="button"
            className={`fids-pbp__btn ${teamFilter === 'home' ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setTeamFilter('home')}
          >
            {game.home.abbr}
          </button>
        </div>

        <div className="fids-pbp__filter-group" role="group" aria-label="Filter shots by period">
          <button
            type="button"
            className={`fids-pbp__btn ${periodFilter === 0 ? 'fids-pbp__btn--active' : ''}`}
            onClick={() => setPeriodFilter(0)}
          >
            ALL
          </button>
          {periods.map(([pNum, pLabel]) => (
            <button
              key={pNum}
              type="button"
              className={`fids-pbp__btn ${periodFilter === pNum ? 'fids-pbp__btn--active' : ''}`}
              onClick={() => setPeriodFilter(pNum)}
            >
              {pLabel}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`fids-pbp__btn ${madeOnly ? 'fids-pbp__btn--active' : ''}`}
          onClick={() => setMadeOnly((prev) => !prev)}
        >
          {madeOnly ? (isBasketball ? 'MADE ONLY' : 'GOALS ONLY') : isBasketball ? 'ALL SHOTS' : 'ALL ATT'}
        </button>
      </div>

      <div className="fids-shotchart__summary">
        {isBasketball ? (
          <>
            <span>
              FG: <strong>{summary.made}/{summary.total}</strong> ({summary.pct}%)
            </span>
            {summary.att3 > 0 && (
              <span>
                3PT: <strong>{summary.made3}/{summary.att3}</strong> ({summary.pct3}%)
              </span>
            )}
          </>
        ) : (
          <span>
            GOALS: <strong>{summary.made}</strong> / {summary.total} EVENTS
          </span>
        )}
        <span className="fids-shotchart__legend">
          <em className="fids-sc-dot fids-sc-dot--made" /> {isBasketball ? 'MADE' : 'GOAL'}
          <em className="fids-sc-dot fids-sc-dot--miss" /> {isBasketball ? 'MISS' : 'SHOT'}
        </span>
      </div>

      <div className="fids-shotchart__canvas">
        {isBasketball ? (
          <svg viewBox="0 0 500 470" className="fids-shotchart__svg" role="img" aria-label="Basketball half-court shot chart">
            <rect x="0" y="0" width="500" height="470" fill="#0d1016" stroke="#2c3340" strokeWidth="3" />
            {/* Three point arc */}
            <path
              d="M 30 0 L 30 140 A 237.5 237.5 0 0 0 470 140 L 470 0"
              fill="none"
              stroke="#2c3340"
              strokeWidth="2.5"
            />
            {/* Paint / key */}
            <rect x="170" y="0" width="160" height="190" fill="rgba(255,255,255,0.02)" stroke="#2c3340" strokeWidth="2.5" />
            {/* Free throw circle */}
            <circle cx="250" cy="190" r="60" fill="none" stroke="#2c3340" strokeWidth="2" strokeDasharray="6 6" />
            {/* Restricted area */}
            <path d="M 210 40 A 40 40 0 0 0 290 40" fill="none" stroke="#3b4456" strokeWidth="2" />
            {/* Backboard and rim */}
            <line x1="220" y1="30" x2="280" y2="30" stroke="#9aa3b2" strokeWidth="3" />
            <circle cx="250" cy="40" r="8" fill="none" stroke="#f5b82e" strokeWidth="2.5" />
            {/* Half court arc */}
            <path d="M 190 470 A 60 60 0 0 1 310 470" fill="none" stroke="#2c3340" strokeWidth="2" />

            {filtered.map((s) => {
              const cx = Math.max(10, Math.min(490, s.x * 10));
              const cy = Math.max(10, Math.min(460, s.y * 10 + 40));
              const color = s.teamColor || (s.teamSide === 'home' ? '#f5b82e' : '#38bdf8');
              const isSelected = selectedShot?.id === s.id;
              return (
                <g
                  key={s.id}
                  className="fids-shotchart__marker"
                  onClick={() => setSelectedShotId(s.id)}
                  onMouseEnter={() => setSelectedShotId(s.id)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 8 : s.made ? 5.5 : 4.5}
                    fill={s.made ? color : 'rgba(10, 11, 13, 0.7)'}
                    fillOpacity={s.made ? 0.9 : 0.85}
                    stroke={isSelected ? '#ffffff' : color}
                    strokeWidth={isSelected ? 2.2 : s.made ? 1.2 : 1.8}
                  />
                </g>
              );
            })}
          </svg>
        ) : (
          <svg viewBox="0 0 400 170" className="fids-shotchart__svg" role="img" aria-label="Hockey rink shot chart">
            <rect x="2" y="2" width="396" height="166" rx="44" ry="44" fill="#0d1016" stroke="#2c3340" strokeWidth="3" />
            {/* Goal lines */}
            <line x1="26" y1="16" x2="26" y2="154" stroke="rgba(239,68,68,0.45)" strokeWidth="2" />
            <line x1="374" y1="16" x2="374" y2="154" stroke="rgba(239,68,68,0.45)" strokeWidth="2" />
            {/* Blue lines */}
            <line x1="150" y1="2" x2="150" y2="168" stroke="rgba(56,189,248,0.45)" strokeWidth="2.5" />
            <line x1="250" y1="2" x2="250" y2="168" stroke="rgba(56,189,248,0.45)" strokeWidth="2.5" />
            {/* Center red line */}
            <line x1="200" y1="2" x2="200" y2="168" stroke="rgba(239,68,68,0.55)" strokeWidth="2.5" strokeDasharray="6 4" />
            <circle cx="200" cy="85" r="22" fill="none" stroke="#334155" strokeWidth="1.5" />
            {/* Faceoff circles */}
            <circle cx="62" cy="44" r="20" fill="none" stroke="rgba(239,68,68,0.3)" strokeWidth="1.5" />
            <circle cx="62" cy="126" r="20" fill="none" stroke="rgba(239,68,68,0.3)" strokeWidth="1.5" />
            <circle cx="338" cy="44" r="20" fill="none" stroke="rgba(239,68,68,0.3)" strokeWidth="1.5" />
            <circle cx="338" cy="126" r="20" fill="none" stroke="rgba(239,68,68,0.3)" strokeWidth="1.5" />
            {/* Goal creases */}
            <path d="M 26 73 A 12 12 0 0 1 26 97" fill="rgba(56,189,248,0.18)" stroke="rgba(56,189,248,0.5)" strokeWidth="1.5" />
            <path d="M 374 73 A 12 12 0 0 0 374 97" fill="rgba(56,189,248,0.18)" stroke="rgba(56,189,248,0.5)" strokeWidth="1.5" />

            {filtered.map((s) => {
              const cx = Math.max(10, Math.min(390, (s.x + 100) * 2));
              const cy = Math.max(10, Math.min(160, 85 - s.y * 1.9));
              const color = s.teamColor || (s.teamSide === 'home' ? '#f5b82e' : '#38bdf8');
              const isSelected = selectedShot?.id === s.id;
              return (
                <g
                  key={s.id}
                  className="fids-shotchart__marker"
                  onClick={() => setSelectedShotId(s.id)}
                  onMouseEnter={() => setSelectedShotId(s.id)}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : s.made ? 5 : 3.6}
                    fill={s.made ? '#2de370' : 'rgba(10, 11, 13, 0.7)'}
                    stroke={isSelected ? '#ffffff' : s.made ? '#2de370' : color}
                    strokeWidth={isSelected ? 2 : 1.4}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {selectedShot && (
        <div className="fids-shotchart__callout">
          <span
            className="fids-shotchart__badge"
            style={{ borderLeftColor: selectedShot.teamColor || '#f5b82e' }}
          >
            {selectedShot.teamAbbr} &middot; {selectedShot.periodLabel} {selectedShot.clock}
          </span>
          <span className="fids-shotchart__text">{selectedShot.text}</span>
        </div>
      )}
    </div>
  );
}
