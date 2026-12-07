import { describe, expect, it } from 'vitest';
import { parseRichText } from './rich-text.tsx';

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
