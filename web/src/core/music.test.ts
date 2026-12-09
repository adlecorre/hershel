import { describe, expect, it } from 'vitest';
import { Music, readMuted } from './music.ts';

describe('musique', () => {
  it('le choix « muet » se relit, et un stockage cassé ne bloque rien', () => {
    expect(readMuted({ getItem: () => '1' })).toBe(true);
    expect(readMuted({ getItem: () => null })).toBe(false);
    expect(
      readMuted({
        getItem: () => {
          throw new Error('refusé');
        },
      }),
    ).toBe(false);
    expect(readMuted(null)).toBe(false);
  });

  it('sans geste du visiteur, rien ne démarre (et rien ne plante)', () => {
    const m = new Music();
    m.setTracks({ menu: { src: 'a.webm', duration: 10 } }, 'https://x/');
    m.want('menu');
    expect(m.unlocked).toBe(false);
  });
});
