import type { NormalizedGame } from '../types/sports';

interface HeadlinesTickerProps {
  games: NormalizedGame[];
  noSpoiler?: boolean;
  onSelectGame: (gameId: string) => void;
}

export function HeadlinesTicker({ games, noSpoiler = false, onSelectGame }: HeadlinesTickerProps) {
  if (noSpoiler) {
    return (
      <div className="fids-ticker-bar" role="region" aria-label="No-spoiler mode notice">
        <span className="fids-ticker-bar__label">TICKER</span>
        <div className="fids-ticker-bar__viewport">
          <span className="fids-ticker-bar__item">
            NO-SPOILER MODE ACTIVE &middot; SCORES, RECAPS &amp; PLAY-BY-PLAY MASKED
          </span>
        </div>
      </div>
    );
  }

  const tickerGames = games.filter((g) => g.state === 'in' || g.headline).slice(0, 12);
  if (tickerGames.length === 0) return null;

  const items = tickerGames.map((g) => {
    const score =
      g.state === 'pre'
        ? g.statusText
        : `${g.away.abbr} ${g.away.score} - ${g.home.score} ${g.home.abbr} (${g.statusText})`;
    const text = g.headline ? `${g.leagueCode}: ${score} · ${g.headline}` : `${g.leagueCode}: ${score}`;
    return { id: g.id, text, isLive: g.state === 'in' };
  });

  const trackItems = [...items, ...items];

  return (
    <div className="fids-ticker-bar" role="region" aria-label="Live headlines ticker">
      <span className="fids-ticker-bar__label">TICKER</span>
      <div className="fids-ticker-bar__viewport">
        <div className="fids-ticker-bar__track">
          {trackItems.map((item, idx) => (
            <button
              key={`${item.id}-${idx}`}
              type="button"
              className={`fids-ticker-bar__item ${item.isLive ? 'fids-ticker-bar__item--live' : ''}`}
              onClick={() => onSelectGame(item.id)}
              title="Open game fullscreen"
            >
              {item.isLive && <span className="fids-led fids-led--green" aria-hidden="true" />}
              <span>{item.text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
