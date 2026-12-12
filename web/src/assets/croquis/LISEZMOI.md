# Croquis du fond des énigmes

Chaque fichier `.svg` de ce dossier devient un croquis du fond des énigmes : tracé à l'encre
dorée, lentement, puis effacé. Pour en ajouter un, dessinez-le et déposez le fichier ici ;
il est pris en compte au prochain lancement (`npm run dev` le recharge tout seul).

## Ce qui est gardé

- **Seulement la forme des traits** : tracés, lignes, polylignes, polygones, rectangles,
  cercles et ellipses, avec les transformations de leurs groupes.
- Couleurs, remplissages, épaisseurs et styles sont **ignorés** : tous les croquis ont la
  même encre et la même épaisseur, quelle que soit la couleur du fichier.
- Le dessin est **recadré** sur ce qui est tracé : peu importe la taille de la page.

## Ce qui ne passe pas

- **Le texte** : convertissez-le en tracés avant d'enregistrer (Inkscape : _Chemin → Objet
  en chemin_).
- **Une forme pleine** (silhouette noire) : seul son contour est dessiné.
- Les images collées (PNG, JPG) et les dégradés sont ignorés.

## Outils

- [Inkscape](https://inkscape.org/) (gratuit) : _Fichier → Enregistrer sous → SVG simple_.
- [Excalidraw](https://excalidraw.com/) (gratuit, en ligne) : _Exporter → SVG_.
- Figma : _Export → SVG_.

Des traits simples se lisent le mieux : le croquis fait environ un dixième de la hauteur de
l'écran, très pâle. Code : `ui/theatre/sketch-svg.ts` (lecture),
`ui/theatre/sketch-layout.ts` (placement), `ui/theatre/thinking.tsx` (affichage).
