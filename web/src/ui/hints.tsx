import { useEffect, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../core/data.ts';
import { RichText } from '../core/rich-text.tsx';
import { percentBox } from '../mechanics/stage.ts';
import { CommandButton } from './command-button.tsx';

/**
 * Mise en page de l'écran des indices du jeu (oHintScreenObject, constructeur), en
 * pixels de l'écran bas (768×576, la scène du site fait 768×568) :
 * - onglets `hint1..3` (140×40, `hintNl` = « Verrouillé ») en (64, 44), (204, 44), (344, 44) ;
 * - bouton `modoru` (Retour, 140×50) en (564, 44) ;
 * - tableau `bg/hint_N` (768×626, un par onglet, encoche à sa place) : zone utile
 *   (64, 113)–(704, 548), posé 29 px plus haut pour que son encoche prolonge l'onglet
 *   (bas des onglets à y = 84). Ce décalage est mesuré sur l'image (**hypothèse** : le
 *   code de dessin du tableau n'est pas lu).
 */
const TABS_X = [64, 204, 344];
const TAB = { y: 44, w: 140, h: 40 };
const BACK = { x: 564, y: 44, w: 140, h: 50 };
const BOARD = { y: -29, w: 768, h: 626 };
/** Texte : intérieur du tableau, marges comprises. */
const TEXT = { x: 96, y: 108, w: 576, h: 388 };

/**
 * Écran des indices, comme dans le jeu : trois onglets (« Indice 1 », « Indice 2 »,
 * « Indice 3 ») qui restent « Verrouillé » tant qu'on ne les a pas ouverts, dans
 * l'ordre. Ici les indices sont gratuits : toucher l'onglet suivant le déverrouille.
 * Il s'ouvre par-dessus le plateau ; « Retour » ou Échap le referme.
 */
export function Hints({
  catalog,
  hints,
  unlocked,
  onUnlock,
  onClose,
}: {
  catalog: Catalog;
  hints: readonly string[];
  /** Nombre d'indices déjà déverrouillés. */
  unlocked: number;
  onUnlock: (count: number) => void;
  onClose: () => void;
}) {
  // À l'ouverture : le dernier indice vu, ou le premier.
  const [tab, setTab] = useState(Math.max(0, unlocked - 1));
  /**
   * Un seul indice (énigmes bonus 152 à 163) : rien à déverrouiller dans l'ordre, il
   * s'affiche dès l'ouverture. L'onglet reste : l'encoche du tableau est à sa place.
   */
  const single = hints.length === 1;
  useEffect(() => {
    if (single && unlocked === 0) onUnlock(1);
  }, [single, unlocked, onUnlock]);
  const seen = single ? 1 : unlocked;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const open = (i: number) => {
    if (i > unlocked) return; // dans l'ordre
    if (i === unlocked) onUnlock(i + 1);
    setTab(i);
  };
  const shown = tab < seen ? hints[tab] : undefined;
  const board = assetRef(catalog, catalog.game.ui?.[`hintBoard${tab + 1}`]);

  return (
    <div
      class={`hints-sheet${board ? ' hints-sheet--art' : ''}`}
      role="dialog"
      aria-label="Indices"
    >
      {board ? (
        <img
          class="hints-sheet__board"
          src={board.src}
          alt=""
          style={percentBox(0, BOARD.y, BOARD.w, BOARD.h)}
        />
      ) : (
        <div class="hints-sheet__board paper" style={percentBox(64, 84, 640, 435)} />
      )}
      <div class="hints-sheet__tabs" role="tablist">
        {hints.map((_, i) => {
          const isOpen = i < seen;
          return (
            <div
              key={i}
              class="hints-sheet__slot"
              style={percentBox(TABS_X[i] ?? 64 + i * 140, TAB.y, TAB.w, TAB.h)}
            >
              <CommandButton
                catalog={catalog}
                sheet="buttons"
                anim={isOpen ? `hint${i + 1}` : `hint${i + 1}l`}
                sound="tab"
                label={isOpen ? `Indice ${i + 1}` : `Indice ${i + 1} (verrouillé)`}
                class={`hints-sheet__tab${i === tab && isOpen ? ' is-current' : ''}`}
                disabled={i > unlocked}
                onClick={() => open(i)}
              />
            </div>
          );
        })}
      </div>
      <div class="hints-sheet__slot" style={percentBox(BACK.x, BACK.y, BACK.w, BACK.h)}>
        <CommandButton
          catalog={catalog}
          sheet="buttons"
          anim="modoru"
          sound="back"
          label="Retour à l’énigme"
          class="hints-sheet__close"
          onClick={onClose}
        />
      </div>
      <div
        class="hints-sheet__body"
        aria-live="polite"
        style={percentBox(TEXT.x, TEXT.y, TEXT.w, TEXT.h)}
      >
        {shown ? (
          <>
            <h3 class="hints-sheet__title">{single ? 'Indice' : `Indice ${tab + 1}`}</h3>
            <RichText text={shown} />
          </>
        ) : (
          <p class="hints-sheet__locked">
            Touchez « Verrouillé » pour découvrir l’indice {unlocked + 1}.
          </p>
        )}
      </div>
    </div>
  );
}
