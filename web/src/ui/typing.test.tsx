import { render } from 'preact';
import { describe, expect, it } from 'vitest';
import { parseRichText, reflow, RichText } from '../core/rich-text.tsx';
import { realFrench } from '../test/real-data.ts';
import { revealTimes, shownAt } from './typing.ts';

const visibleLength = (source: string) =>
  parseRichText(reflow(source)).reduce((n, s) => n + s.text.length, 0);

describe('écriture de l’énoncé', () => {
  it('un instant par caractère visible, codes retirés', () => {
    expect(revealTimes('ab#rc#x', 10, 100)).toEqual([10, 20, 30]);
  });

  it('@w : une pause avant le caractère suivant', () => {
    expect(revealTimes('a@wb', 10, 100)).toEqual([10, 120]);
  });

  it('nombre de caractères écrits à un instant donné', () => {
    const times = [10, 20, 120];
    expect(shownAt(times, 0)).toBe(0);
    expect(shownAt(times, 10)).toBe(1);
    expect(shownAt(times, 119)).toBe(2);
    expect(shownAt(times, 5000)).toBe(3);
  });

  it.skipIf(!realFrench)('les vrais énoncés : autant d’instants que de caractères rendus', () => {
    for (const p of Object.values(realFrench?.puzzles ?? {})) {
      expect(revealTimes(p.question)).toHaveLength(visibleLength(p.question));
    }
  });
});

describe('RichText partiel', () => {
  const draw = (shown?: number) => {
    const root = document.createElement('div');
    render(<RichText text="Trouvez #rle chat#x vite." shown={shown} />, root);
    return root;
  };

  it('la suite est là mais cachée : le bloc garde sa taille', () => {
    const root = draw(10);
    const rest = root.querySelector('.rich-text__rest');
    expect(rest?.textContent).toBe(' chat vite.');
    expect(rest?.getAttribute('aria-hidden')).toBe('true');
    expect(root.textContent).toBe('Trouvez le chat vite.');
    // le rouge commencé reste rouge, des deux côtés de la coupure
    expect([...root.querySelectorAll('.text-red')].map((e) => e.textContent)).toEqual([
      'le',
      ' chat',
    ]);
  });

  it('tout écrit : plus de reste', () => {
    expect(draw(999).querySelector('.rich-text__rest')).toBeNull();
    expect(draw().querySelector('.rich-text__rest')).toBeNull();
  });
});
