import { render } from 'preact';
import type { AssetRef, Rect } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import { history } from '../history.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  ROTATE_STEP,
  checkMatch,
  movedCount,
  parseMatch,
  samePose,
  snap,
  solveMatch,
  type MatchDef,
  type Pose,
} from './model.ts';

const SHEET = 'ani/match.png';
const DIGITS = 'ani/matchnum.png';
/** Taille de l'image d'une allumette dans la planche (allumette au centre). */
const FRAME = 160;
/** Zone de prise autour d'une allumette (longueur, épaisseur), en px de scène. */
const HIT = { length: 112, width: 28 };
/**
 * Comme dans le jeu : prise au centre = déplacer (cercle « move »), prise à une
 * extrémité = tourner (flèches « rotate »). Part de la demi-longueur au-delà de
 * laquelle on tient une extrémité.
 */
const END_ZONE = 0.55;
/** Écart des flèches de rotation au-delà du bout de l'allumette (px de scène). */
const ARROW_GAP = 6;
/** Compteur à côté de l'icône « allumette : » commune aux fonds Match (repéré à l'œil). */
const COUNTER = { x: 168, y: 420, size: 50 };
const CLICK_SLOP = 5;

interface Drag {
  match: number;
  mode: 'move' | 'rotate';
  dx: number;
  dy: number;
  /** Rotation : 1 si on tient le bout côté angle 0, -1 pour l'autre bout. */
  end: 1 | -1;
  moved: boolean;
}

/** Poignée affichée le temps de la prise (sprites « move », « rotate », « rotate2 »). */
interface Handle {
  match: number;
  mode: Drag['mode'];
}

function sprite(sheet: AssetRef | undefined, frame: Rect | undefined) {
  return sheet?.width && sheet.height && frame
    ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, frame)
    : {};
}

interface ViewProps {
  def: MatchDef;
  poses: Pose[];
  selected: number | null;
  handle: Handle | null;
  handles: { move: Rect | undefined; rotate: Rect | undefined; rotate2: Rect | undefined };
  match: Rect | undefined;
  sheet: AssetRef | undefined;
  digit: { sheet: AssetRef; frame: Rect } | null;
  onDown: (i: number, e: PointerEvent, svg: SVGSVGElement) => void;
  onMove: (e: PointerEvent, svg: SVGSVGElement) => void;
  onUp: () => void;
  onKey: (i: number, e: KeyboardEvent) => void;
  onWheel: (i: number, e: WheelEvent) => void;
}

