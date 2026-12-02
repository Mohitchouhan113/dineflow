import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { cn } from "../../utils/cn";
import {
  SOUND_ALERTS_EVENT,
  isSoundAlertsEnabled,
  primeAudio,
  setSoundAlertsEnabled,
} from "../../utils/alerts";

/**
 * One-click audio unlock for new-order chimes + voice announcements.
 * Browsers only allow audio after a user gesture, so this button both stores
 * the preference and primes the AudioContext / speech engine.
 */
export default function SoundAlertsToggle({ className }) {
  const [enabled, setEnabled] = useState(isSoundAlertsEnabled);

  useEffect(() => {
    const sync = (event) => setEnabled(!!event.detail);
    window.addEventListener(SOUND_ALERTS_EVENT, sync);
    return () => window.removeEventListener(SOUND_ALERTS_EVENT, sync);
  }, []);

  const toggle = () => {
    const next = !enabled;
    setSoundAlertsEnabled(next);
    setEnabled(next);
    if (next) primeAudio();
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      title={enabled ? "Sound alerts are on" : "Enable sound alerts"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors",
        enabled
          ? "border-success/25 bg-success/10 text-success hover:bg-success/15"
          : "border-border bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary",
        className
      )}
    >
      {enabled ? (
        <Volume2 className="h-3.5 w-3.5" />
      ) : (
        <VolumeX className="h-3.5 w-3.5" />
      )}
      <span className="hidden sm:inline">
        {enabled ? "Sound alerts on" : "Enable Sound Alerts"}
      </span>
      <span className="sm:hidden">{enabled ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
