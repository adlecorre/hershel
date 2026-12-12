import { useEffect, useRef } from 'preact/hooks';

/**
 * Notes (le « mémo » du jeu) : on dessine par-dessus l'énigme, au crayon ou à la gomme.
 * Les outils sont dans la barre sous le plateau (memo-bar.tsx).
 *
 * Les traits sont gardés par énigme le temps de la visite (on les retrouve en revenant),
 * en coordonnées relatives au plateau : ils suivent un changement de taille de fenêtre.
 * Rien ne tourne en continu : on dessine au fil du pointeur, on redessine tout seulement
 * quand la taille change.
 */
export type Tool = 'pen' | 'eraser';
/** Taille de l'outil, comme les deux crayons et les deux gommes du jeu. */
export type Size = 'fine' | 'thick';

export interface Pen {
  tool: Tool;
  size: Size;
  color: string;
}

export interface Stroke {
  tool: Tool;
  /** Épaisseur, en fraction de la largeur du plateau. */
  width: number;
  color: string;
  /** x0, y0, x1, y1… entre 0 et 1 (fraction de la largeur et de la hauteur). */
  points: number[];
}

/** Épaisseurs (fraction de la largeur du plateau) : crayons fin et gros, gommes petite et grande. */
export const WIDTHS: Record<Tool, Record<Size, number>> = {
  pen: { fine: 0.006, thick: 0.015 },
  eraser: { fine: 0.035, thick: 0.08 },
};

const store = new Map<number, Stroke[]>();

/** Notes d'une énigme (pour les tests). */
export const memoOf = (id: number): readonly Stroke[] => store.get(id) ?? [];
export const clearMemo = (id: number) => store.delete(id);

function paint(g: CanvasRenderingContext2D, s: Stroke, w: number, h: number, from = 0) {
  const p = s.points;
  if (p.length < 2) return;
  const x = (i: number) => (p[i] ?? 0) * w;
  const y = (i: number) => (p[i + 1] ?? 0) * h;
  g.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
  g.strokeStyle = s.color;
  g.lineWidth = s.width * w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  // On repart du point précédent pour raccorder le nouveau morceau au trait.
  const start = Math.max(0, from - 2);
  g.moveTo(x(start), y(start));
  // Un seul point : un petit rond.
  if (p.length === 2) g.lineTo(x(0) + 0.01, y(0));
  for (let i = start + 2; i < p.length; i += 2) g.lineTo(x(i), y(i));
  g.stroke();
}

interface Props {
  id: number;
  open: boolean;
  pen: Pen;
  /** Change quand la barre efface tout : le calque se vide. */
  cleared: number;
  onCount: (n: number) => void;
  onClose: () => void;
}

export function Memo({ id, open, pen, cleared, onCount, onClose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const penRef = useRef(pen);
  penRef.current = pen;

  useEffect(() => onCount(memoOf(id).length), [id, onCount]);

  // Taille du canvas = taille affichée × densité de l'écran ; tout redessiner.
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const redraw = () => {
      const { width, height } = c.getBoundingClientRect();
      // Masqué (notes fermées) : taille nulle, on garde le dessin tel quel.
      if (width === 0 || height === 0) return;
      c.width = Math.round(width * devicePixelRatio);
      c.height = Math.round(height * devicePixelRatio);
      g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      for (const s of memoOf(id)) paint(g, s, width, height);
    };
    const observer = new ResizeObserver(redraw);
    observer.observe(c);
    return () => observer.disconnect();
  }, [id]);

  // Tout effacer (bouton de la barre).
  useEffect(() => {
    const c = canvas.current;
    if (cleared) c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  }, [cleared]);

  // Tracé au pointeur (souris, doigt, stylet).
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || !open) return;
    let current: Stroke | null = null;
    const at = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
    };
    /**
     * Gomme : un cercle en pointillé montre la zone effacée, sous le pointeur (au survol
     * de la souris, ou sous le doigt pendant qu'on gomme). Posé à la main, sans rendu.
     */
    const showRing = (e: PointerEvent | null) => {
      const el = ring.current;
      if (!el) return;
      const { tool, size } = penRef.current;
      if (!e || tool !== 'eraser') {
        el.hidden = true;
        return;
      }
      const r = c.getBoundingClientRect();
      const d = WIDTHS.eraser[size] * r.width;
      el.hidden = false;
      el.style.width = el.style.height = `${d}px`;
      el.style.left = `${e.clientX - r.left - d / 2}px`;
      el.style.top = `${e.clientY - r.top - d / 2}px`;
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      const { tool, size, color } = penRef.current;
      current = { tool, width: WIDTHS[tool][size], color, points: [...at(e)] };
      const list = store.get(id) ?? [];
      list.push(current);
      store.set(id, list);
      const r = c.getBoundingClientRect();
      paint(g, current, r.width, r.height);
      onCount(list.length);
      showRing(e);
    };
    const onMove = (e: PointerEvent) => {
      // Au doigt, le cercle ne suit que pendant le tracé (pas de survol).
      showRing(current || e.pointerType === 'mouse' ? e : null);
      if (!current) return;
      const from = current.points.length;
      for (const ev of e.getCoalescedEvents?.() ?? [e]) current.points.push(...at(ev));
      const r = c.getBoundingClientRect();
      paint(g, current, r.width, r.height, from);
    };
    const onUp = (e: PointerEvent) => {
      current = null;
      if (e.pointerType !== 'mouse') showRing(null);
    };
    const onLeave = () => {
      if (!current) showRing(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // iOS : sans ceci, un appui long ou un double toucher pendant qu'on écrit lance ses
    // gestes à lui (loupe, sélection, menu « Copier / Traduire », zoom). Les événements
    // pointer, qui servent au tracé, arrivent quand même.
    const onTouch = (e: TouchEvent) => e.preventDefault();
    c.addEventListener('touchstart', onTouch, { passive: false });
    c.addEventListener('pointerdown', onDown);
    c.addEventListener('pointermove', onMove);
    c.addEventListener('pointerup', onUp);
    c.addEventListener('pointercancel', onUp);
    c.addEventListener('pointerleave', onLeave);
    addEventListener('keydown', onKey);
    return () => {
      showRing(null);
      c.removeEventListener('touchstart', onTouch);
      c.removeEventListener('pointerdown', onDown);
      c.removeEventListener('pointermove', onMove);
      c.removeEventListener('pointerup', onUp);
      c.removeEventListener('pointercancel', onUp);
      c.removeEventListener('pointerleave', onLeave);
      removeEventListener('keydown', onKey);
    };
  }, [open, id, onClose, onCount]);

  // Outil changé : le cercle de la gomme disparaît jusqu'au prochain mouvement.
  useEffect(() => {
    if (ring.current && pen.tool !== 'eraser') ring.current.hidden = true;
  }, [pen.tool]);

  return (
    <>
      <canvas
        ref={canvas}
        class={`memo${open ? ' memo--open' : ''}${pen.tool === 'eraser' ? ' memo--eraser' : ''}`}
        hidden={!open}
        aria-label={open ? 'Notes : dessinez sur l’énigme' : undefined}
        aria-hidden={!open}
      />
      <div ref={ring} class="memo__ring" aria-hidden="true" hidden />
    </>
  );
}
