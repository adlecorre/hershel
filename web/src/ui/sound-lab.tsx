import { useState } from 'preact/hooks';
import type { Catalog } from '../core/data.ts';
import { music } from '../core/music.ts';

/**
 * Page de test (non liée, #/test/sons) : écouter chaque bruitage des mécaniques, dire
 * s'il va avec son geste, et copier le bilan pour le transmettre. Les rôles et leurs
 * sons sont des hypothèses tirées du code du jeu (docs/audio.md).
 */

/** Geste attaché à chaque rôle, par mécanique (et énigme où l'entendre). */
const GROUPS: { title: string; where: string; roles: [string, string][] }[] = [
  {
    title: 'Traversée',
    where: 'énigme 007',
    roles: [
      ['river.board', 'un animal monte sur le radeau'],
      ['river.unboard', 'un animal descend du radeau'],
      ['river.sail', 'le radeau traverse'],
      ['river.fail', 'échec (les poussins mangés)'],
    ],
  },
  {
    title: 'Allumettes',
    where: 'énigme 009',
    roles: [
      ['match.pick', 'prendre une allumette'],
      ['match.drop', 'lâcher une allumette'],
    ],
  },
  {
    title: 'Pièces',
    where: 'énigme 025',
    roles: [
      ['coin.pick', 'prendre une pièce'],
      ['coin.drop', 'poser une pièce'],
    ],
  },
  {
    title: 'Glisser-déposer et dames',
    where: 'énigmes 109, 080',
    roles: [
      ['drag.pick', 'prendre une pièce / retirer une dame'],
      ['drag.drop', 'poser une pièce / poser une dame'],
      ['queen.done', 'dames : Valider, réponse juste'],
      ['queen.wrong', 'dames : Valider, dames en prise'],
    ],
  },
  {
    title: 'Récipients',
    where: 'énigme 023',
    roles: [
      ['cup.lift', 'soulever un verre'],
      ['cup.pour', 'début du versement'],
      ['cup.flow', 'le liquide coule'],
      ['cup.back', 'le verre revient'],
    ],
  },
  {
    title: 'Balance',
    where: 'énigme 006',
    roles: [
      ['scale.pick', 'prendre un poids'],
      ['scale.drop', 'poser un poids'],
      ['balance', 'le fléau hésite (équilibre)'],
    ],
  },
  {
    title: 'Taquin',
    where: 'énigmes 019, 058, 135',
    roles: [
      ['slide.move', 'une pièce glisse'],
      ['slide.done', 'résolu (Slide Puzzle, ex. 019)'],
      ['slide.done.alt', 'résolu (énigmes 097, 132, 135)'],
      ['slide.done2', 'résolu (Slide Puzzle 2, ex. 058)'],
    ],
  },
  {
    title: 'Tuiles',
    where: 'énigme 027',
    roles: [
      ['tile.pick', 'prendre une tuile'],
      ['tile.drop', 'poser une tuile'],
    ],
  },
  {
    title: 'Découpe, liaisons, interrupteurs',
    where: 'énigmes 012, 020, 108, 092',
    roles: [
      ['line.add', 'découpe : un trait est posé'],
      ['connect.link', 'liaisons : un chemin est terminé'],
      ['switch.on', 'interrupteur allumé'],
      ['switch.off', 'interrupteur éteint'],
      ['switch.alt.on', 'énigme 092 : allumé'],
      ['switch.alt.off', 'énigme 092 : éteint'],
    ],
  },
  {
    title: 'Geste refusé',
    where: 'partout',
    roles: [['refuse', 'geste impossible (pièce de trop, radeau vide…)']],
  },
];

type Verdict = 'ok' | 'faux';

/** « assets/common/audio/se_170.webm » → « SE_170 ». */
const cueOf = (src: string) => /([a-z]+_\d+)\.\w+$/i.exec(src)?.[1]?.toUpperCase() ?? src;

export function SoundLab({ catalog }: { catalog: Catalog }) {
  const sounds = catalog.game.sounds ?? {};
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const report = GROUPS.flatMap((g) =>
    g.roles
      .filter(([role]) => verdicts[role] || notes[role])
      .map(([role, gesture]) => {
        const cue = sounds[role] ? cueOf(sounds[role].src) : '?';
        const note = notes[role] ? ` — ${notes[role]}` : '';
        return `${g.title} · ${gesture} (${role}, ${cue}) : ${verdicts[role] ?? '?'}${note}`;
      }),
  ).join('\n');

  const copy = () => {
    void navigator.clipboard?.writeText(report).then(() => setCopied(true));
  };

  return (
    <section class="lab sound-lab">
      <h1 class="lab__title">Test : bruitages des énigmes</h1>
      <p class="lab__note">
        Écoutez chaque son, dites s’il va avec son geste. « Faux » : notez ce qu’il évoque (par
        exemple « c’est plutôt la descente »). Puis copiez le bilan et collez-le-moi.
      </p>
      {GROUPS.map((g) => (
        <table key={g.title} class="sound-lab__group">
          <caption>
            {g.title} <span class="sound-lab__where">({g.where})</span>
          </caption>
          <tbody>
            {g.roles.map(([role, gesture]) => {
              const ref = sounds[role];
              return (
                <tr key={role}>
                  <td>
                    <button
                      type="button"
                      class="sound-lab__play"
                      disabled={!ref}
                      aria-label={`Écouter : ${gesture}`}
                      onClick={() => music.play(role)}
                    >
                      ▶
                    </button>
                  </td>
                  <td class="sound-lab__gesture">{gesture}</td>
                  <td class="sound-lab__cue">{ref ? cueOf(ref.src) : 'absent'}</td>
                  <td class="sound-lab__verdict">
                    {(['ok', 'faux'] as const).map((v) => (
                      <label key={v}>
                        <input
                          type="radio"
                          name={role}
                          checked={verdicts[role] === v}
                          onChange={() => {
                            setVerdicts({ ...verdicts, [role]: v });
                            setCopied(false);
                          }}
                        />
                        {v === 'ok' ? 'OK' : 'Faux'}
                      </label>
                    ))}
                  </td>
                  <td>
                    <input
                      type="text"
                      class="sound-lab__note"
                      aria-label={`Remarque : ${gesture}`}
                      value={notes[role] ?? ''}
                      onInput={(e) => {
                        setNotes({ ...notes, [role]: e.currentTarget.value });
                        setCopied(false);
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ))}
      <div class="sound-lab__report">
        <button type="button" onClick={copy} disabled={!report}>
          {copied ? 'Bilan copié' : 'Copier le bilan'}
        </button>
        {report && <pre>{report}</pre>}
      </div>
    </section>
  );
}
