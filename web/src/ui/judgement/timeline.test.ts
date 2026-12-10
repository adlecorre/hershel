import { describe, expect, it } from 'vitest';
import { realGame } from '../../test/real-data.ts';
import { duration, soundsOf, timeline } from './timeline.ts';

const judgement = realGame?.judgement;

describe.skipIf(!judgement)('séquence de jugement (données réelles, rythme du jeu)', () => {
  it('Layton et Luke, réussite et échec, finissent sur la carte', () => {
    for (const character of ['layton', 'luke']) {
      for (const outcome of ['correct', 'wrong'] as const) {
        const seq = judgement?.[character]?.[outcome];
        if (!seq) throw new Error(`${character} ${outcome} absent`);
        const steps = timeline(seq);
        expect(steps.at(-1)).toMatchObject({ frame: seq.card, card: true });
        // 13 images avant la carte, découpée en mot et ville.
        expect(steps.filter((s) => s.frame && !s.card)).toHaveLength(13);
        expect(seq.cardParts).toBeDefined();
        // Jingle au début, jingle de la pose, trois répliques au verdict, trois à la
        // délibération.
        expect(soundsOf(seq)).toHaveLength(8);
      }
    }
  });

  it('environ 1,65 s avant la carte : la musique (1,75 s) s’éteint avec l’animation', () => {
    const seq = judgement?.layton?.correct;
    if (!seq) throw new Error('absent');
    const ms = duration(timeline(seq));
    expect(ms).toBeGreaterThan(1600);
    expect(ms).toBeLessThan(seq.musicFade ?? 0);
  });

  it('la vitesse divise les durées', () => {
    const seq = judgement?.luke?.wrong;
    if (!seq) throw new Error('absent');
    expect(duration(timeline(seq, 0.5))).toBeCloseTo(duration(timeline(seq)) * 2, -2);
  });
});
