import { useEffect, useMemo, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { duration, timeline } from './timeline.ts';

const NAMES: Record<string, string> = { layton: 'Layton', luke: 'Luke' };
type Outcome = 'correct' | 'wrong';

/**
 * Page de test (non liée) : joue la séquence de jugement du jeu pour régler le rythme
 * à l'œil avant de la brancher sur la validation des énigmes.
 */
export function JudgementLab({ catalog }: { catalog: Catalog }) {
  const judgement = catalog.game.judgement ?? {};
  const characters = Object.keys(judgement);
  const [character, setCharacter] = useState(characters[0] ?? '');
  const [outcome, setOutcome] = useState<Outcome>('correct');
  const [speed, setSpeed] = useState(1);
  const [run, setRun] = useState(0);
  const [index, setIndex] = useState(-1);
  const [ready, setReady] = useState(false);

  const frames = judgement[character]?.[outcome];
  const steps = useMemo(() => timeline(frames ?? [], speed), [frames, speed]);
  const urls = useMemo(
    () => steps.map((s) => assetRef(catalog, s.frame)?.src ?? ''),
    [steps, catalog],
  );

  // Toutes les images décodées avant de jouer : sinon les premières images sautent.
  useEffect(() => {
    let alive = true;
    setReady(false);
    setIndex(-1);
    Promise.all(
      urls.map((src) => {
        const i = new Image();
        i.src = src;
        return i.decode().catch(() => undefined);
      }),
    ).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [urls]);

  // Lecture : une minuterie par image, rien entre deux séquences.
  useEffect(() => {
    if (!ready) return;
    let i = 0;
    let timer = 0;
    const next = () => {
      setIndex(i);
      const step = steps[i];
      if (!step || step.card) return;
      i += 1;
      timer = window.setTimeout(next, step.ms);
    };
    next();
    return () => clearTimeout(timer);
  }, [ready, run, steps]);

  if (!characters.length) {
    return <p class="notice">Ce jeu ne fournit pas de séquence de jugement.</p>;
  }
  const step = steps[index];

  return (
    <section class="lab">
      <h1 class="lab__title">Test : séquence de jugement</h1>
      <p class="lab__note">
        Images du jeu ; ordre déduit des images, durées choisies à l’œil (hypothèse,
        docs/judgement.md). Jusqu’à la carte :{' '}
        {(duration(steps) / 1000).toFixed(2).replace('.', ',')} s.
      </p>
      <div class="lab__controls">
        <fieldset>
          <legend>Personnage</legend>
          {characters.map((c) => (
            <label key={c}>
              <input
                type="radio"
                name="character"
                checked={c === character}
                onChange={() => setCharacter(c)}
              />
              {NAMES[c] ?? c}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Réponse</legend>
          <label>
            <input
              type="radio"
              name="outcome"
              checked={outcome === 'correct'}
              onChange={() => setOutcome('correct')}
            />
            Juste
          </label>
          <label>
            <input
              type="radio"
              name="outcome"
              checked={outcome === 'wrong'}
              onChange={() => setOutcome('wrong')}
            />
            Fausse
          </label>
        </fieldset>
        <label class="lab__speed">
          Vitesse × {speed.toFixed(2).replace('.', ',')}
          <input
            type="range"
            min="0.25"
            max="2"
            step="0.05"
            value={speed}
            onInput={(e) => setSpeed(Number(e.currentTarget.value))}
          />
        </label>
        <button type="button" class="button" onClick={() => setRun((r) => r + 1)} disabled={!ready}>
          Rejouer
        </button>
      </div>

      <div class="lab__screen" aria-live="polite">
        {!ready && <p class="lab__wait">Préparation des images…</p>}
        {step && (
          <img
            key={step.card ? 'card' : 'frame'}
            class={step.card ? 'lab__card' : 'lab__frame'}
            src={urls[index]}
            alt={step.card ? (outcome === 'correct' ? 'CORRECT' : 'INCORRECT') : ''}
          />
        )}
      </div>
    </section>
  );
}
