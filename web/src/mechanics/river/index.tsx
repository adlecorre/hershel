import { render } from 'preact';
import type { AssetRef, Rect, SpriteSheet } from '../../core/data.ts';
import { frameStyle } from '../../core/sprite.ts';
import { STAGE_WIDTH, percentBox } from '../stage.ts';
import type { Mechanic, MechanicInstance } from '../types.ts';
import {
  canCross,
  checkRiver,
  cross,
  isSolved,
  parseRiver,
  play,
  solveRiver,
  startState,
  toggle,
  unload,
  victims,
  type Bank,
  type Kind,
  type RiverDef,
  type RiverState,
} from './model.ts';

/** Repères choisis sur le fond q12_bg (voir docs/mechanics/river.md). */
const RAFT = { w: 160, h: 80, y: 300, x: [212, 396] as const };
/** Pied des passagers et centre des deux places, relatifs au radeau. */
const SEAT = { foot: 44, cx: [46, 114] as const };
/** Trait du compteur de traversées (x 69 à 180, y 151) et taille d'un chiffre. */
const COUNTER = { cx: 124.5, y: 110, w: 20, h: 40 };
const BANNER = { w: 130, h: 30, y: 190 };
const CROSS_MS = 900;
const EATEN_MS = 2200;
const AUTO_SUBMIT_MS = 700;

const SHEET: Record<Kind, string> = {
  wolf: 'ani/river_wolf.png',
  chicken: 'ani/river_chicken.png',
  man: 'ani/river_man.png',
  sheep: 'ani/river_sheep.png',
  cabbage: 'ani/river_cabbage.png',
};
/** Animation par rive (gauche, droite) : le suffixe r du jeu est lu comme la rive droite. */
const POSE: Record<Kind, readonly [string, string]> = {
  wolf: ['wolf', 'wolfr'],
  chicken: ['bird', 'birdr'],
  man: ['right', 'left'],
  sheep: ['right', 'left'],
  cabbage: ['right', 'left'],
};
const DEAD: Partial<Record<Kind, readonly [string, string]>> = {
  chicken: ['dead', 'deadr'],
  sheep: ['deadl', 'deadr'],
  cabbage: ['deadl', 'deadr'],
};
const NAME: Record<Kind, string> = {
  wolf: 'Loup',
  chicken: 'Poussin',
  man: 'Passeur',
  sheep: 'Mouton',
  cabbage: 'Chou',
};

type Phase = 'play' | 'crossing' | 'eaten' | 'done';

interface Art {
  asset: (logical: string) => AssetRef | undefined;
  sprite: (logical: string) => SpriteSheet | undefined;
}

function frameOf(art: Art, logical: string, anim: string, tick = 0) {
  const sheet = art.asset(logical);
  const sprites = art.sprite(logical);
  const seq = sprites?.animations[anim] ?? [];
  const frame: Rect | undefined = sprites?.frames[seq[tick % Math.max(seq.length, 1)] ?? -1];
  const style =
    sheet?.width && sheet.height && frame
      ? frameStyle(sheet.src, { width: sheet.width, height: sheet.height }, frame)
      : {};
  return { frame, style };
}

interface ViewProps {
  def: RiverDef;
  art: Art;
  state: RiverState;
  seats: ReadonlyMap<number, number>;
  phase: Phase;
  eaten: readonly number[];
  tick: number;
  onItem: (i: number) => void;
  onRaft: () => void;
}

function RiverView({ def, art, state, seats, phase, eaten, tick, onItem, onRaft }: ViewProps) {
  const raftX = RAFT.x[state.raft];
  const raft = frameOf(art, 'ani/river_raft.png', 'raft');
  const counter = String(Math.min(state.crossings, 99));
  const banner = frameOf(art, 'ani/river_fail.png', 'fail');
  const labels = new Map<Kind, number>();

  return (
    <div class={`river river--${phase}`}>
      {[...counter].map((d, k) => {
        const digit = frameOf(art, 'ani/river_count.png', d);
        const x = COUNTER.cx - (counter.length * COUNTER.w) / 2 + k * COUNTER.w;
        return (
          <span
            key={`d${k}`}
            class="river__digit"
            aria-hidden="true"
            style={{ ...percentBox(x, COUNTER.y, COUNTER.w, COUNTER.h), ...digit.style }}
          />
        );
      })}
      <button
        type="button"
        class="river__raft"
        aria-label="Traverser"
        disabled={phase !== 'play'}
        style={{ ...percentBox(raftX, RAFT.y, RAFT.w, RAFT.h), ...raft.style }}
        onClick={onRaft}
      />
      {def.items.map((it, i) => {
        const n = (labels.get(it.kind) ?? 0) + 1;
        labels.set(it.kind, n);
        const w = state.where[i];
        const bank: Bank = w === 'raft' || w === undefined ? state.raft : w;
        const dead = eaten.includes(i) ? DEAD[it.kind]?.[bank] : undefined;
        const art1 = frameOf(art, SHEET[it.kind], dead ?? POSE[it.kind][bank], tick);
        const fw = art1.frame?.width ?? 40;
        const fh = art1.frame?.height ?? 40;
        let x: number;
        let y: number;
        if (w === 'raft') {
          const seat = seats.get(i) ?? 0;
          x = raftX + (SEAT.cx[seat] ?? 80) - fw / 2;
          y = RAFT.y + SEAT.foot - fh;
        } else {
          x = bank === 0 ? it.x : STAGE_WIDTH - it.x - fw;
          y = it.y;
        }
        const many = def.items.filter((o) => o.kind === it.kind).length > 1;
        const where =
          w === 'raft' ? 'sur le radeau' : bank === 0 ? 'rive de départ' : 'rive d’arrivée';
        return (
          <button
            key={i}
            type="button"
            class="river__item"
            aria-label={`${NAME[it.kind]}${many ? ` ${n}` : ''}, ${where}`}
            disabled={phase !== 'play'}
            style={{ ...percentBox(x, y, fw, fh), ...art1.style, zIndex: Math.round(y + fh) }}
            onClick={() => onItem(i)}
          />
        );
      })}
      {phase === 'eaten' && (
        <span
          class="river__banner"
          role="img"
          aria-label="Oh, non…"
          style={{
            ...percentBox((STAGE_WIDTH - BANNER.w) / 2, BANNER.y, BANNER.w, BANNER.h),
            ...banner.style,
          }}
        />
      )}
    </div>
  );
}

