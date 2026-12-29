import { useEffect, useState } from 'react';

interface ClockSnapshot {
  timeText: string;
  dateText: string;
  tzText: string;
}

function buildSnapshot(date: Date, hour24: boolean): ClockSnapshot {
  const timeText = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: !hour24,
  }).format(date);

  const dateText = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: '2-digit',
  })
    .format(date)
    .toUpperCase();

  const tzPart = new Intl.DateTimeFormat(undefined, {
    timeZoneName: 'short',
  })
    .formatToParts(date)
    .find((p) => p.type === 'timeZoneName');

  return {
    timeText,
    dateText,
    tzText: tzPart?.value ?? '',
  };
}

export function useClock(hour24 = false): ClockSnapshot {
  const [snapshot, setSnapshot] = useState<ClockSnapshot>(() => buildSnapshot(new Date(), hour24));

  useEffect(() => {
    const sync = () => setSnapshot(buildSnapshot(new Date(), hour24));
    const initId = window.setTimeout(sync, 0);
    const id = window.setInterval(sync, 1000);
    return () => {
      window.clearTimeout(initId);
      window.clearInterval(id);
    };
  }, [hour24]);

  return snapshot;
}
