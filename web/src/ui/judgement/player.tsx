import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { music } from '../../core/music.ts';
import type { JudgementSequence } from '../../core/schema.gen.ts';
import { EndScene } from './end-scene.tsx';
import {
  fitFrame,
  framing,
  FULL,
  isLandscape,
  placeStrip,
  schedule,
  stepAt,
  type Framing,
  type Timed,
} from './stage.ts';
import { JUDGEMENT_SPEED, timeline, type Step } from './timeline.ts';

/** Images décodées une fois pour l'écran (carte découpée : mot, ville), partagé. */
const decoded = new Map<string, Promise<void>>();
export function decodeImage(src: string): Promise<void> {
  let p = decoded.get(src);
  if (!p) {
    const img = new Image();
    img.src = src;
    p = img.decode().catch(() => undefined);
    decoded.set(src, p);
  }
  return p;
}

/**
 * Fichiers des images de la séquence, téléchargés d'avance (compressés : 4 à 25 Ko).
 * Le décodage se fait au moment de jouer, à la taille de l'écran : décodées en grand,
 * 13 images de 768 × 1386 prendraient ~55 Mo par séquence.
 */
const blobs = new Map<string, Promise<Blob | null>>();
function fetchBlob(src: string): Promise<Blob | null> {
  let p = blobs.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null);
    blobs.set(src, p);
  }
  return p;
}

/** Préchargement depuis l'écran d'énigme : fichiers des images, carte décodée. */
export function prefetchSequence(catalog: Catalog, seq: JudgementSequence): void {
  for (const s of seq.steps) {
    const src = s.frame && assetRef(catalog, s.frame)?.src;
    if (src) void fetchBlob(src);
  }
  for (const name of cardImages(seq)) {
    const src = assetRef(catalog, name)?.src;
    if (src) void decodeImage(src);
  }
}

const cardImages = (seq: JudgementSequence) =>
  seq.cardParts ? [seq.cardParts.word, seq.cardParts.skyline] : [seq.card];

/**
 * Bande de l'image (cadrage `f`), prête pour la carte graphique : décodée hors du fil
 * principal, directement à la hauteur où elle sera dessinée.
 */
async function bitmapOf(
  src: string,
  srcW: number,
  srcH: number,
  f: Framing,
  height: number,
): Promise<ImageBitmap | null> {
  const blob = await fetchBlob(src);
  if (!blob) return null;
  const sy = Math.round(f.top * srcH);
  const sh = Math.max(1, Math.round(f.height * srcH));
  try {
    return await createImageBitmap(blob, 0, sy, srcW, sh, {
      resizeHeight: Math.min(sh, height),
      resizeQuality: 'high',
    });
  } catch {
    return null;
  }
}

/**
 * Fondus des bords (noir vers transparent), en petites images : gauche, droite et bas. Un
 * dégradé de canvas coûte à la carte graphique la compilation d'un shader à son premier
 * dessin (~130 ms mesurés en 1920 × 1080, un saut visible au début de la séquence).
 */
function edgeImages() {
  const make = (side: 'left' | 'right' | 'bottom') => {
    const n = 32;
    const across = side === 'bottom';
    const c = document.createElement('canvas');
    c.width = across ? 1 : n;
    c.height = across ? n : 1;
    const g = c.getContext('2d');
    if (g) {
      const d = g.createImageData(c.width, c.height);
      for (let i = 0; i < n; i++) {
        // k : 0 au bord de l'image (noir), 1 vers l'intérieur (transparent).
        const k = (side === 'left' ? i : n - 1 - i) / (n - 1);
        // Côtés : noir serré contre le bord ; bas : fondu plus régulier, qui efface la coupure.
        d.data[i * 4 + 3] = Math.round(255 * (1 - k) ** (across ? 0.9 : 1.5));
      }
      g.putImageData(d, 0, 0);
    }
    return c;
  };
  return { left: make('left'), right: make('right'), bottom: make('bottom') };
}

const keyOf = (src: string, f: Framing) => `${src}|${f.top}|${f.height}`;

interface Props {
  catalog: Catalog;
  seq: JudgementSequence;
  /** Texte de la carte pour les lecteurs d'écran (CORRECT / INCORRECT). */
  label: string;
  outcome: 'correct' | 'wrong';
  speed?: number;
  /** Change pour rejouer (page de test). */
  run?: number;
  /** Attente avant la première image (fondu au noir de l'écran appelant), en ms. */
  lead?: number;
  /** Appelé quand la carte apparaît. */
  onCard?: () => void;
}

