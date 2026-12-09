import type { ComponentChildren } from 'preact';
import { assetRef, spriteSheet, type Catalog } from '../core/data.ts';
import { frameStyle } from '../core/sprite.ts';

/** Planches de boutons du jeu, par rôle d'interface. */
export type Sheet = 'puzzleCommands' | 'buttons';

interface Props {
  catalog: Catalog;
  sheet: Sheet;
  /** Animation du sprite (ex. « memo », « judge_0 »). */
  anim: string;
  /** Texte du bouton : nom accessible, et libellé visible si le jeu n'a pas le sprite. */
  label: string;
  class?: string;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children?: ComponentChildren;
}

/** Image d'un bouton du jeu (première image de l'animation), ou null. */
export function buttonArt(catalog: Catalog, sheet: Sheet, anim: string) {
  const logical = catalog.game.ui?.[sheet];
  const ref = assetRef(catalog, logical);
  const sprites = spriteSheet(catalog, logical);
  const frame = sprites?.frames[sprites.animations[anim]?.[0] ?? -1];
  if (!ref?.width || !ref.height || !frame?.width || !frame.height) return null;
  return {
    frame,
    style: frameStyle(ref.src, { width: ref.width, height: ref.height }, frame),
  };
}

/**
 * Bouton avec l'image du jeu (même police, mêmes couleurs) ; sans sprite, un bouton
 * texte ordinaire : un jeu qui n'a pas ces images reste jouable.
 */
export function CommandButton(props: Props) {
  const art = buttonArt(props.catalog, props.sheet, props.anim);
  const cls = `command${art ? ' command--art' : ' button'}${props.class ? ` ${props.class}` : ''}`;
  const face = art ? (
    <span
      class="command__face"
      aria-hidden="true"
      style={{ ...art.style, aspectRatio: `${art.frame.width} / ${art.frame.height}` }}
    />
  ) : (
    props.label
  );
  const common = {
    class: cls,
    'aria-label': art ? props.label : undefined,
    title: art ? props.label : undefined,
  };
  if (props.href) {
    return (
      <a {...common} href={props.href}>
        {face}
        {props.children}
      </a>
    );
  }
  return (
    <button
      {...common}
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      aria-pressed={props.pressed}
    >
      {face}
      {props.children}
    </button>
  );
}
