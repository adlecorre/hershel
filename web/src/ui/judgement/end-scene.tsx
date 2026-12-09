import { assetRef, type Catalog } from '../../core/data.ts';
import type { JudgementSequence } from '../../core/schema.gen.ts';

interface Props {
  catalog: Catalog;
  seq: JudgementSequence;
  /** Texte du mot (CORRECT / INCORRECT), pour les lecteurs d'écran. */
  label: string;
  outcome: 'correct' | 'wrong';
  /** card : le mot au centre, comme la carte du jeu ; settled : sa place sur l'écran de fin. */
  settled?: boolean;
  /** Installé, le mot monte en titre (sinon il reste grand, au-dessus du texte). */
  top?: boolean;
  /** Fixée à la fenêtre (écran de fin) plutôt qu'à son conteneur (séquence, page de test). */
  page?: boolean;
  /** Arrivée de la carte dans la séquence : sortie du noir, ville qui monte, mot qui se pose. */
  enter?: boolean;
}

/**
 * La carte CORRECT / INCORRECT du jeu étendue à tout l'écran : dégradé aux couleurs de la
 * carte, ville en silhouette répétée en bas, mot au centre (découpés par le pipeline).
 * Sans découpage (autre jeu), la carte telle quelle.
 */
export function EndScene({
  catalog,
  seq,
  label,
  outcome,
  settled = false,
  top = false,
  page = false,
  enter = false,
}: Props) {
  const parts = seq.cardParts;
  const word = parts && assetRef(catalog, parts.word);
  const sky = parts && assetRef(catalog, parts.skyline);
  const card = assetRef(catalog, seq.card);
  const cls = `end-scene end-scene--${outcome}${settled ? ' end-scene--settled' : ''}${top ? ' end-scene--top' : ''}${page ? ' end-scene--page' : ''}${enter ? ' end-scene--enter' : ''}`;
  if (!parts || !word || !sky) {
    return (
      <div class={cls}>{card && <img class="end-scene__card" src={card.src} alt={label} />}</div>
    );
  }
  return (
    <div
      class={cls}
      style={{
        '--end-center': parts.colors.center,
        '--end-edge': parts.colors.edge,
        '--end-sky': `url("${sky.src}")`,
        '--end-word-ratio': `${word.width ?? 4} / ${word.height ?? 1}`,
      }}
    >
      <div class="end-scene__sky" />
      <img
        class="end-scene__word"
        src={word.src}
        alt={label}
        width={word.width}
        height={word.height}
      />
    </div>
  );
}
