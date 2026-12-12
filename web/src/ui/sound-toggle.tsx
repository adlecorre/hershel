import { faVolumeHigh, faVolumeLow, faVolumeXmark } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { Icon } from './icon.tsx';

/**
 * Son, toujours visible : un clic coupe ou rallume ; le curseur règle le volume (il se
 * déploie au survol, ou reste affiché sur écran tactile). Retenu d'une visite à l'autre.
 */
export function SoundToggle() {
  const [, refresh] = useState(0);
  useEffect(() => music.subscribe(() => refresh((n) => n + 1)), []);
  if (!music.supported) return null;
  const silent = music.muted || music.volume === 0;
  const label = silent ? 'Activer le son' : 'Couper le son';
  return (
    <div class="sound">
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
        }}
      />
      <button
        type="button"
        class="sound-toggle"
        aria-pressed={!silent}
        aria-label={label}
        onClick={() => {
          music.unlock();
          music.toggleMute();
        }}
      >
        <Icon icon={silent ? faVolumeXmark : music.volume < 0.5 ? faVolumeLow : faVolumeHigh} />
      </button>
    </div>
  );
}
