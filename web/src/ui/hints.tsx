import { useEffect, useState } from 'preact/hooks';
import type { Catalog } from '../core/data.ts';
import { RichText } from '../core/rich-text.tsx';
import { CommandButton } from './command-button.tsx';

/**
 * Écran des indices, comme dans le jeu : trois onglets (« Indice 1 », « Indice 2 »,
 * « Indice 3 ») qui restent « Verrouillé » tant qu'on ne les a pas ouverts, dans
 * l'ordre. Ici les indices sont gratuits : toucher l'onglet suivant le déverrouille.
 * Il s'ouvre par-dessus le plateau ; « RETOUR » ou Échap le referme.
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
  const shown = tab < unlocked ? hints[tab] : undefined;

  return (
    <div class="hints-sheet" role="dialog" aria-label="Indices">
      <div class="hints-sheet__tabs" role="tablist">
        {hints.map((_, i) => {
          const isOpen = i < unlocked;
          return (
            <CommandButton
              key={i}
              catalog={catalog}
              sheet="buttons"
              anim={isOpen ? `hint${i + 1}` : `hint${i + 1}l`}
              sound="tab"
              label={isOpen ? `Indice ${i + 1}` : `Indice ${i + 1} (verrouillé)`}
              class={`hints-sheet__tab${i === tab && isOpen ? ' is-current' : ''}`}
              disabled={i > unlocked}
              onClick={() => open(i)}
            />
          );
        })}
      </div>
      <div class="hints-sheet__body paper" aria-live="polite">
        {shown ? (
          <>
            <h3 class="hints-sheet__title">Indice {tab + 1}</h3>
            <RichText text={shown} />
          </>
        ) : (
          <p class="hints-sheet__locked">
            Touchez « Verrouillé » pour découvrir l’indice {unlocked + 1}.
          </p>
        )}
      </div>
      <CommandButton
        catalog={catalog}
        sheet="buttons"
        anim="hintb1"
        sound="back"
        label="Retour à l’énigme"
        class="hints-sheet__close"
        onClick={onClose}
      />
    </div>
  );
}
