import { useEffect, useRef } from 'preact/hooks';

/**
 * Rideaux et lambrequin en pixel art, animés dans un canvas.
 *
 * L'image est calculée en basse résolution (1 pixel pour ~4 pixels d'écran), puis agrandie
 * sans lissage. Chaque pixel de tissu reçoit une teinte d'une petite palette, choisie par
 * l'éclairage des plis et un tramage ordonné (matrice de Bayer) : le rendu « pixel art »
 * vient de là.
 *
 * Trois couches, du fond vers l'avant : un second rideau droit dans l'ombre ; les rideaux
 * de devant, noués par une embrasse dorée (silhouette en sablier, plis qui se resserrent
 * au nœud et s'ouvrent en éventail dessous) ; un lambrequin de deux rangées de festons
 * en U, frangés d'or, avec une rosette à chaque attache. Fermés, les rideaux se dénouent
 * et tombent droit. Le bas flotte, et un souffle lent module le tout.
 *
 * Coût : 15 images/s au repos (le rythme du pixel art animé), 60 pendant l'ouverture ou la
 * fermeture ; arrêt quand l'onglet est caché ; image fixe si l'utilisateur réduit les
 * animations.
 */

// 9 teintes rapprochées : le tramage passe d'une teinte à sa voisine sans faire de bruit.
const VELVET = [
  0x2e040c, 0x420712, 0x570a18, 0x6e0f20, 0x861528, 0x9e1c31, 0xb6263b, 0xcc3848, 0xdf5562,
];
const GOLD = [0x6e4512, 0xb07a24, 0xe3b04b, 0xf7dc8a];
const OUTLINE = 0x22040a;
const IDLE_FPS = 15;
const MOVE_MS = 650;

