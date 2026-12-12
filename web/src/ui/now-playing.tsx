import { faMusic } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'preact/hooks';
import { music, type NowPlaying as Track } from '../core/music.ts';
import { Icon } from './icon.tsx';

/** Le titre reste affiché ce temps, puis s'en va (sortie : même durée en CSS). */
export const NOW_PLAYING_MS = 4000;
const OUT_MS = 500;

/**
 * Titre du morceau qui commence, dans l'angle haut gauche (demandé le 13/12/2026) : il
 * glisse, reste quelques secondes, puis repart. Rien en muet : on n'entend rien.
 */
export function NowPlaying() {
  const [shown, setShown] = useState<Track | null>(null);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    let seen = music.nowPlaying?.serial ?? 0;
    let hide = 0;
    let gone = 0;
    const off = music.subscribe(() => {
      const now = music.nowPlaying;
      if (!now || now.serial === seen) return;
      // Musique baissée (écran d'ouverture d'une énigme) : on l'annoncera quand elle
      // remontera, au moment où on l'entend vraiment.
      if (music.isDucked) return;
      seen = now.serial;
      if (music.muted || music.volume === 0) return;
      clearTimeout(hide);
      clearTimeout(gone);
      setLeaving(false);
      setShown(now);
      hide = window.setTimeout(() => setLeaving(true), NOW_PLAYING_MS);
      gone = window.setTimeout(() => setShown(null), NOW_PLAYING_MS + OUT_MS);
    });
    return () => {
      off();
      clearTimeout(hide);
      clearTimeout(gone);
    };
  }, []);
  if (!shown) return null;
  return (
    <div
      key={shown.serial}
      class={`now-playing${leaving ? ' now-playing--out' : ''}`}
      role="status"
      aria-label={`Musique : ${shown.title}${shown.source ? `, ${shown.source}` : ''}`}
    >
      <Icon icon={faMusic} class="now-playing__icon" />
      <span class="now-playing__text" aria-hidden="true">
        <span class="now-playing__title">{shown.title}</span>
        {shown.source && <span class="now-playing__source">{shown.source}</span>}
      </span>
    </div>
  );
}