function MatchView(props: ViewProps) {
  const { def, poses, selected, match, sheet, digit, handle, handles } = props;
  const held = handle ? poses[handle.match] : undefined;
  const handleBox = (f: Rect, x: number, y: number) => ({
    ...percentBox(x - f.width / 2, y - f.height / 2, f.width, f.height),
    ...sprite(sheet, f),
  });
  return (
    <>
      {digit && (
        <div
          class="match__counter"
          aria-hidden="true"
          style={{
            ...percentBox(COUNTER.x, COUNTER.y, COUNTER.size, COUNTER.size),
            ...sprite(digit.sheet, digit.frame),
          }}
        />
      )}
      {poses.map((p, i) => (
        <div
          key={i}
          class={`match__stick${selected === i ? ' match__stick--selected' : ''}`}
          style={{
            ...percentBox(p.x - FRAME / 2, p.y - FRAME / 2, FRAME, FRAME),
            ...sprite(sheet, match),
            transform: `rotate(${p.angle}deg)`,
          }}
        />
      ))}
      {handle && held && handle.mode === 'move' && handles.move && (
        <div
          class="match__handle"
          aria-hidden="true"
          style={handleBox(handles.move, held.x, held.y)}
        />
      )}
      {handle &&
        held &&
        handle.mode === 'rotate' &&
        ([1, -1] as const).map((side) => {
          const f = side === 1 ? handles.rotate : handles.rotate2;
          if (!f) return null;
          const a = (held.angle * Math.PI) / 180;
          const r = HIT.length / 2 + ARROW_GAP;
          return (
            <div
              key={side}
              class="match__handle"
              aria-hidden="true"
              style={handleBox(f, held.x + Math.cos(a) * r * side, held.y + Math.sin(a) * r * side)}
            />
          );
        })}
      <svg
        class="match"
        viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
        role="group"
        aria-label="Allumettes"
      >
        {poses.map((p, i) => {
          const moved = def.start[i] ? !samePose(p, def.start[i]) : true;
          return (
            <rect
              key={i}
              class="match__hit"
              role="button"
              tabindex={0}
              aria-label={`Allumette ${i + 1}${moved ? ', déplacée' : ''}, ${p.angle}°`}
              aria-pressed={selected === i}
              x={-HIT.length / 2}
              y={-HIT.width / 2}
              width={HIT.length}
              height={HIT.width}
              transform={`translate(${p.x} ${p.y}) rotate(${p.angle})`}
              onPointerDown={(e) => {
                const svg = e.currentTarget.ownerSVGElement;
                if (!svg) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                props.onDown(i, e, svg);
              }}
              onPointerMove={(e) => {
                const svg = e.currentTarget.ownerSVGElement;
                if (svg && e.currentTarget.hasPointerCapture(e.pointerId)) props.onMove(e, svg);
              }}
              onPointerUp={props.onUp}
              onPointerCancel={props.onUp}
              onKeyDown={(e) => props.onKey(i, e)}
              onWheel={(e) => props.onWheel(i, e)}
            />
          );
        })}
      </svg>
    </>
  );
}

interface PanelProps {
  def: MatchDef;
  moved: number;
  message: string;
}

/**
 * Compteur et messages. Pas de boutons « Tourner » : les poignées du plateau, la molette
 * et la touche R font tourner l'allumette (les boutons faisaient doublon).
 */
