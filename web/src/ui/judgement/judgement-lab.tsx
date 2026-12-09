import { useMemo, useState } from 'preact/hooks';
import type { Catalog } from '../../core/data.ts';
import { JudgementPlayer } from './player.tsx';
import { duration, JUDGEMENT_SPEED, timeline } from './timeline.ts';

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
  const [speed, setSpeed] = useState(JUDGEMENT_SPEED);
  const [run, setRun] = useState(0);

  const seq = judgement[character]?.[outcome];
  const ms = useMemo(() => (seq ? duration(timeline(seq, speed)) : 0), [seq, speed]);

  if (!characters.length) {
    return <p class="notice">Ce jeu ne fournit pas de séquence de jugement.</p>;
  }
  return (
    <section class="lab">
      <h1 class="lab__title">Test : séquence de jugement</h1>
      <p class="lab__note">
        Images, durées et sons lus dans le code du jeu (docs/judgement.md). Jusqu’à la carte :{' '}
        {(ms / 1000).toFixed(2).replace('.', ',')} s.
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
        <button type="button" class="button" onClick={() => setRun((r) => r + 1)}>
          Rejouer
        </button>
      </div>

      <div class="lab__screen">
        {seq && (
          <JudgementPlayer
            catalog={catalog}
            seq={seq}
            label={outcome === 'correct' ? 'CORRECT' : 'INCORRECT'}
            outcome={outcome}
            speed={speed}
            run={run}
          />
        )}
      </div>
    </section>
  );
}
