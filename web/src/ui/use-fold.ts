import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { reducedMotion } from '../core/motion.ts';

/** Durée du repli de l'énoncé [ms] : assez court pour ne pas faire attendre. */
export const FOLD_MS = 260;
const EASING = 'cubic-bezier(0.4, 0, 0.2, 1)';

/**
 * Replier / déplier l'énoncé, avec une transition.
 *
 * Une feuille masquée (`display: none`) ne s'anime pas en CSS, et sa hauteur dépend du
 * texte : on la mesure, puis on anime sa hauteur, ses marges intérieures et son opacité
 * (Web Animations, compris par Safari). Le plateau, qui prend la place restante, grandit
 * en même temps. Repli : l'animation joue d'abord, la classe « repliée » tombe à la fin.
 * Dépli : la classe saute tout de suite, puis la feuille s'ouvre depuis zéro.
 * Une marge négative compense l'écart (gap) entre la plaque et la feuille, sinon il
 * disparaîtrait d'un coup à la fin.
 */
export function useFold() {
  const [folded, setFolded] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const running = useRef<Animation | null>(null);
  const opening = useRef(false);

  const frames = (el: HTMLElement) => {
    const style = getComputedStyle(el);
    const parent = el.parentElement ? getComputedStyle(el.parentElement) : null;
    const row = parent?.flexDirection === 'row';
    const gap = parent ? (row ? parent.columnGap : parent.rowGap) : '0px';
    const margin = row ? 'marginLeft' : 'marginTop';
    // offsetHeight compte les marges intérieures et le bord : boîte « border-box ».
    const open = {
      boxSizing: 'border-box',
      height: `${el.offsetHeight}px`,
      paddingTop: style.paddingTop,
      paddingBottom: style.paddingBottom,
      opacity: 1,
      [margin]: '0px',
    };
    const shut = {
      boxSizing: 'border-box',
      height: '0px',
      paddingTop: '0px',
      paddingBottom: '0px',
      opacity: 0,
      [margin]: gap === 'normal' ? '0px' : `-${gap}`,
    };
    return { open, shut };
  };

  const play = (el: HTMLElement, keyframes: Keyframe[], done?: () => void) => {
    el.style.overflow = 'hidden';
    const anim = el.animate(keyframes, { duration: FOLD_MS, easing: EASING });
    running.current = anim;
    anim.onfinish = () => {
      el.style.overflow = '';
      running.current = null;
      done?.();
    };
  };

  const toggle = useCallback(() => {
    const el = sheetRef.current;
    // Un appui pendant l'animation est ignoré : elle est courte.
    if (running.current) return;
    if (!el || reducedMotion() || typeof el.animate !== 'function') {
      setFolded((f) => !f);
      return;
    }
    if (folded) {
      opening.current = true;
      setFolded(false);
      return;
    }
    const { open, shut } = frames(el);
    play(el, [open, shut], () => setFolded(true));
  }, [folded]);

  // Dépli : la feuille est de nouveau affichée ; on l'ouvre depuis zéro.
  useLayoutEffect(() => {
    const el = sheetRef.current;
    if (!opening.current || !el) return;
    opening.current = false;
    const { open, shut } = frames(el);
    play(el, [shut, open]);
  }, [folded]);

  return { folded, sheetRef, toggle };
}
