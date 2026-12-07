import { paramsOf, type Puzzle } from '../../core/data.ts';

/**
 * Draw Input2 : le joueur écrit une réponse dans un ou plusieurs champs.
 * Opcodes (voir docs/mechanics/draw-input2.md) :
 * - 168 [mode, nbChamps] : mode 0 = chiffres, 1 = lettres ;
 * - 250 [index, x, y, longueur] : champ ; x < 0 = position par défaut (hypothèse) ;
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
      ...(x >= 0 ? { position: { x, y } } : {}),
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
