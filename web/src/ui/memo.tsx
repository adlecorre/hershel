import { music } from '../core/music.ts';
import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * Notes (le « mémo » du jeu) : on dessine par-dessus l'énigme, au crayon ou à la gomme.
 *
 * Les traits sont gardés par énigme le temps de la visite (on les retrouve en revenant),
 * en coordonnées relatives au plateau : ils suivent un changement de taille de fenêtre.
 * Rien ne tourne en continu : on dessine au fil du pointeur, on redessine tout seulement
 * quand la taille change.
 */
type Tool = 'pen' | 'eraser';
export interface Stroke {
  tool: Tool;
  /** x0, y0, x1, y1… entre 0 et 1 (fraction de la largeur et de la hauteur). */
  points: number[];
}

const PEN = { color: '#1f2d6e', width: 0.006 };
const ERASER_WIDTH = 0.04;
const store = new Map<number, Stroke[]>();

/** Notes d'une énigme (pour les tests). */
export const memoOf = (id: number): readonly Stroke[] => store.get(id) ?? [];

function paint(g: CanvasRenderingContext2D, s: Stroke, w: number, h: number, from = 0) {
  const p = s.points;
  if (p.length < 2) return;
  const x = (i: number) => (p[i] ?? 0) * w;
  const y = (i: number) => (p[i + 1] ?? 0) * h;
  g.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over';
  g.strokeStyle = PEN.color;
  g.lineWidth = (s.tool === 'eraser' ? ERASER_WIDTH : PEN.width) * w;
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

export function Memo({ id, open, onClose }: { id: number; open: boolean; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [count, setCount] = useState(() => memoOf(id).length);
  const toolRef = useRef(tool);
  toolRef.current = tool;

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
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      c.setPointerCapture(e.pointerId);
      current = { tool: toolRef.current, points: [...at(e)] };
      const list = store.get(id) ?? [];
      list.push(current);
      store.set(id, list);
      const r = c.getBoundingClientRect();
      paint(g, current, r.width, r.height);
      setCount(list.length);
    };
    const onMove = (e: PointerEvent) => {
      if (!current) return;
      const from = current.points.length;
      for (const ev of e.getCoalescedEvents?.() ?? [e]) current.points.push(...at(ev));
      const r = c.getBoundingClientRect();
      paint(g, current, r.width, r.height, from);
    };
    const onUp = () => {
      current = null;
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
    addEventListener('keydown', onKey);
    return () => {
      c.removeEventListener('touchstart', onTouch);
      c.removeEventListener('pointerdown', onDown);
      c.removeEventListener('pointermove', onMove);
      c.removeEventListener('pointerup', onUp);
      c.removeEventListener('pointercancel', onUp);
      removeEventListener('keydown', onKey);
    };
  }, [open, id, onClose]);

  const clear = () => {
    store.delete(id);
    const c = canvas.current;
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    setCount(0);
  };

  return (
    <>
      <canvas
        ref={canvas}
        class={`memo${open ? ' memo--open' : ''}`}
        hidden={!open}
        aria-label={open ? 'Notes : dessinez sur l’énigme' : undefined}
        aria-hidden={!open}
      />
      {open && (
        <div class="memo__tools" role="toolbar" aria-label="Outils des notes">
          <button
            type="button"
            class="memo__tool"
            aria-pressed={tool === 'pen'}
            onClick={() => setTool('pen')}
          >
            Crayon
          </button>
          <button
            type="button"
            class="memo__tool"
            aria-pressed={tool === 'eraser'}
            onClick={() => setTool('eraser')}
          >
            Gomme
          </button>
          <button type="button" class="memo__tool" onClick={clear} disabled={count === 0}>
            Tout effacer
          </button>
          <button
            type="button"
            class="memo__tool memo__tool--close"
            onClick={() => {
              music.play('close');
              onClose();
            }}
          >
            Fermer
          </button>
        </div>
      )}
    </>
  );
}
