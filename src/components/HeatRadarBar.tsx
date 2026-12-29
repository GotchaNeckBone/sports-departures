import { computeGameHeat } from '../services/espnApi';
import type { GameHeatInfo, NormalizedGame, ScoreDelta } from '../types/sports';

interface HeatRadarBarProps {
  games: NormalizedGame[];
  deltas: Record<string, ScoreDelta>;
  noSpoiler: boolean;
  onSelectGame: (gameId: string) => void;
}

export function HeatRadarBar({
  games,
  deltas,
  noSpoiler,
  onSelectGame,
}: HeatRadarBarProps) {
  const candidates: Array<{ game: NormalizedGame; heat: GameHeatInfo }> = [];
  for (const game of games) {
    const heat = computeGameHeat(game, deltas[game.id]);
    if (!heat) continue;
    candidates.push({ game, heat });
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const liveDiff = (a.game.state === 'in' ? 0 : 1) - (b.game.state === 'in' ? 0 : 1);
    if (liveDiff !== 0) return liveDiff;
    return b.heat.score - a.heat.score;
  });

  const top = candidates.slice(0, 3);

  return (
    <section className="fids-radar-bar" aria-label="Game of the night momentum radar">
      <div className="fids-radar-bar__label">
        <span className="fids-led fids-led--amber" aria-hidden="true" />
        <span>HOT RADAR</span>
      </div>

      <div className="fids-radar-bar__items">
        {top.map(({ game, heat }) => {
          const scoreSnippet =
            !noSpoiler && game.state !== 'pre'
              ? ` ${game.away.score}-${game.home.score}`
              : '';
          const statusSnippet = noSpoiler
            ? game.state === 'in'
              ? 'LIVE'
              : 'FINAL'
            : game.statusText;

          return (
            <button
              key={game.id}
              type="button"
              className="fids-radar-chip"
              onClick={() => onSelectGame(game.id)}
              title={heat.reasons.join(' · ') || 'Open game fullscreen'}
            >
              <span className={`fids-heat-pill fids-heat-pill--${heat.tier}`}>
                {heat.label}
              </span>
              <span className="fids-radar-chip__matchup">
                {game.leagueCode} · {game.away.abbr} @ {game.home.abbr}
                {scoreSnippet}
              </span>
              <span className="fids-radar-chip__status">{statusSnippet}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