function Panel({ def, moved, message }: PanelProps) {
  return (
    <div class="mechanic-status">
      <span>
        Allumettes déplacées : {moved} / {def.moves}
      </span>
      <span role="status">{message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseMatch(ctx.puzzle);
    const sheet = ctx.asset(SHEET);
    const sheetData = ctx.sprite(SHEET);
    const frameOf = (name: string) => sheetData?.frames[sheetData.animations[name]?.[0] ?? -1];
    const match = frameOf('match');
    const handles = {
      move: frameOf('move'),
      rotate: frameOf('rotate'),
      rotate2: frameOf('rotate2'),
    };
    const digits = ctx.sprite(DIGITS);
    const digitSheet = ctx.asset(DIGITS);

    let poses: Pose[] = def.start.map((p) => ({ ...p }));
    let selected: number | null = null;
    let drag: Drag | null = null;
    let handle: Handle | null = null;
    let message = '';
    const past = history<Pose[]>();
    /** Allumettes avant le glisser en cours : un glisser est un seul coup. */
    let beforeDrag: Pose[] | null = null;

    const toStage = (e: PointerEvent, svg: SVGSVGElement) => {
      const rect = svg.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    /** Une allumette pas encore déplacée ne peut bouger que s'il reste des coups. */
    const mayTouch = (i: number) => {
      const start = def.start[i];
      const pose = poses[i];
      if (!start || !pose || !samePose(pose, start)) return true;
      if (movedCount(def, poses) < def.moves) return true;
      message = `Vous ne pouvez déplacer que ${def.moves} allumette${def.moves > 1 ? 's' : ''}.`;
      ctx.refuse();
      return false;
    };

    const setPose = (i: number, p: Pose) => {
      poses = poses.map((q, j) => (j === i ? p : q));
    };

    const rotate = (i: number, step: number) => {
      const p = poses[i];
      if (!p || !mayTouch(i)) return draw();
      past.push(poses, `rot${i}`);
      setPose(i, snap(def, poses, i, { ...p, angle: (((p.angle + step) % 360) + 360) % 360 }));
      message = '';
      draw();
    };

    const draw = () => {
      ctx.setRetryEnabled(past.size > 0);
      const remaining = Math.max(0, def.moves - movedCount(def, poses));
      const digitFrame = digits?.frames[digits.animations[String(remaining)]?.[0] ?? -1];
      render(
        <MatchView
          def={def}
          poses={poses}
          selected={selected}
          handle={handle}
          handles={handles}
          match={match}
          sheet={sheet}
          digit={digitSheet && digitFrame ? { sheet: digitSheet, frame: digitFrame } : null}
          onDown={(i, e, svg) => {
            selected = i;
            if (!mayTouch(i)) {
              drag = null;
              return draw();
            }
            message = '';
            beforeDrag = poses;
            const p = toStage(e, svg);
            const pose = poses[i];
            if (pose) {
              // Position le long de l'allumette : au centre on déplace, au bout on tourne.
              const a = (pose.angle * Math.PI) / 180;
              const along = (p.x - pose.x) * Math.cos(a) + (p.y - pose.y) * Math.sin(a);
              const mode = Math.abs(along) > (HIT.length / 2) * END_ZONE ? 'rotate' : 'move';
              drag = {
                match: i,
                mode,
                dx: p.x - pose.x,
                dy: p.y - pose.y,
                end: along >= 0 ? 1 : -1,
                moved: false,
              };
              handle = { match: i, mode };
            }
            draw();
          }}
          onMove={(e, svg) => {
            if (!drag) return;
            const p = toStage(e, svg);
            const pose = poses[drag.match];
            if (!pose) return;
            if (drag.mode === 'rotate') {
              // L'allumette pivote sur son centre et suit le pointeur, par pas de 15°.
              const deg = (Math.atan2(p.y - pose.y, p.x - pose.x) * 180) / Math.PI;
              const raw = drag.end === 1 ? deg : deg + 180;
              const angle = (((Math.round(raw / ROTATE_STEP) * ROTATE_STEP) % 360) + 360) % 360;
              if (angle === pose.angle) return;
              drag.moved = true;
              setPose(drag.match, { ...pose, angle });
              draw();
              return;
            }
            const x = p.x - drag.dx;
            const y = p.y - drag.dy;
            if (!drag.moved && Math.hypot(x - pose.x, y - pose.y) < CLICK_SLOP) return;
            drag.moved = true;
            setPose(drag.match, { ...pose, x, y });
            draw();
          }}
          onUp={() => {
            handle = null;
            if (!drag) return draw();
            const { match: i, moved } = drag;
            drag = null;
            const pose = poses[i];
            if (moved && pose) {
              setPose(i, snap(def, poses, i, pose));
              if (beforeDrag) past.push(beforeDrag);
            }
            beforeDrag = null;
            draw();
          }}
          onKey={(i, e) => {
            if (e.key === 'r' || e.key === 'R') {
              e.preventDefault();
              selected = i;
              rotate(i, e.shiftKey ? -ROTATE_STEP : ROTATE_STEP);
            }
          }}
          onWheel={(i, e) => {
            e.preventDefault();
            selected = i;
            rotate(i, e.deltaY > 0 ? ROTATE_STEP : -ROTATE_STEP);
          }}
        />,
        stage,
      );
      render(<Panel def={def} moved={movedCount(def, poses)} message={message} />, panel);
    };
    draw();

    return {
      reset() {
        past.clear();
        poses = def.start.map((p) => ({ ...p }));
        selected = null;
        drag = null;
        handle = null;
        message = '';
        draw();
      },
      undo() {
        const before = past.pop();
        if (!before) return;
        poses = before;
        selected = null;
        drag = null;
        handle = null;
        message = '';
        draw();
      },
      getState: () => poses,
      validate: () => checkMatch(def, poses),
      solve() {
        past.clear();
        poses = solveMatch(def);
        selected = null;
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
