import type { NormalizedGame } from '../types/sports';

let sharedAudioCtx: AudioContext | null = null;
let flapSoundEnabledFlag = false;

export function setFlapSoundEnabled(enabled: boolean): void {
  flapSoundEnabledFlag = enabled;
}

export function isFlapSoundEnabled(): boolean {
  return flapSoundEnabledFlag;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Play a subtle crisp mechanical split-flap click using a short filtered noise burst.
 */
export function playFlapClick(force = false): void {
  if (!force && !flapSoundEnabledFlag) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.028;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i += 1) {
    const env = Math.exp(-i / (bufferSize * 0.22));
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1450, now);
  filter.Q.setValueAtTime(1.8, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

/**
 * Play a subtle two-tone airport PA chime (E5 -> C5) using Web Audio API.
 */
export function playAirportChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const tones = [
    { freq: 659.25, start: 0, dur: 0.24 }, // E5
    { freq: 523.25, start: 0.18, dur: 0.42 }, // C5
  ];

  for (const t of tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(t.freq, now + t.start);

    gain.gain.setValueAtTime(0.0001, now + t.start);
    gain.gain.exponentialRampToValueAtTime(0.075, now + t.start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + t.start);
    osc.stop(now + t.start + t.dur + 0.02);
  }
}

export function canUseNotifications(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!canUseNotifications()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendFavoriteNotification(game: NormalizedGame, reason: 'score' | 'live'): void {
  if (!canUseNotifications() || Notification.permission !== 'granted') return;

  const title =
    reason === 'live'
      ? `${game.leagueCode} LIVE · ${game.away.abbr} @ ${game.home.abbr}`
      : `${game.leagueCode} SCORE · ${game.away.abbr} ${game.away.score} - ${game.home.score} ${game.home.abbr}`;

  const body =
    reason === 'live'
      ? `${game.away.shortName} vs ${game.home.shortName} is now underway (${game.statusText}).`
      : `${game.away.shortName} ${game.away.score}, ${game.home.shortName} ${game.home.score} · ${game.statusText}`;

  try {
    const notification = new Notification(title, {
      body,
      tag: game.id,
      silent: true,
    });
    window.setTimeout(() => notification.close(), 6000);
  } catch {
    // Ignore environments that block direct Notification constructor
  }
}

export function canUseSpeechSynthesis(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function speakText(text: string): void {
  if (!canUseSpeechSynthesis()) return;
  try {
    const synth = window.speechSynthesis;
    if (synth.pending && synth.speaking) return;
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 1.02;
    utt.pitch = 0.96;
    utt.volume = 0.92;
    synth.speak(utt);
  } catch {
    // Ignore speech synthesis errors in restricted environments
  }
}

export function announceGameUpdatePA(
  game: NormalizedGame,
  kind: 'live' | 'score' | 'final',
  eventLabel?: string,
): void {
  playAirportChime();
  if (!canUseSpeechSynthesis()) return;

  let phrase: string;
  if (kind === 'live') {
    phrase = `${game.leagueCode} live now. ${game.away.shortName} at ${game.home.shortName}.`;
  } else if (kind === 'final') {
    phrase = `${game.leagueCode} final. ${game.away.shortName} ${game.away.score}, ${game.home.shortName} ${game.home.score}.`;
  } else {
    const tag = eventLabel ? `${eventLabel}. ` : '';
    phrase = `${game.leagueCode} score update. ${tag}${game.away.shortName} ${game.away.score}, ${game.home.shortName} ${game.home.score}.`;
  }

  window.setTimeout(() => speakText(phrase), 520);
}

export function playTestPAAnnouncement(): void {
  playAirportChime();
  if (!canUseSpeechSynthesis()) return;
  window.setTimeout(() => {
    speakText('Attention terminal. Airport P A announcer is online. Live score updates active for pinned teams.');
  }, 520);
}
