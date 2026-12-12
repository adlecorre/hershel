import { useState } from 'preact/hooks';
import { SKETCHES, SketchIcon, Thinking, UNREADABLE } from './theatre/thinking.tsx';
import '../styles/sketch-lab.css';

/**
 * Page de test des croquis du fond (#/test/croquis, en développement seulement) : tout
 * l'écran sert de fond, avec le même placement que sur les énigmes ; un panneau montre
 * chaque forme du dossier assets/croquis et relance le tirage des places.
 */
export function SketchLab() {
  const [round, setRound] = useState(1);
  const [still, setStill] = useState(true);
  return (
    <div class="sketch-lab">
      <div class="sketch-lab__stage">
        <Thinking seed={`essai-${round}`} avoid=".sketch-lab__panel, .sound" still={still} />
      </div>
      <aside class="sketch-lab__panel">
        <h1>Croquis du fond</h1>
        <p>
          {SKETCHES.length} formes dans <code>web/src/assets/croquis</code>. Le fond en place
          jusqu'à 10 à la fois, à des endroits tirés au hasard ; sur les énigmes, le tirage change à
          chaque énigme.
        </p>
        <div class="sketch-lab__actions">
          <button type="button" onClick={() => setRound((n) => n + 1)}>
            Nouveau tirage
          </button>
          <button type="button" aria-pressed={!still} onClick={() => setStill((s) => !s)}>
            {still ? 'Animer' : 'Tout afficher'}
          </button>
        </div>
        {UNREADABLE.length > 0 && (
          <p class="sketch-lab__warning">
            Sans trait lisible (ignorés) : {UNREADABLE.map((n) => `${n}.svg`).join(', ')}
          </p>
        )}
        <ul class="sketch-lab__grid">
          {SKETCHES.map((s) => (
            <li key={s.name}>
              <SketchIcon sketch={s} />
              <span>{s.name}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
