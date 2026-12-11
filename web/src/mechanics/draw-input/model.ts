import { paramsOf, type Puzzle } from '../../core/data.ts';

/**
 * Draw Input2 : le joueur écrit une réponse dans un ou plusieurs champs.
 * Opcodes (voir docs/mechanics/draw-input2.md) :
 * - 168 [mode, nbChamps] : mode 0 = chiffres, 1 = lettres ;
 * - 250 [index, x, y, longueur] : champ ; x < 0 = position prédéfinie (table du jeu) ;
 * - 251 [index, réponse] : réponse attendue du champ.
 */
export const OP_MODE = 168;
export const OP_FIELD = 250;
export const OP_ANSWER = 251;

export type InputMode = 'digits' | 'letters';

export interface Field {
  index: number;
  /** Position dans la scène 768×568, si elle est donnée explicitement. */
  position?: { x: number; y: number };
  /** Position prédéfinie du jeu (x de -1 à -5), sinon absente. */
  preset?: number;
  /** Nombre maximal de caractères. */
  length: number;
  answer: string;
}

export interface DrawInputDef {
  mode: InputMode;
  fields: Field[];
}

const num = (v: unknown, fallback = 0): number => (typeof v === 'number' ? v : fallback);

export function parseDrawInput(puzzle: Puzzle): DrawInputDef {
  const [modeArgs] = paramsOf(puzzle, OP_MODE);
  const mode: InputMode = num(modeArgs?.[0]) === 1 ? 'letters' : 'digits';

  const answers = new Map<number, string>();
  for (const args of paramsOf(puzzle, OP_ANSWER)) {
    answers.set(num(args[0]), String(args[1] ?? ''));
  }

  const fields: Field[] = [];
  for (const args of paramsOf(puzzle, OP_FIELD)) {
    const index = num(args[0]);
    const answer = answers.get(index);
    if (answer === undefined) continue;
    const x = num(args[1], -1);
    const y = num(args[2]);
    fields.push({
      index,
      ...(x >= 0 ? { position: { x, y } } : { preset: x }),
      length: Math.max(num(args[3], 1), answer.length),
      answer,
    });
  }
  fields.sort((a, b) => a.index - b.index);
  return { mode, fields };
}

/** Forme canonique d'une saisie : sans espaces, chiffres pleine chasse ramenés, minuscules. */
export function normalize(value: string): string {
  return value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
}

/** Pour les nombres, « 059 » vaut « 59 ». */
function sameAnswer(mode: InputMode, given: string, expected: string): boolean {
  const g = normalize(given);
  const e = normalize(expected);
  if (mode === 'digits' && /^\d+$/.test(g) && /^\d+$/.test(e)) {
    return BigInt(g) === BigInt(e);
  }
  return g === e;
}

/** Bonne réponse, champ par champ (mode débug). */
export function solveDrawInput(def: DrawInputDef): string[] {
  return def.fields.map((f) => f.answer);
}

/** null si un champ est encore vide : ce n'est pas encore une réponse. */
export function checkAnswers(def: DrawInputDef, values: readonly string[]): boolean | null {
  if (def.fields.length === 0) return false;
  if (def.fields.some((_, i) => normalize(values[i] ?? '') === '')) return null;
  return def.fields.every((f, i) => sameAnswer(def.mode, values[i] ?? '', f.answer));
}

/**
 * Cadre de réponse du jeu (ani/nazo_input_frame) : une variante par nombre de cases
 * (animations « 1 », « 2 », « 3 », « 4 », « 6 », « 8 »), la plus petite qui suffit.
 */
export const FRAME_SIZES = [1, 2, 3, 4, 6, 8] as const;
export const frameVariant = (length: number): number => FRAME_SIZES.find((n) => n >= length) ?? 8;

/** Zone blanche du cadre : 36 px depuis la gauche, cases de 32 px, de y 14 à 57 (sur 74). */
export const FRAME_HEIGHT = 74;
export const SLOT = { left: 36, width: 32, top: 14, bottom: 57 } as const;
export const frameWidth = (variant: number) => SLOT.left + variant * SLOT.width + 52;

/**
 * Positions prédéfinies, lues dans libll1.so (qDrawInput2Object::SetAnswerBox, table à
 * 0xf8934) : x, y dans la scène, et ancrage (0 : bord gauche du cadre en x, 1 : bord
 * droit, 2 : centre). -1 en haut à gauche, -2 en haut à droite, -3 en bas à gauche,
 * -4 en bas à droite, -5 au centre.
 */
const PRESETS: Record<number, [number, number, 0 | 1 | 2]> = {
  [-1]: [80, 50, 0],
  [-2]: [688, 50, 1],
  [-3]: [80, 378, 0],
  [-4]: [688, 378, 1],
  [-5]: [384, 240, 2],
};

/** Rectangle du cadre dans la scène 768×568. Position explicite : y remonté de 16 px (jeu). */
export function frameBox(field: Field): { x: number; y: number; width: number; height: number } {
  const width = frameWidth(frameVariant(field.length));
  if (field.position) {
    return { x: field.position.x, y: field.position.y - 16, width, height: FRAME_HEIGHT };
  }
  const [px, py, anchor] = PRESETS[field.preset ?? -2] ?? (PRESETS[-2] as [number, number, 0]);
  const x = anchor === 1 ? px - width : anchor === 2 ? px - width / 2 : px;
  return { x, y: py, width, height: FRAME_HEIGHT };
}