/** Fondu enchaîné entre deux images d'un même plan (ms au plus). */
const XFADE_MS = 90;
/** Bords de l'image fondus dans le noir : ses côtés et son bas coupés ne se voient pas. */
const EDGE_FADE = 0.08; // part de la largeur
const BOTTOM_FADE = 0.18; // part de la hauteur

/**
 * Séquence de jugement du jeu : plans qui sortent du noir, pose finale, puis la carte
 * et une réplique du personnage. Sons et durées viennent des données (docs/judgement.md).
 *
 * Rendu dans un canvas, calé sur l'horloge de l'écran : les images sont décodées avant
 * de jouer (createImageBitmap, hors du fil principal) et changer de plan ne coûte qu'un
 * dessin. Avant, chaque plan ajoutait une <img> de 768 × 1386 à la page, et le navigateur
 * sautait une image d'écran juste après (9 à 12 sur ~370 par séquence, mesuré le
 * 11/12/2026). La boucle s'arrête à la carte.
 *
 * Sur un écran large, chaque plan est cadré sur le personnage (stage.ts, `framing`) et
 * remplit la hauteur ; en hauteur (téléphone), l'image est montrée entière.
 */
export function JudgementPlayer({
  catalog,
  seq,
  label,
  outcome,
  speed = JUDGEMENT_SPEED,
  run = 0,
  lead = 0,
  onCard,
}: Props) {
  const steps = useMemo(() => timeline(seq, speed), [seq, speed]);
  const timed = useMemo(() => schedule(steps), [steps]);
  const refs = useMemo(
    () => steps.map((s) => (s.frame && !s.card ? assetRef(catalog, s.frame) : undefined)),
    [steps, catalog],
  );
  const cardRef = useRef(onCard);
  cardRef.current = onCard;
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bitmaps = useRef(new Map<string, ImageBitmap>());
  const [ready, setReady] = useState(false);
  const [card, setCard] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Taille de la scène (le canvas suit l'écran, en pixels réels).
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const wide = isLandscape(size.w, size.h);
  const first = refs.find(Boolean);
  const ratio = first?.width && first.height ? first.width / first.height : 768 / 1386;
  // Cadrage de chaque étape : celui de son plan (le même pour toutes ses images).
  const frames = useMemo(() => {
    if (!wide) return steps.map(() => FULL);
    const byShot = new Map<number, Framing>();
    return steps.map((_, i) => {
      const shot = (timed[i] as Timed).shotStart;
      let f = byShot.get(shot);
      if (!f) {
        f = framing(
          steps.filter((_, j) => (timed[j] as Timed).shotStart === shot).map((s) => s.box),
        );
        byShot.set(shot, f);
      }
      return f;
    });
  }, [wide, steps, timed]);

  // Toutes les images décodées avant de jouer, à la taille où elles seront dessinées.
  useEffect(() => {
    if (!size.h) return;
    let alive = true;
    setReady(false);
    setCard(false);
    const want = Math.ceil(size.h * (devicePixelRatio || 1) * 1.08);
    const unique = new Map<string, { src: string; w: number; h: number; f: Framing }>();
    refs.forEach((r, i) => {
      const f = frames[i] ?? FULL;
      if (r) unique.set(keyOf(r.src, f), { src: r.src, w: r.width ?? 768, h: r.height ?? 1386, f });
    });
    const map = new Map<string, ImageBitmap>();
    Promise.all([
      ...[...unique].map(async ([key, u]) => {
        const bmp = await bitmapOf(u.src, u.w, u.h, u.f, want);
        if (bmp) map.set(key, bmp);
      }),
      ...cardImages(seq).map((name) => {
        const src = assetRef(catalog, name)?.src;
        return src ? decodeImage(src) : undefined;
      }),
    ]).then(() => {
      if (!alive) return;
      bitmaps.current = map;
      setReady(true);
    });
    return () => {
      alive = false;
      for (const b of map.values()) b.close();
    };
  }, [refs, frames, seq, catalog, size.h, run]);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!ready || !c || !g) return;
    const dpr = devicePixelRatio || 1;
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    // « medium » : les plans cadrés sont agrandis (×1,2 à ×1,6) et, pour agrandir, « high »
    // passe par un filtre bicubique coûteux : 3 à 4 sauts de 50 à 100 ms par séquence en
    // 1920 × 1080, aucun en « medium » (mesuré le 11/12/2026, Chromium avec GPU).
    g.imageSmoothingQuality = 'medium';
    const timers: number[] = [];
    let raf = 0;
    let shown = -1;
    music.duck(lead + (seq.musicFade ?? 0) / speed);
    const t0 = performance.now() + lead;
    // Au lancement : le bruitage, et une réplique de délibération au hasard (« Voyons
    // voir… ») ; la version HD n'en joue pas, le jeu DS si (docs/judgement.md).
    const opening = seq.startVoices ?? [];
    const thinking = opening[Math.floor(Math.random() * opening.length)];
    timers.push(
      window.setTimeout(() => {
        if (seq.start) music.play(seq.start);
        if (thinking) music.play(thinking);
      }, lead),
    );

    const image = (i: number) => {
      const src = refs[i]?.src;
      return src ? bitmaps.current.get(keyOf(src, frames[i] ?? FULL)) : undefined;
    };
    const edge = edgeImages();
    /**
     * Bords de l'image fondus dans le noir : les côtés quand elle ne touche pas ceux de
     * l'écran ; le bas toujours (la pose finale du jeu est coupée par le bas de l'image).
     */
    const fadeEdges = (b: { x: number; y: number; w: number; h: number }) => {
      if (b.x > 0) {
        const e = b.w * EDGE_FADE;
        g.drawImage(edge.left, b.x - 1, b.y, e + 1, b.h);
        g.drawImage(edge.right, b.x + b.w - e, b.y, e + 1, b.h);
      }
      const e = b.h * BOTTOM_FADE;
      g.drawImage(edge.bottom, b.x - 1, b.y + b.h - e, b.w + 2, e + 1);
    };
    const black = () => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, c.width, c.height);
    };
    const draw = (i: number, t: number) => {
      black();
      const step = steps[i] as Step;
      const at = timed[i] as Timed;
      const bmp = image(i);
      if (!bmp) return;
      const f = frames[i] ?? FULL;
      const box = wide
        ? placeStrip(c.width, c.height, ratio, f)
        : fitFrame(c.width, c.height, ratio, 1);
      // Dans un même plan, l'image précédente reste dessous : la suivante s'y fond.
      const prev = i > 0 && step.fadeIn === undefined ? image(i - 1) : undefined;
      const xfade = Math.min(XFADE_MS, step.ms * 0.6);
      const k = xfade ? Math.min(1, (t - at.start) / xfade) : 1;
      if (prev && k < 1) {
        g.drawImage(prev, box.x, box.y, box.w, box.h);
        g.globalAlpha = k;
      }
      g.drawImage(bmp, box.x, box.y, box.w, box.h);
      g.globalAlpha = 1;
      fadeEdges(box);
      // Sortie du noir (luminosité du jeu : de -16 à 0 en quelques trames).
      if (step.fadeIn) {
        const f = Math.min(1, (t - at.start) / step.fadeIn);
        if (f < 1) {
          g.fillStyle = `rgba(0,0,0,${1 - f})`;
          g.fillRect(box.x, box.y, box.w, box.h);
        }
      }
    };
    /** Entrée dans une étape : son, et pour la carte, fin de la boucle. */
    const enter = (i: number) => {
      const step = steps[i] as Step;
      if (step.sound) music.play(step.sound);
      if (!step.card) return false;
      setCard(true);
      cardRef.current?.();
      const voices = seq.voices ?? [];
      const voice = voices[Math.floor(Math.random() * voices.length)];
      if (voice)
        timers.push(window.setTimeout(() => music.play(voice), (seq.voiceDelay ?? 0) / speed));
      return true;
    };
    const frame = (now: number) => {
      raf = 0;
      const t = now - t0;
      if (t >= 0) {
        const i = stepAt(timed, t);
        while (shown < i) if (enter(++shown)) return;
        draw(i, t);
      }
      raf = requestAnimationFrame(frame);
    };
    black();
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      for (const t of timers) clearTimeout(t);
      music.unduck();
    };
    // La taille est lue au départ : la séquence ne redémarre pas si la fenêtre change.
  }, [ready, run, steps, timed, seq, speed, lead]);

  return (
    <div class="judgement" ref={wrap} aria-live="polite" data-sequence={first?.src}>
      <canvas ref={canvas} class="judgement__canvas" aria-hidden="true" />
      {card && <EndScene catalog={catalog} seq={seq} label={label} outcome={outcome} enter />}
    </div>
  );
}
