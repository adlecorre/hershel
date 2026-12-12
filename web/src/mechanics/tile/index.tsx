import { render } from 'preact';
import type { AssetRef } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_HEIGHT, STAGE_WIDTH, percentBox } from '../stage.ts';
import { history } from '../history.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  checkTile,
  parseTile,
  place,
  rotateSlot,
  solveTile,
  startPlacement,
  type Placement,
  type TileDef,
} from './model.ts';

/** En deçà (px de scène), un appui est un clic, pas un glisser. */
const CLICK_SLOP = 6;

interface Drag {
  tile: number;
  /** Décalage entre le pointeur et le coin de la tuile. */
  dx: number;
  dy: number;
  x: number;
  y: number;
  moved: boolean;
}

interface ViewProps {
  def: TileDef;
  sheet: AssetRef | undefined;
  placement: Placement;
  selected: number | null;
  drag: Drag | null;
  onTileDown: (tile: number, e: PointerEvent) => void;
  onTileMove: (e: PointerEvent) => void;
  onTileUp: () => void;
  onTileKey: (tile: number, key: string) => void;
  onSlot: (slot: number) => void;
  onRotate: (slot: number) => void;
}

/** Taille d'un emplacement : celle de la tuile qui y va dans la première solution. */
function slotSize(def: TileDef, slot: number) {
  const tile = def.solutions[0]?.slot.indexOf(slot) ?? -1;
  const t = def.tiles[tile >= 0 ? tile : 0];
  return { w: t?.w ?? 60, h: t?.h ?? 60 };
}

