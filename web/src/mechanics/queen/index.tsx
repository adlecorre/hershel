import { render } from 'preact';
import type { AssetRef, SpriteSheet } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { percentBox } from '../stage.ts';
import { history } from '../history.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import { CELL, checkQueen, parseQueen, solveQueen, type Cell, type QueenDef } from './model.ts';

const SHEET = 'ani/queen_gfx.png';

interface ViewProps {
  def: QueenDef;
  placed: Cell[];
  sheet: AssetRef | undefined;
  sprites: SpriteSheet | undefined;
  onToggle: (cell: Cell) => void;
}

const COLS = 'abcdefgh';

/**
 * Casier à droite du plateau, où attendent les dames à poser (oChessboardObject::Draw) :
 * deux colonnes, x = 562 + (i mod 2) × 58, y = 192 + ⌊i / 2⌋ × 56. Repère de l'image,
 * sans le décalage de 17 px des paramètres : vérifié sur le fond, chaque dame tombe au
 * milieu de sa case (cases de 58 × 56).
 */
const spareAt = (i: number) => ({ x: 562 + (i % 2) * 58, y: 192 + Math.floor(i / 2) * 56 });

function QueenView({ def, placed, sheet, sprites, onToggle }: ViewProps) {
  const style = (anim: string) => {
    const frame = sprites?.frames[sprites.animations[anim]?.[0] ?? -1];
    return sheet?.width && sheet.height && frame
      ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, frame)
      : {};
  };
  const cells: Cell[] = [];
  for (let r = 0; r < def.n; r++) for (let c = 0; c < def.n; c++) cells.push([c, r]);
  const spares = Math.max(0, def.count - placed.length);
  return (
    <div class="queen" role="grid" aria-label={`Échiquier ${def.n} × ${def.n}`}>
      {Array.from({ length: spares }, (_, i) => {
        const at = spareAt(i);
        return (
          <span
            key={`spare-${i}`}
            class="queen__spare"
            aria-hidden="true"
            style={{ ...percentBox(at.x, at.y, CELL, CELL), ...style('q1') }}
          />
        );
      })}
      {cells.map(([c, r]) => {
        const fixed = def.fixed.some((f) => f[0] === c && f[1] === r);
        const mine = placed.some((p) => p[0] === c && p[1] === r);
        const name = `${COLS[c] ?? c}${def.n - r}`;
        return (
          <button
            key={`${c}-${r}`}
            type="button"
            role="gridcell"
            class={`queen__cell${fixed ? ' queen__cell--fixed' : ''}`}
            aria-label={`Case ${name}${fixed ? ', dame imposée' : mine ? ', dame' : ''}`}
            aria-pressed={fixed || mine}
            disabled={fixed}
            style={{
              ...percentBox(def.x + c * CELL, def.y + r * CELL, CELL, CELL),
              ...(fixed ? style('q3') : mine ? style('q1') : {}),
            }}
            onClick={() => onToggle([c, r])}
          />
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseQueen(ctx.puzzle);
    const sheet = ctx.asset(SHEET);
    const sprites = ctx.sprite(SHEET);
    let placed: Cell[] = [];
    let message = '';
    const past = history<Cell[]>();

    const draw = () => {
      ctx.setRetryEnabled(past.size > 0);
      render(
        <QueenView
          def={def}
          placed={placed}
          sheet={sheet}
          sprites={sprites}
          onToggle={([c, r]) => {
            const had = placed.some((p) => p[0] === c && p[1] === r);
            if (had) {
              past.push(placed);
              placed = placed.filter((p) => p[0] !== c || p[1] !== r);
              message = '';
              ctx.play('drag.pick'); // dame retirée (oQueenObject : SE_175)
            } else if (placed.length >= def.count) {
              // Rien ne se passe, en silence : le son de refus gênait (retour de
              // l'utilisateur, 13/12/2026). Le message reste pour les lecteurs d'écran.
              message = `Toutes les dames sont posées : retirez-en une d'abord.`;
            } else {
              past.push(placed);
              placed = [...placed, [c, r]];
              message = '';
              ctx.play('drag.drop'); // dame posée (SE_176)
            }
            draw();
          }}
        />,
        stage,
      );
      render(
        <div class="mechanic-status">
          <span>
            Dames : {placed.length} / {def.count}
          </span>
          <span role="status">{message}</span>
        </div>,
        panel,
      );
    };
    draw();

    return {
      reset() {
        past.clear();
        placed = [];
        message = '';
        draw();
      },
      undo() {
        const before = past.pop();
        if (!before) return;
        placed = before;
        message = '';
        draw();
      },
      getState: () => placed,
      validate() {
        const result = checkQueen(def, placed);
        // qQueenObject::Do : SE_215 si juste, SE_216 si des dames sont en prise.
        if (result === true) ctx.play('queen.done');
        else if (result === false) ctx.play('queen.wrong');
        return result;
      },
      solve() {
        past.clear();
        placed = solveQueen(def) ?? [];
        message = '';
        draw();
      },
      destroy() {
        render(null, stage);
        render(null, panel);
      },
    };
  },
};
