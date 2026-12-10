/**
 * Rendu des codes de mise en forme du jeu :
 * - « #r…#x » : texte en rouge ;
 * - « @w » : pause dans l'écriture progressive de l'énoncé (`ui/typing.ts`) ; retirée du
 *   rendu, pas de la donnée.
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

interface RichTextProps {
  text: string;
  /**
   * Écriture progressive : nombre de caractères visibles. La suite reste en place, mais
   * invisible : le bloc garde sa taille, les lignes ne sautent pas pendant l'écriture.
   */
  shown?: number | undefined;
}

/** Segments à l'écran : le rouge dans un span, le reste en texte simple. */
const draw = (list: Segment[]) =>
  list.map((s, i) =>
    s.red ? (
      <span key={i} class="text-red">
        {s.text}
      </span>
    ) : (
      s.text
    ),
  );

export function RichText({ text, shown }: RichTextProps) {
  const segments = parseRichText(reflow(text));
  if (shown === undefined) return <span class="rich-text">{draw(segments)}</span>;
  const visible: Segment[] = [];
  const rest: Segment[] = [];
  let left = shown;
  for (const s of segments) {
    const cut = Math.max(0, Math.min(left, s.text.length));
    if (cut > 0) visible.push({ text: s.text.slice(0, cut), red: s.red });
    if (cut < s.text.length) rest.push({ text: s.text.slice(cut), red: s.red });
    left -= s.text.length;
  }
  return (
    <span class="rich-text">
      {draw(visible)}
      {rest.length > 0 && (
        <span class="rich-text__rest" aria-hidden="true">
          {draw(rest)}
        </span>
      )}
    </span>
  );
}