function TileView(props: ViewProps) {
  const { def, sheet, placement, selected, drag } = props;
  return (
    <div class="tile" role="group" aria-label="Tuiles à placer">
      {!def.inPlace &&
        def.slots.map((s, i) => {
          const { w, h } = slotSize(def, i);
          return (
            <button
              key={`slot-${i}`}
              type="button"
              class={`tile__slot${selected !== null ? ' tile__slot--target' : ''}`}
              aria-label={`Emplacement ${i + 1}`}
              style={percentBox(s.x, s.y, w, h)}
              onClick={() => props.onSlot(i)}
            />
          );
        })}
      {def.rotateZones.map((z, i) => (
        <button
          key={`rot-${i}`}
          type="button"
          class="tile__rotate"
          aria-label={`Tourner la pièce ${i + 1}`}
          style={percentBox(z.x, z.y, z.w, z.h)}
          onClick={() => props.onRotate(i)}
        />
      ))}
      {def.tiles.map((t) => {
        const slot = placement.slot[t.index] ?? null;
        const isDrag = drag?.tile === t.index && drag.moved;
        const at = isDrag
          ? { x: drag.x, y: drag.y }
          : slot !== null
            ? (def.slots[slot] ?? t.home)
            : t.home;
        const angle = placement.angle[t.index] ?? 0;
        const classes = [
          'tile__piece',
          selected === t.index ? 'tile__piece--selected' : '',
          isDrag ? 'tile__piece--drag' : '',
        ].join(' ');
        return (
          <button
            key={`tile-${t.index}`}
            type="button"
            class={classes}
            aria-pressed={selected === t.index}
            aria-label={`Tuile ${t.index + 1}${slot === null ? '' : `, emplacement ${slot + 1}`}${angle ? `, tournée de ${angle}°` : ''}`}
            style={{
              ...percentBox(at.x, at.y, t.w, t.h),
              ...(sheet?.width && sheet.height && t.frame
                ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, t.frame)
                : {}),
              transform: angle ? `rotate(${angle}deg)` : undefined,
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              props.onTileDown(t.index, e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) props.onTileMove(e);
            }}
            onPointerUp={props.onTileUp}
            onPointerCancel={props.onTileUp}
            onKeyDown={(e) => props.onTileKey(t.index, e.key)}
          />
        );
      })}
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage }, ctx): MechanicInstance {
    const def = parseTile(ctx.puzzle, ctx.sprite);
    const sheet = def.sheet ? ctx.asset(def.sheet) : undefined;
    let placement = startPlacement(def);
    let selected: number | null = null;
    let drag: Drag | null = null;
    const past = history<Placement>();
    /** Joue un coup : l'état d'avant est gardé pour « Annuler le dernier coup ». */
    const commit = (next: Placement) => {
      if (next === placement) return;
      past.push(placement);
      placement = next;
      ctx.play('tile.drop');
    };

    const toStage = (e: PointerEvent) => {
      const rect = stage.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
      };
    };

    const cornerOf = (tile: number) => {
      const t = def.tiles[tile];
      const slot = placement.slot[tile] ?? null;
      return slot !== null ? (def.slots[slot] ?? t?.home) : t?.home;
    };

    /** Emplacement le plus proche d'un coin de tuile, s'il est assez près. */
    const nearestSlot = (tile: number, x: number, y: number): number | null => {
      const t = def.tiles[tile];
      const reach = Math.max(24, Math.min(t?.w ?? 60, t?.h ?? 60) * 0.6);
      let best: number | null = null;
      let bestDist = reach;
      def.slots.forEach((s, i) => {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d <= bestDist) {
          best = i;
          bestDist = d;
        }
      });
      return best;
    };

    /** Clic sur une tuile : sélection, ou échange si on joue sur place. */
    const clickTile = (tile: number) => {
      if (selected === null || selected === tile) {
        selected = selected === tile ? null : tile;
        return;
      }
      const target = placement.slot[tile] ?? null;
      if (target !== null) commit(place(placement, selected, target));
      selected = def.inPlace || target !== null ? null : tile;
    };

    const draw = () => {
      ctx.setRetryEnabled(past.size > 0);
      render(
        <TileView
          def={def}
          sheet={sheet}
          placement={placement}
          selected={selected}
          drag={drag}
          onTileDown={(tile, e) => {
            const p = toStage(e);
            const corner = cornerOf(tile) ?? { x: 0, y: 0 };
            drag = { tile, dx: p.x - corner.x, dy: p.y - corner.y, ...corner, moved: false };
            ctx.play('tile.pick');
          }}
          onTileMove={(e) => {
            if (!drag) return;
            const p = toStage(e);
            const x = p.x - drag.dx;
            const y = p.y - drag.dy;
            const corner = cornerOf(drag.tile) ?? { x, y };
            if (!drag.moved && Math.hypot(x - corner.x, y - corner.y) < CLICK_SLOP) return;
            drag = { ...drag, x, y, moved: true };
            draw();
          }}
          onTileUp={() => {
            if (!drag) return;
            const d = drag;
            drag = null;
            if (!d.moved) {
              clickTile(d.tile);
            } else {
              const slot = nearestSlot(d.tile, d.x, d.y);
              // Lâchée loin de tout emplacement : retour au plateau (ou à sa place).
              if (slot !== null) commit(place(placement, d.tile, slot));
              else if (!def.inPlace) commit(place(placement, d.tile, null));
              selected = null;
            }
            draw();
          }}
          onTileKey={(tile, key) => {
            if ((key === 'Delete' || key === 'Backspace') && !def.inPlace) {
              commit(place(placement, tile, null));
              draw();
            }
          }}
          onSlot={(slot) => {
            if (selected === null) return;
            commit(place(placement, selected, slot));
            selected = null;
            draw();
          }}
          onRotate={(slot) => {
            commit(rotateSlot(placement, slot));
            draw();
          }}
        />,
        stage,
      );
    };
    draw();

    return {
      reset() {
        past.clear();
        placement = startPlacement(def);
        selected = null;
        drag = null;
        draw();
      },
      undo() {
        const before = past.pop();
        if (!before) return;
        placement = before;
        selected = null;
        drag = null;
        draw();
      },
      getState: () => placement,
      validate: () => checkTile(def, placement),
      solve() {
        past.clear();
        placement = solveTile(def);
        selected = null;
        draw();
      },
      destroy() {
        render(null, stage);
      },
    };
  },
};
