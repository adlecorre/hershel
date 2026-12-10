import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { music } from '../../core/music.ts';
import type { JudgementSequence } from '../../core/schema.gen.ts';
import { Curtains, POSITION, positionForOpening } from '../theatre/curtains.tsx';
import { EndScene } from './end-scene.tsx';
import {
  cameraZoom,
  fitFrame,
  isLandscape,
  schedule,
  stepAt,
  zoomed,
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

/** Image prête pour la carte graphique, décodée hors du fil principal, à la hauteur voulue. */
async function bitmapOf(src: string, height: number): Promise<ImageBitmap | null> {
  const blob = await fetchBlob(src);
  if (!blob) return null;
  try {
    return await createImageBitmap(blob, { resizeHeight: height, resizeQuality: 'high' });
  } catch {
    return null;
  }
}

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
  /** Plein écran en largeur : la scène est encadrée par les rideaux du théâtre. */
  curtains?: boolean;
}

/** Fondu enchaîné entre deux images d'un même plan (ms au plus). */
const XFADE_MS = 90;
/** Les rideaux mordent un peu sur l'image : ses bords coupés (pose finale) disparaissent. */
const CURTAIN_BITE = 0.06;

/**
 * Séquence de jugement du jeu : plans qui sortent du noir, pose finale, puis la carte
 * et une réplique du personnage. Sons et durées viennent des données (docs/judgement.md).
 *
 * Rendu dans un canvas, calé sur l'horloge de l'écran : les images sont décodées avant
 * de jouer (createImageBitmap, hors du fil principal) et changer de plan ne coûte qu'un
 * dessin. Avant, chaque plan ajoutait une <img> de 768 × 1386 à la page, et le navigateur
 * sautait une image d'écran juste après (9 à 12 sur ~370 par séquence, mesuré le
 * 11/12/2026). La boucle s'arrête à la carte.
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
  curtains = false,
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

  const stage = curtains && isLandscape(size.w, size.h);
  // En largeur, l'image se tient sous le lambrequin (mêmes bornes que theatre.css).
  const top = stage ? Math.min(120, Math.max(40, size.h * 0.12)) * 0.95 : 0;
  const first = refs.find(Boolean);
  const ratio = first?.width && first.height ? first.width / first.height : 768 / 1386;

  // Toutes les images décodées avant de jouer, à la taille où elles seront dessinées.
  useEffect(() => {
    if (!size.h) return;
    let alive = true;
    setReady(false);
    setCard(false);
    const want = Math.ceil(size.h * (devicePixelRatio || 1) * 1.08);
    const unique = [...new Map(refs.flatMap((r) => (r ? [[r.src, r] as const] : []))).values()];
    const map = new Map<string, ImageBitmap>();
    Promise.all([
      ...unique.map(async (r) => {
        const bmp = await bitmapOf(r.src, Math.min(r.height ?? want, want));
        if (bmp) map.set(r.src, bmp);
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
  }, [refs, seq, catalog, size.h, run]);

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!ready || !c || !g) return;
    const dpr = devicePixelRatio || 1;
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    g.imageSmoothingQuality = 'high';
    const timers: number[] = [];
    let raf = 0;
    let shown = -1;
    music.duck(lead + (seq.musicFade ?? 0) / speed);
    const t0 = performance.now() + lead;
    timers.push(window.setTimeout(() => seq.start && music.play(seq.start), lead));

    const image = (i: number) => {
      const src = refs[i]?.src;
      return src ? bitmaps.current.get(src) : undefined;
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
      const box = zoomed(fitFrame(c.width, c.height, ratio, 1, top * dpr), cameraZoom(t, at));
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

  // Rideaux : ils entrent par les côtés pendant le fondu au noir, s'arrêtent sur les
  // bords de l'image, puis s'ouvrent sur la carte.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const opening = (size.h - top) * ratio * (1 - CURTAIN_BITE);
  const curtainPos = card || !entered ? POSITION.away : positionForOpening(size.w, size.h, opening);

  return (
    <div class="judgement" ref={wrap} aria-live="polite" data-sequence={first?.src}>
      <canvas ref={canvas} class="judgement__canvas" aria-hidden="true" />
      {card && <EndScene catalog={catalog} seq={seq} label={label} outcome={outcome} enter />}
      {stage && (
        <div class="judgement__curtains">
          <Curtains position={curtainPos} moveFps={30} />
        </div>
      )}
    </div>
  );
}
