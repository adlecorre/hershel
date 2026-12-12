import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import type { Catalog } from '../core/data.ts';
import { music } from '../core/music.ts';
import { buttonArt } from './command-button.tsx';
import type { Pen, Size, Tool } from './memo.tsx';

/**
 * Barre des notes, sous le plateau : la planche de bois du jeu (`ani/memo_btn`) et ses
 * boutons. Deux crayons et deux gommes (les tailles du jeu), la palette, tout effacer,
 * fermer. Sans les images du jeu, des boutons texte : les notes restent utilisables.
 *
 * Boutons du jeu en deux états, `_0` jaune et `_1` orange : le jaune, qui ressort sur le
 * bois, marque l'outil choisi (**hypothèse** : le code du jeu n'est pas lu).
 */

/**
 * 8 des 15 couleurs de la palette du jeu (`ani/memo_palette_menu`), choisies pour se lire
 * sur les fonds clairs comme sombres : sans le noir, le blanc, le beige, le pêche ni les
 * bruns. Couleur relevée au centre de la pastille ; `n` : sa pastille (choisie : n + 1).
 */
export const COLORS = [
  { n: 7, color: '#f19f70', name: 'saumon' },
  { n: 9, color: '#de7d2e', name: 'orange' },
  { n: 11, color: '#d9cd53', name: 'jaune' },
  { n: 13, color: '#7a872d', name: 'olive' },
  { n: 15, color: '#3d7558', name: 'vert' },
  { n: 17, color: '#4b8696', name: 'bleu canard' },
  { n: 19, color: '#305474', name: 'bleu nuit' },
  { n: 21, color: '#6e2844', name: 'prune' },
] as const;

/** Réglages gardés d'une énigme à l'autre pendant la visite. */
let remembered: Pen = { tool: 'pen', size: 'fine', color: '#305474' };
export const lastPen = () => remembered;

const TOOLS: { tool: Tool; size: Size; anim: string; label: string }[] = [
  { tool: 'pen', size: 'fine', anim: 'penA', label: 'Crayon fin' },
  { tool: 'pen', size: 'thick', anim: 'penB', label: 'Gros crayon' },
  { tool: 'eraser', size: 'fine', anim: 'eraserA', label: 'Petite gomme' },
  { tool: 'eraser', size: 'thick', anim: 'eraserB', label: 'Grande gomme' },
];

interface Props {
  catalog: Catalog;
  pen: Pen;
  onPen: (pen: Pen) => void;
  canClear: boolean;
  onClear: () => void;
  onClose: () => void;
}

export function MemoBar({ catalog, pen, onPen, canClear, onClear, onClose }: Props) {
  const [palette, setPalette] = useState(false);
  const bar = buttonArt(catalog, 'memoBar', 'memo_btn_bar');
  const set = (next: Partial<Pen>) => {
    remembered = { ...pen, ...next };
    onPen(remembered);
  };

  // Échap ferme d'abord la palette, avant les notes (écoute en capture, avant le calque).
  // useLayoutEffect : l'écoute est posée dès l'ouverture, pas après l'affichage.
  useLayoutEffect(() => {
    if (!palette) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setPalette(false);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, [palette]);

  /** Bouton de la planche : image du jeu (jaune si choisi), sinon texte. */
  const button = (
    anim: string,
    label: string,
    onClick: () => void,
    opts: { pressed?: boolean; disabled?: boolean; children?: ComponentChildren } = {},
  ) => {
    const art = buttonArt(catalog, 'memoBar', `memo_btn_${anim}_${opts.pressed ? 0 : 1}`);
    return (
      <button
        type="button"
        class={`memo-bar__button${art ? '' : ' memo-bar__button--text'}`}
        aria-label={art ? label : undefined}
        aria-pressed={opts.pressed}
        disabled={opts.disabled}
        style={art?.style}
        onClick={onClick}
      >
        {art ? null : label}
        {opts.children}
      </button>
    );
  };

  const current = COLORS.find((c) => c.color === pen.color) ?? COLORS[6];
  const close = buttonArt(catalog, 'memoClose', 'memo_close_0');
  const bubble = buttonArt(catalog, 'memoPalette', 'memo_palette_menu_0');

  return (
    <div
      class={`memo-bar${bar ? '' : ' memo-bar--plain'}`}
      role="toolbar"
      aria-label="Outils des notes"
      // La planche à la largeur de la barre, calée en haut : une barre moins haute que
      // l'image du jeu en montre le haut (l'arête sombre et le bois).
      style={
        bar
          ? {
              backgroundImage: bar.style.backgroundImage,
              backgroundSize: `${bar.style.backgroundSize.split(' ')[0]} auto`,
              backgroundPosition: '0 0',
            }
          : undefined
      }
    >
      {TOOLS.slice(0, 2).map((t) =>
        button(t.anim, t.label, () => set({ tool: t.tool, size: t.size }), {
          pressed: pen.tool === t.tool && pen.size === t.size,
        }),
      )}
      <span class="memo-bar__palette">
        {button('palette', `Couleur : ${current.name}`, () => setPalette(!palette), {
          pressed: palette,
          children: <span class="memo-bar__current" style={{ background: current.color }} />,
        })}
        {palette && (
          <div
            class={`memo-palette${bubble ? '' : ' memo-palette--plain'}`}
            role="group"
            aria-label="Couleurs"
            style={bubble?.style}
          >
            {COLORS.map((c) => {
              const chosen = c.color === pen.color;
              const art = buttonArt(
                catalog,
                'memoPalette',
                `memo_palette_menu_${c.n + (chosen ? 1 : 0)}`,
              );
              return (
                <button
                  key={c.n}
                  type="button"
                  class="memo-palette__swatch"
                  aria-label={c.name}
                  aria-pressed={chosen}
                  style={art?.style ?? { background: c.color }}
                  onClick={() => {
                    // Une couleur choisie reprend le crayon.
                    set({ color: c.color, tool: 'pen' });
                    setPalette(false);
                  }}
                />
              );
            })}
          </div>
        )}
      </span>
      {TOOLS.slice(2).map((t) =>
        button(t.anim, t.label, () => set({ tool: t.tool, size: t.size }), {
          pressed: pen.tool === t.tool && pen.size === t.size,
        }),
      )}
      {button('del', 'Tout effacer', onClear, { disabled: !canClear })}
      <button
        type="button"
        class={`memo-bar__close${close ? '' : ' memo-bar__button--text'}`}
        aria-label={close ? 'Fermer' : undefined}
        style={close?.style}
        onClick={() => {
          music.play('close');
          onClose();
        }}
      >
        {close ? null : 'Fermer'}
      </button>
    </div>
  );
}
