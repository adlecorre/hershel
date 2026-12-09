import { faVolumeHigh, faVolumeXmark } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { Icon } from './icon.tsx';

/** Bouton du son, toujours visible. Le choix est retenu d'une visite à l'autre. */
export function SoundToggle() {
  const [, refresh] = useState(0);
  useEffect(() => music.subscribe(() => refresh((n) => n + 1)), []);
  if (!music.supported) return null;
  return (
    <button
      type="button"
      class="sound-toggle"
      aria-pressed={!music.muted}
      aria-label={music.muted ? 'Activer la musique' : 'Couper la musique'}
      title={music.muted ? 'Activer la musique' : 'Couper la musique'}
      onClick={() => {
        music.unlock();
        music.toggleMute();
      }}
    >
      <Icon icon={music.muted ? faVolumeXmark : faVolumeHigh} />
    </button>
  );
}
