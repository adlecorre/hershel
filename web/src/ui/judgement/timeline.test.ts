import { describe, expect, it } from 'vitest';
import { realGame } from '../../test/real-data.ts';
import { duration, timeline, TIMING } from './timeline.ts';

const judgement = realGame?.judgement;

describe.skipIf(!judgement)('séquence de jugement (données réelles)', () => {
  it('Layton et Luke, réussite et échec, finissent sur la carte', () => {
    for (const character of ['layton', 'luke']) {
      const seq = judgement?.[character];
      expect(seq).toBeDefined();
      for (const frames of [seq?.correct ?? [], seq?.wrong ?? []]) {
        const steps = timeline(frames);
        expect(steps.at(-1)?.card).toBe(true);
        expect(steps.map((s) => s.frame)).toEqual(frames);
      }
    }
  });

  it('réussite : 3 plans puis la pose ; échec : 1 plan puis la pose', () => {
    const correct = timeline(judgement?.layton?.correct ?? []);
    const holds = correct.filter((s) => s.ms === TIMING.hold).length;
    expect(holds).toBe(3);
    const wrong = timeline(judgement?.layton?.wrong ?? []);
    expect(wrong.filter((s) => s.ms === TIMING.hold).length).toBe(1);
    // 4,5 s jusqu'à la carte en réussite, 2,7 s en échec.
    expect(duration(correct)).toBe(
      3 * (TIMING.blur + TIMING.between + TIMING.hold) + 3 * TIMING.blur + TIMING.finalHold,
    );
    expect(duration(correct)).toBe(4500);
    expect(duration(wrong)).toBe(2700);
  });
});

describe('vitesse', () => {
  it('divise les durées', () => {
    const frames = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'card'];
    expect(duration(timeline(frames, 2))).toBeCloseTo(duration(timeline(frames)) / 2, -1);
  });
});
