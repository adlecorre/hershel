import { faVolumeHigh, faVolumeLow, faVolumeXmark } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useRef, useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { Icon } from './icon.tsx';

/** Curseur ouvert sur écran tactile : refermé après ce délai sans y toucher [ms]. */
const CLOSE_AFTER_MS = 4000;

const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

/**
 * Son, toujours visible : un clic coupe ou rallume ; le curseur règle le volume. À la
 * souris, il se déploie au survol. Sur écran tactile (pas de survol), le premier appui
 * l'ouvre, l'appui suivant coupe ou rallume ; il se referme si l'on touche ailleurs ou
 * après quelques secondes. Le volume est retenu d'une visite à l'autre.
 */
export function SoundToggle() {
  const [, refresh] = useState(0);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => music.subscribe(() => refresh((n) => n + 1)), []);

  const keepOpen = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), CLOSE_AFTER_MS);
  };

  useEffect(() => {
    if (!open) return;
    keepOpen();
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      clearTimeout(timer.current);
    };
  }, [open]);

  if (!music.supported) return null;
  const silent = music.muted || music.volume === 0;
  // Tactile, curseur fermé : l'appui ouvre le réglage, le bouton le dit.
  const opens = touchScreen() && !open;
  const label = opens ? 'Régler le son' : silent ? 'Activer le son' : 'Couper le son';
  return (
    <div class={`sound${open ? ' sound--open' : ''}`} ref={root}>
      <input
        class="sound__volume"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={music.volume}
        style={{ '--vol': `${Math.round(music.volume * 100)}%` }}
        aria-label="Volume"
        aria-valuetext={`${Math.round(music.volume * 100)} %`}
        onInput={(e) => {
          music.unlock();
          music.setVolume(Number(e.currentTarget.value));
          if (open) keepOpen();
        }}
      />
      <button
        type="button"
        class="sound-toggle"
        aria-pressed={opens ? undefined : !silent}
        aria-expanded={opens ? false : undefined}
        aria-label={label}
        onClick={() => {
          music.unlock();
          if (opens) {
            setOpen(true);
            return;
          }
          music.toggleMute();
          if (open) keepOpen();
        }}
      >
        <Icon icon={silent ? faVolumeXmark : music.volume < 0.5 ? faVolumeLow : faVolumeHigh} />
      </button>
    </div>
  );
}
