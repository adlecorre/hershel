import { useEffect, useState } from 'preact/hooks';
import type { Catalog } from '../core/data.ts';
import { music } from '../core/music.ts';

/** « 2:09 » */
const minutes = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/**
 * Paramètres (#/parametres, demandé le 13/12/2026). Son : volume, son coupé, et la salle
 * de musique du jeu (ses 19 morceaux, ses titres) pour choisir la musique des menus ;
 * choisir un morceau le fait entendre tout de suite, puisque cette page est un menu.
 */
export function Settings({ catalog }: { catalog: Catalog }) {
  const [, refresh] = useState(0);
  useEffect(() => music.subscribe(() => refresh((n) => n + 1)), []);
  const keys = catalog.game.jukebox ?? [];
  const titles = catalog.lang.musicTitles ?? {};
  // Sans choix : la musique du menu du jeu, qui est l'un des morceaux de la salle.
  const menuSrc = catalog.game.music?.menu?.src;
  const current =
    music.choice('menu') ?? keys.find((k) => catalog.game.music?.[k]?.src === menuSrc) ?? null;

  return (
    <section class="paper settings">
      <h2>Paramètres</h2>

      <h3>Son</h3>
      {music.supported ? (
        <div class="settings__row">
          <label class="settings__volume">
            Volume
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={music.volume}
              aria-valuetext={`${Math.round(music.volume * 100)} %`}
              onInput={(e) => {
                music.unlock();
                music.setVolume(Number(e.currentTarget.value));
              }}
            />
            <output>{Math.round(music.volume * 100)} %</output>
          </label>
          <label class="settings__check">
            <input
              type="checkbox"
              checked={music.muted}
              onChange={() => {
                music.unlock();
                music.toggleMute();
              }}
            />
            Son coupé
          </label>
        </div>
      ) : (
        <p>Ce navigateur ne sait pas jouer le son.</p>
      )}

      {keys.length > 0 && (
        <fieldset class="jukebox">
          <legend>Salle de musique : musique des menus</legend>
          <ol class="jukebox__list">
            {keys.map((key, i) => {
              const track = catalog.game.music?.[key];
              return (
                <li key={key}>
                  <label class={`jukebox__track${current === key ? ' jukebox__track--on' : ''}`}>
                    <input
                      type="radio"
                      name="menu-music"
                      checked={current === key}
                      onChange={() => {
                        music.unlock();
                        music.setChoice('menu', key);
                      }}
                    />
                    <span class="jukebox__number">{String(i + 1).padStart(2, '0')}</span>
                    <span class="jukebox__title">{titles[key] ?? key}</span>
                    {track && <span class="jukebox__time">{minutes(track.duration)}</span>}
                  </label>
                </li>
              );
            })}
          </ol>
        </fieldset>
      )}
    </section>
  );
}
