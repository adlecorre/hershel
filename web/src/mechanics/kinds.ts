import {
  faArrowsUpDownLeftRight,
  faBullseye,
  faChessQueen,
  faFire,
  faGlassWater,
  faHandPointer,
  faListCheck,
  faMagnifyingGlass,
  faPen,
  faPenRuler,
  faPuzzlePiece,
  faQuestion,
  faSailboat,
  faScaleBalanced,
  faToggleOn,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';

/**
 * Façons de jouer, pour filtrer et repérer les énigmes d'un coup d'œil. Plusieurs moteurs
 * peuvent partager une même façon de jouer (Slide Puzzle 1 et 2…). La catégorie du jeu
 * (« Inscrire la réponse », « Pêle-Mêle »…) décrit plutôt le thème et manque parfois.
 */
export interface Kind {
  id: string;
  label: string;
  icon: IconDefinition;
  mechanics: readonly string[];
}

export const KINDS: readonly Kind[] = [
  { id: 'ecrire', label: 'Écrire la réponse', icon: faPen, mechanics: ['Draw Input2'] },
  { id: 'qcm', label: 'QCM', icon: faListCheck, mechanics: ['Free Button'] },
  { id: 'entourer', label: 'Entourer', icon: faBullseye, mechanics: ['Trace Button'] },
  {
    id: 'traits',
    label: 'Tracer des traits',
    icon: faPenRuler,
    mechanics: ['Cut Puzzle', 'Connect'],
  },
  {
    id: 'placer',
    label: 'Placer des pièces',
    icon: faPuzzlePiece,
    mechanics: ['Tile', 'Coin', 'Place Target'],
  },
  {
    id: 'glisser',
    label: 'Faire glisser',
    icon: faArrowsUpDownLeftRight,
    mechanics: ['Slide Puzzle', 'Slide Puzzle 2'],
  },
  { id: 'deplacer', label: 'Déplacer', icon: faHandPointer, mechanics: ['Drag Puzzle'] },
  { id: 'allumettes', label: 'Allumettes', icon: faFire, mechanics: ['Match'] },
  { id: 'echecs', label: 'Échecs', icon: faChessQueen, mechanics: ['Queen'] },
  { id: 'recipients', label: 'Récipients', icon: faGlassWater, mechanics: ['Cup'] },
  { id: 'interrupteurs', label: 'Interrupteurs', icon: faToggleOn, mechanics: ['On Off'] },
  { id: 'balance', label: 'Balance', icon: faScaleBalanced, mechanics: ['Scale'] },
  { id: 'figure', label: 'Chercher la figure', icon: faMagnifyingGlass, mechanics: ['Trace'] },
  {
    id: 'riviere',
    label: 'Traverser la rivière',
    icon: faSailboat,
    mechanics: ['River Cross', 'River Cross 2'],
  },
];

export const OTHER_KIND: Kind = { id: 'autre', label: 'Autre', icon: faQuestion, mechanics: [] };

export function kindOf(mechanic: string): Kind {
  return KINDS.find((k) => k.mechanics.includes(mechanic)) ?? OTHER_KIND;
}

export function findKind(id: string | undefined): Kind | undefined {
  return id === OTHER_KIND.id ? OTHER_KIND : KINDS.find((k) => k.id === id);
}