/** Compteur et messages pour les lecteurs d'écran : le plateau montre déjà le compteur du jeu. */
function Status(props: { crossings: number; message: string }) {
  return (
    <div class="mechanic-status">
      <span>Traversées : {props.crossings}</span>
      <span role="status">{props.message}</span>
    </div>
  );
}

export const mechanic: Mechanic = {
  mount({ stage, panel }, ctx): MechanicInstance {
    const def = parseRiver(ctx.puzzle);
    const art: Art = { asset: ctx.asset, sprite: ctx.sprite };
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let state = startState(def);
    /** État de départ, pour griser Annuler tant que rien n'a bougé. */
    const START = JSON.stringify(state);
    let seats = new Map<number, number>();
    let phase: Phase = 'play';
    let eaten: number[] = [];
    let tick = 0;
    let message = 'Touchez un animal pour le faire monter sur le radeau.';
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let ticker: ReturnType<typeof setInterval> | undefined;

    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const stopAll = () => {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      clearInterval(ticker);
      ticker = undefined;
    };
    const restart = () => {
      stopAll();
      state = startState(def);
      seats = new Map();
      phase = 'play';
      eaten = [];
      tick = 0;
    };

    const onItem = (i: number) => {
      if (phase !== 'play') return;
      const next = toggle(def, state, i);
      if (next === state) {
        message = 'Le radeau n’est pas de ce côté, ou il est plein.';
        ctx.refuse();
      } else {
        if (next.where[i] === 'raft') {
          const taken = new Set(seats.values());
          seats = new Map(seats).set(i, taken.has(0) ? 1 : 0);
          ctx.play('river.board');
        } else {
          seats = new Map(seats);
          seats.delete(i);
          ctx.play('river.unboard');
        }
        state = next;
        message = '';
      }
      draw();
    };

    const onCross = () => {
      if (phase !== 'play') return;
      if (!canCross(def, state)) {
        message =
          def.driver === 'man'
            ? 'Seul le passeur peut mener le radeau.'
            : 'Le radeau ne part pas à vide.';
        ctx.refuse();
        draw();
        return;
      }
      state = cross(def, state);
      phase = 'crossing';
      message = '';
      ctx.play('river.sail');
      draw();
      later(arrive, reduced ? 0 : CROSS_MS);
    };

    const arrive = () => {
      eaten = victims(def, state);
      if (eaten.length > 0) {
        phase = 'eaten';
        message = 'Oh, non… Il faut recommencer depuis le début.';
        ctx.play('river.fail');
        ticker = setInterval(() => {
          tick += 1;
          draw();
        }, 300);
        later(() => {
          restart();
          message = 'Recommencez depuis le début.';
          draw();
        }, EATEN_MS);
      } else if (isSolved(def, state)) {
        // Arrivés : les derniers passagers descendent, le radeau reste vide (l'écran de
        // fin montre ce plateau figé).
        state = unload(state);
        seats = new Map();
        phase = 'done';
        message = 'Tout le monde a traversé !';
        later(ctx.submit, AUTO_SUBMIT_MS);
      } else {
        phase = 'play';
      }
      draw();
    };

    const draw = () => {
      ctx.setRetryEnabled(JSON.stringify(state) !== START);
      render(
        <RiverView
          def={def}
          art={art}
          state={state}
          seats={seats}
          phase={phase}
          eaten={eaten}
          tick={tick}
          onItem={onItem}
          onRaft={onCross}
        />,
        stage,
      );
      render(<Status crossings={state.crossings} message={message} />, panel);
    };
    draw();

    return {
      reset() {
        restart();
        message = '';
        draw();
      },
      getState: () => state,
      validate: () => checkRiver(def, state),
      solve() {
        restart();
        const trips = solveRiver(def) ?? [];
        state = play(def, trips);
        phase = 'done';
        message = '';
        draw();
      },
      destroy() {
        stopAll();
        render(null, stage);
        render(null, panel);
      },
    };
  },
  autoSubmit: true,
};
