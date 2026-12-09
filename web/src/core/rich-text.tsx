/**
 * Rendu des codes de mise en forme du jeu :
 * - « #r…#x » : texte en rouge ;
 * - « @w » : pause dans l'affichage progressif du texte. Le texte est pour l'instant
 *   affiché d'un bloc : la pause n'a donc pas d'effet visible (elle est retirée du rendu,
 *   pas de la donnée).
 */

/**
 * Les textes du jeu sont coupés à la main pour l'écran de la DS. Dans une colonne plus
 * étroite ou plus large, ces coupures cassent les phrases (« représentent un / chien »).
 * Règle : un retour à la ligne suivi d'une minuscule continue la phrase (il devient une
 * espace) ; les autres restent (paragraphes, listes, lignes qui commencent par une
 * majuscule, un chiffre ou un symbole). Les codes #r, #x, @w sont traversés.
 */
export function reflow(source: string): string {
  return source.replace(/(?<!\n)\n(?=(?:#[rx]|@w)*[a-zà-öø-ÿœæ])/gu, ' ');
}

export interface Segment {
  text: string;
  red: boolean;
}

export function parseRichText(source: string): Segment[] {
  const segments: Segment[] = [];
  let red = false;
  let buffer = '';
  const flush = () => {
    if (buffer) segments.push({ text: buffer, red });
    buffer = '';
  };
  for (let i = 0; i < source.length; i++) {
    const pair = source.slice(i, i + 2);
    if (pair === '#r' || pair === '#x') {
      flush();
      red = pair === '#r';
      i++;
    } else if (pair === '@w') {
      i++;
    } else {
      buffer += source[i];
    }
  }
  flush();
  return segments;
}

export function RichText({ text }: { text: string }) {
  return (
    <span class="rich-text">
      {parseRichText(reflow(text)).map((s, i) =>
        s.red ? (
          <span key={i} class="text-red">
            {s.text}
          </span>
        ) : (
          s.text
        ),
      )}
    </span>
  );
}