/** Matrice de Bayer 4×4, ramenée entre -0,5 et 0,5. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);
/** Force du tramage (1 = un cran de palette) : discret, pour un tissu plus doux. */
const DITHER = 0.7;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Couleur 0xRRGGBB -> pixel RGBA opaque (ordre des octets de l'ImageData, petit-boutiste). */
const rgba = (c: number) => (0xff << 24) | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
const VELVET_PX = VELVET.map(rgba);
const GOLD_PX = GOLD.map(rgba);
const OUTLINE_PX = rgba(OUTLINE);
const SHADOW_PX = (0x70 << 24) | 0x000000;

function pick(palette: number[], light: number, x: number, y: number): number {
  const d = (BAYER[(y & 3) * 4 + (x & 3)] ?? 0) * DITHER;
  const i = clamp(Math.round(light * (palette.length - 1) + d), 0, palette.length - 1);
  return palette[i] ?? 0;
}

interface Layout {
  px: number;
  w: number;
  h: number;
  /** Emprise d'un rideau ouvert (bas évasé), hauteur du lambrequin (pixels du canvas). */
  open: number;
  valance: number;
  /** Hauteur de l'embrasse qui retient le rideau ouvert. */
  tie: number;
  /**
   * Hauteur de référence des détails (ondulations, gland, pincement) : la hauteur, plafonnée
   * à 1,4 fois la largeur. Sur un téléphone en portrait, les détails gardent ainsi les
   * proportions d'un écran large au lieu de s'étirer sur toute la hauteur.
   */
  ref: number;
}

export function layoutFor(width: number, height: number): Layout {
  // Même grain que la toile de fond (1 pixel pour 3), pour que le décor forme un tout.
  const px = Math.max(2, Math.round(width / 455));
  const w = Math.ceil(width / px);
  const h = Math.ceil(height / px);
  // Mêmes bornes que --curtain-w et --valance-h (styles/theatre.css).
  const open = clamp(width * 0.085, 26, 140) / px;
  const valance = clamp(Math.min(height * 0.12, width * 0.18), 40, 120) / px;
  return { px, w, h, open, valance, tie: h * 0.6, ref: Math.min(h, w * 1.4) };
}

/**
 * Largeur d'un rideau à la hauteur y. Ouvert, il est noué par l'embrasse : large en
 * haut, pincé au nœud, évasé vers le bas (silhouette en sablier). Fermé, il tombe droit.
 */
export function drapeWidth(L: Layout, y: number, openness: number): number {
  const closed = L.w / 2 + 2;
  const top = L.valance * 0.4;
  const waist = L.open * 0.42;
  let open: number;
  if (y < L.tie) {
    const s = clamp((y - top) / (L.tie - top), 0, 1);
    open = waist + (L.open * 1.5 - waist) * (1 - s) ** 1.5;
  } else {
    const s = clamp((y - L.tie) / (L.h - L.tie), 0, 1);
    open = waist + (L.open * 1.2 - waist) * (1 - (1 - s) ** 2);
  }
  return closed + (open - closed) * openness;
}

/**
 * Dessine une image. `openness` : 0 fermé, 1 ouvert (noué) ; `away` : 0 en place, 1 retiré
 * (rideaux sortis par les côtés, lambrequin remonté).
 */
export function draw(buf: Uint32Array, L: Layout, t: number, openness: number, away = 0) {
  const { w, h, tie, ref } = L;
  buf.fill(0);
  if (away >= 1) return;
  // Décalages du retrait : les rideaux sortent par les côtés, le lambrequin remonte.
  const sx = Math.round(away * (L.open * 1.6 + 8));
  const sy = Math.round(away * (L.valance * 1.1 + 8));
  const col = (side: 0 | 1, i: number) => (side === 0 ? i - sx : w - 1 - i + sx);
  const inside = (x: number) => x >= 0 && x < w;
  const gust = 0.65 + 0.35 * Math.sin(t * 0.23) * Math.sin(t * 0.071 + 1);
  const top = Math.floor(L.valance * 0.4);
  // Nombre de plis d'un rideau : peu et larges une fois noué, plus nombreux déplié. Noué,
  // un pli fait au moins ~14 pixels de canvas : un rideau étroit (téléphone) en a moins,
  // plutôt que des plis si fins qu'ils deviennent des rayures.
  const tiedFolds = clamp((L.open * 1.5) / 14, 2.5, 4);
  const folds = tiedFolds + (9 - tiedFolds) * (1 - openness);
  // L'embrasse ne se noue qu'une fois le rideau presque ouvert.
  const tied = clamp((openness - 0.88) / 0.12, 0, 1);

  // 1. Fond : second rideau, droit et dans l'ombre, visible sous la taille du rideau noué.
  const back = L.open * 0.75 * openness;
  for (let y = top; y < h; y++) {
    for (const side of [0, 1] as const) {
      for (let i = 0; i < back; i++) {
        const fold = 0.5 + 0.5 * Math.cos((2 * Math.PI * i) / 11 + side);
        const x = col(side, i);
        if (!inside(x)) continue;
        buf[y * w + x] = pick(VELVET_PX, 0.02 + 0.24 * fold * (1 - 0.3 * (y / h)), x, y);
      }
    }
  }

  // 2. Rideaux de devant : les plis suivent la silhouette (coordonnée relative u),
  // ils se resserrent au nœud et s'ouvrent en éventail dessous.
  for (let y = top; y < h; y++) {
    const v = y / h;
    // Coordonnée des ondulations : en hauteurs de référence, pour ne pas étirer les vagues.
    const vr = y / ref;
    const below = clamp((y - tie) / (h - tie), 0, 1);
    // Le bas flotte ; noué, seul ce qui pend sous l'embrasse bouge vraiment.
    const free = openness * (0.15 + below) + (1 - openness) * v ** 1.4;
    // Pincement : ombre autour du nœud.
    const pinch = 1 - 0.4 * tied * Math.exp(-(((y - tie) / (ref * 0.05)) ** 2));
    const under = 1 - 0.4 * Math.max(0, 1 - (y - L.valance) / (ref * 0.12));
    const shade = pinch * under * (1 - 0.25 * v * v);
    for (const side of [0, 1] as const) {
      const ph = side * 2.1;
      const wave =
        gust *
        (0.6 + 3 * free) *
        (Math.sin(2 * Math.PI * (t * 0.31 + vr * 1.25) + ph) +
          0.45 * Math.sin(2 * Math.PI * (t * 0.17 - vr * 2.6) + ph * 1.7));
      const width = drapeWidth(L, y, openness) + wave;
      const edge = Math.round(width);
      const sway = free * 0.25 * Math.sin(2 * Math.PI * (t * 0.27 + vr * 1.1) + ph);
      for (let i = 0; i < edge && i < w; i++) {
        const u = i / width;
        const fold = 0.5 + 0.5 * Math.cos(2 * Math.PI * (u * folds + sway));
        // Arêtes plus franches que les creux : le velours accroche la lumière.
        const light = (0.08 + 0.85 * fold ** 1.4) * shade;
        const rim = 1 - 0.3 * clamp(1 - (edge - i) / 3, 0, 1);
        const x = col(side, i);
        if (!inside(x)) continue;
        let c: number;
        if (i === edge - 1) c = OUTLINE_PX;
        else if (i === edge - 2) c = pick(GOLD_PX, 0.5 + 0.4 * fold, x, y);
        else c = pick(VELVET_PX, light * rim + 0.06, x, y);
        buf[y * w + x] = c;
      }
      for (let k = 0; k < 2; k++) {
        const i = edge + k;
        if (i >= w / 2) break;
        const x = col(side, i);
        if (inside(x) && buf[y * w + x] === 0) buf[y * w + x] = SHADOW_PX;
      }
    }
  }

  // 3. Embrasses : cordon doré torsadé autour de la taille, gland qui pend. Le cordon
  // pèse : accroché haut contre le mur, il descend vers le bord du rideau en se creusant au
  // milieu, et le gland pend à son point le plus bas.
  if (tied > 0) {
    const tassel = Math.max(9, Math.round(ref * 0.075));
    const sag = Math.max(3, Math.round(ref * 0.03));
    for (const side of [0, 1] as const) {
      const span = Math.round(drapeWidth(L, tie, openness));
      const sway = Math.round(0.8 * Math.sin(t * 1.3 + side));
      const drop = (i: number) => {
        const u = clamp(i / Math.max(1, span), 0, 1);
        return Math.round(sag * (0.55 * u + 0.45 * Math.sin(Math.PI * u)));
      };
      for (let i = 0; i <= span + 1 && i < w; i++) {
        const x = col(side, i);
        if (!inside(x)) continue;
        const base = Math.round(tie) + drop(i);
        for (let dy = -3; dy <= 1; dy++) {
          const y = base + dy;
          if (y < 0 || y >= h) continue;
          const twist = ((i + dy * 2 + 8) % 4) / 3;
          buf[y * w + x] =
            dy === -3 || dy === 1 ? OUTLINE_PX : pick(GOLD_PX, 0.35 + 0.6 * twist * tied, x, y);
        }
      }
      const knot = Math.round(tie) + drop(span);
      for (let k = 0; k < tassel; k++) {
        const y = knot + 2 + k;
        // Gland : nœud rond puis franges qui s'élargissent.
        const half = k < 3 ? 1 + (k === 1 ? 1 : 0) : Math.min(4, 1 + Math.floor((k - 3) / 2));
        for (let d = -half - 1; d <= half + 1; d++) {
          const i = span + d + (k > 2 ? sway : 0);
          if (i < 0 || i >= w / 2 || y >= h) continue;
          const x = col(side, i);
          if (!inside(x)) continue;
          const edgePx = Math.abs(d) === half + 1;
          buf[y * w + x] = edgePx
            ? OUTLINE_PX
            : pick(GOLD_PX, k < 3 ? 0.95 - 0.2 * k : 0.3 + 0.55 * ((d + 8) & 1), x, y);
        }
      }
    }
  }

  // 4. Lambrequin : deux rangées de festons en U qui se chevauchent ; les plis suivent
  // la courbe, le tissu est froncé (sombre) aux attaches. Frange et rosettes dorées.
  const V = L.valance;
  const S = w / Math.max(2, Math.round(w / 220));
  const rows = [
    { offset: S / 2, junction: 0.45 * V, dip: 0.55 * V, dark: 0.6, front: false },
    { offset: 0, junction: 0.28 * V, dip: 0.7 * V, dark: 1, front: true },
  ];
  for (const row of rows) {
    for (let x = 0; x < w; x++) {
      const p = (x - row.offset) / S;
      const s = p - Math.floor(p);
      const arc = Math.sin(Math.PI * s);
      const full = row.junction + row.dip * arc + 0.5 * Math.sin(2 * Math.PI * (t * 0.4 + x / 90));
      const bottom = full - sy;
      const gather = 0.4 + 0.6 * arc ** 0.6;
      for (let y = 0; y < bottom && y < h; y++) {
        const vv = (y + sy) / full;
        const band = 0.5 + 0.5 * Math.cos(2 * Math.PI * (vv * 2.6 - 0.1));
        let c: number;
        if (y >= bottom - 1) c = OUTLINE_PX;
        else if (row.front && y >= bottom - 3) c = pick(GOLD_PX, 0.45 + 0.45 * band, x, y);
        else
          c = pick(
            VELVET_PX,
            (0.1 + 0.8 * band ** 1.3) * gather * row.dark * (0.6 + 0.4 * vv) + 0.05,
            x,
            y,
          );
        buf[y * w + x] = c;
      }
      const end = Math.ceil(bottom);
      if (row.front) {
        // Frange : un fil doré sur deux, ombre portée dessous.
        for (let y = Math.max(0, end); y < end + 3 && y < h; y++) {
          buf[y * w + x] = (x & 1) === 0 ? pick(GOLD_PX, 0.75 - 0.2 * (y - end), x, y) : SHADOW_PX;
        }
        for (let y = Math.max(0, end + 3); y < end + 5 && y < h; y++) {
          if (buf[y * w + x] === 0) buf[y * w + x] = SHADOW_PX;
        }
      }
    }
  }
  // Rosettes aux attaches des festons de devant.
  const r = Math.max(2, Math.round(V * 0.09));
  for (let cx = 0; cx <= w + S; cx += S) {
    const cy = Math.round(0.28 * V) - sy;
    for (let dy = -r - 1; dy <= r + 1; dy++) {
      for (let dx = -r - 1; dx <= r + 1; dx++) {
        const x = Math.round(cx) + dx;
        const y = cy + dy;
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const d = Math.hypot(dx, dy);
        if (d > r + 0.8) continue;
        buf[y * w + x] =
          d > r - 0.2 ? OUTLINE_PX : pick(GOLD_PX, 0.95 - 0.6 * ((dx + dy + r) / (2 * r)), x, y);
      }
    }
  }
}

/** Fermé, ouvert (noué de part et d'autre de la scène), ou retiré hors de l'écran. */
export type CurtainState = 'closed' | 'open' | 'away';
/** Position du rideau sur un seul axe : 0 fermé, 1 ouvert, 2 retiré. */
const POSITION: Record<CurtainState, number> = { closed: 0, open: 1, away: 2 };

export function Curtains({ state }: { state: CurtainState }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const target = useRef(POSITION[state]);
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    target.current = POSITION[state];
    kick.current();
  }, [state]);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let L = layoutFor(innerWidth, innerHeight);
    let image = g.createImageData(L.w, L.h);
    let buf = new Uint32Array(image.data.buffer);
    let pos = target.current;
    let from = pos;
    let to = pos;
    let moveStart = -1;
    let last = -Infinity;
    let raf = 0;
    const t0 = performance.now();

    const resize = () => {
      L = layoutFor(innerWidth, innerHeight);
      c.width = L.w;
      c.height = L.h;
      image = g.createImageData(L.w, L.h);
      buf = new Uint32Array(image.data.buffer);
      last = -Infinity;
      schedule();
    };
    const frame = (now: number) => {
      raf = 0;
      const moving = pos !== target.current;
      if (moving) {
        // Nouveau mouvement, ou cible changée en route : on repart d'ici.
        if (moveStart < 0 || to !== target.current) {
          moveStart = now;
          from = pos;
          to = target.current;
        }
        // Fermé -> retiré traverse les deux étapes : un peu plus long.
        const span = MOVE_MS * (Math.abs(to - from) > 1 ? 1.4 : 1);
        const k = reduced.matches ? 1 : clamp((now - moveStart) / span, 0, 1);
        pos = from + (to - from) * easeInOut(k);
        if (k >= 1) {
          pos = to;
          moveStart = -1;
        }
      }
      if (moving || now - last >= 1000 / IDLE_FPS) {
        last = now;
        const t = reduced.matches ? 0 : (now - t0) / 1000;
        draw(buf, L, t, Math.min(1, pos), Math.max(0, pos - 1));
        g.putImageData(image, 0, 0);
      }
      // Repère pour les tests : rideaux en mouvement (ouverture, fermeture, retrait).
      c.toggleAttribute('data-moving', pos !== target.current);
      // Rien ne bouge une fois le rideau retiré (ou figé) : la boucle s'arrête.
      const still = reduced.matches || pos >= POSITION.away;
      if (pos !== target.current || !still) schedule();
    };
    function schedule() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
    }
    kick.current = schedule;
    const onVisibility = () => schedule();

    resize();
    // Le canvas laisse passer le pointeur (pointer-events: none, sa forme est irrégulière) :
    // un appui sur du tissu est arrêté ici, avant d'atteindre l'énigme cachée dessous.
    // Seul le bouton du son est dessiné au-dessus des rideaux.
    const onTissue = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('.sound')) return false;
      const x = Math.floor((e.clientX / innerWidth) * L.w);
      const y = Math.floor((e.clientY / innerHeight) * L.h);
      if (x < 0 || y < 0 || x >= L.w || y >= L.h) return false;
      return (buf[y * L.w + x] ?? 0) !== 0;
    };
    const block = (e: MouseEvent) => {
      if (!onTissue(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const BLOCKED = ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu'] as const;
    for (const type of BLOCKED) document.addEventListener(type, block, true);
    // Survol : sur le tissu, la page coupe le pointeur du contenu (CSS, attribut
    // data-curtain-hover) ; une énigme cachée ne s'allume plus au travers du rideau.
    const root = document.documentElement;
    const hover = (e: PointerEvent) => {
      root.toggleAttribute('data-curtain-hover', e.pointerType === 'mouse' && onTissue(e));
    };
    const leave = () => root.removeAttribute('data-curtain-hover');
    document.addEventListener('pointermove', hover, { capture: true, passive: true });
    document.addEventListener('pointerleave', leave);
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    reduced.addEventListener('change', schedule);
    return () => {
      for (const type of BLOCKED) document.removeEventListener(type, block, true);
      document.removeEventListener('pointermove', hover, { capture: true });
      document.removeEventListener('pointerleave', leave);
      leave();
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', schedule);
      kick.current = () => {};
    };
  }, []);

  return <canvas ref={canvas} class="curtains" aria-hidden="true" />;
}
