let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(freq: number, durationSec: number, gainPeak: number, delaySec = 0, type: OscillatorType = 'sine') {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Graceful audio fallback
  }
}

export function playSessionStartSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.28, 0.06, 0, 'sine');
  playTone(659.25, 0.42, 0.055, 0.08, 'triangle');
}

export function playSessionCompleteSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.25, 0.06, 0, 'sine');
  playTone(659.25, 0.3, 0.06, 0.09, 'sine');
  playTone(783.99, 0.55, 0.065, 0.19, 'triangle');
}

export function playMilestoneSound(enabled: boolean) {
  if (!enabled) return;
  playTone(587.33, 0.3, 0.06, 0, 'sine');
  playTone(880, 0.45, 0.06, 0.11, 'sine');
  playTone(1046.5, 0.65, 0.05, 0.24, 'triangle');
}

export function playSoftAlertSound(enabled: boolean) {
  if (!enabled) return;
  playTone(329.63, 0.24, 0.05, 0, 'triangle');
  playTone(261.63, 0.34, 0.045, 0.12, 'sine');
}
