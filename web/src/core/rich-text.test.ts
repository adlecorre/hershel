import { describe, expect, it } from 'vitest';
import { realFrench } from '../test/real-data.ts';
import { parseRichText, reflow, splitInitial } from './rich-text.tsx';

const realGameText = realFrench?.puzzles['1']?.question;

describe('parseRichText', () => {
  it('texte simple', () => {
    expect(parseRichText('Bonjour')).toEqual([{ text: 'Bonjour', red: false }]);
  });

  it('passage en rouge', () => {
    expect(parseRichText('Trouvez #rle chat#x vite.')).toEqual([
      { text: 'Trouvez ', red: false },
      { text: 'le chat', red: true },
      { text: ' vite.', red: false },
    ]);
  });

  it('pause retirée du rendu', () => {
    expect(parseRichText('Attendez...@w voilà')).toEqual([
      { text: 'Attendez... voilà', red: false },
    ]);
  });

  it('dièse isolé conservé', () => {
    expect(parseRichText('n°#1')).toEqual([{ text: 'n°#1', red: false }]);
  });
});

describe('reflow : coupures de la DS', () => {
  it('une coupure suivie d’une minuscule devient une espace', () => {
    expect(reflow('représentent un\nchien. Cette')).toBe('représentent un chien. Cette');
    expect(reflow('un\n#rmot rouge#x')).toBe('un #rmot rouge#x');
    expect(reflow('sans\nélan')).toBe('sans élan');
  });

  it('paragraphes, listes et majuscules restent', () => {
    expect(reflow('Fin.\n\nensuite')).toBe('Fin.\n\nensuite');
    expect(reflow('A : 3\nB : 4')).toBe('A : 3\nB : 4');
    expect(reflow('Combien ?\n1, 2 ou 3')).toBe('Combien ?\n1, 2 ou 3');
  });

  it.skipIf(!realGameText)('énigme 1 : l’énoncé se lit sans coupure au milieu des phrases', () => {
    const q = reflow(realGameText ?? '');
    expect(q).toContain('représentent un chien.');
    expect(q).toContain('\n\n');
  });
});

describe('splitInitial : lettrine dans son propre élément', () => {
  it('isole la première lettre, même en rouge ou après des espaces', () => {
    expect(splitInitial(parseRichText('Aux échecs'))).toEqual([
      { text: 'A', red: false, initial: true },
      { text: 'ux échecs', red: false },
    ]);
    expect(splitInitial(parseRichText('#rÊtes#x-vous'))).toEqual([
      { text: 'Ê', red: true, initial: true },
      { text: 'tes', red: true },
      { text: '-vous', red: false },
    ]);
    expect(splitInitial([{ text: '\n B', red: false }])).toEqual([
      { text: '\n ', red: false },
      { text: 'B', red: false, initial: true },
    ]);
  });

  it('texte vide : rien à isoler', () => {
    expect(splitInitial([])).toEqual([]);
  });
});
