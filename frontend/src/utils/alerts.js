// Sound + voice alert helpers shared by the vendor dashboard and kitchen screen.

const STORAGE_KEY = "df-sound-alerts";
export const SOUND_ALERTS_EVENT = "df:sound-alerts-changed";

let audioContext = null;

export function isSoundAlertsEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

function getAudioContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext || audioContext.state === "closed") audioContext = new Ctx();
  return audioContext;
}

/**
 * Called from a user gesture ("Enable Sound Alerts"): resumes the audio
 * context so later chimes and speech are never blocked by autoplay policy.
 */
export function primeAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") ctx.resume();

    // Silent 1-sample buffer — unlocks playback on iOS/Safari.
    if (ctx) {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }

    if ("speechSynthesis" in window) {
      const warmup = new SpeechSynthesisUtterance(" ");
      warmup.volume = 0;
      window.speechSynthesis.speak(warmup);
    }
  } catch {
    /* audio unavailable — alerts stay silent */
  }
}

export function setSoundAlertsEnabled(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  if (enabled) primeAudio();
  window.dispatchEvent(new CustomEvent(SOUND_ALERTS_EVENT, { detail: enabled }));
}

/** Crisp two-tone chime. */
export function playOrderChime() {
  if (!isSoundAlertsEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    [880, 1318.5].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + index * 0.16;

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);

      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.4);
    });
  } catch {
    /* ignore */
  }
}

export function speak(text) {
  if (!isSoundAlertsEnabled()) return;
  if (!("speechSynthesis" in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.lang = "en-IN";
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  } catch {
    /* ignore */
  }
}

/** Chime, then the spoken add-on announcement. */
export function announceAddOn(tableLabel) {
  if (!isSoundAlertsEnabled()) return;
  playOrderChime();
  window.setTimeout(() => {
    speak(`Additional items ordered on Table ${tableLabel}`);
  }, 850);
}

/** Chime, then the spoken announcement. */
export function announceNewOrder(tableLabel) {
  if (!isSoundAlertsEnabled()) return;
  playOrderChime();
  window.setTimeout(() => {
    speak(`New order received on Table ${tableLabel}`);
  }, 850);
}
