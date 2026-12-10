/**
 * Fond des énigmes : la réflexion du professeur, en croquis à l'encre d'or qui se tracent
 * lentement puis s'effacent sur les bords de la scène (triangle et ses médianes, compas,
 * point d'interrogation, allumettes, flèche, étoile, chapeau). Très pâles : ils occupent
 * le regard sans gêner l'énigme.
 *
 * Coût : CSS seul, chaque croquis dans son propre petit SVG (une petite zone repeinte à la
 * fois) ; immobiles si le visiteur réduit les animations. Le navigateur suspend les
 * animations d'un onglet caché.
 */
const SKETCHES: { d: string; x: number; y: number; size: number; tilt: number }[] = [
  // triangle et ses médianes
  { d: 'M50 10 L90 85 L10 85 Z M50 10 L50 85 M10 85 L70 47.5', x: 3, y: 6, size: 13, tilt: -6 },
  // compas : cercle, rayon, angle
  {
    d: 'M85 50 A35 35 0 1 1 84.99 49.9 M50 50 L85 50 M50 50 L75 25 M62 50 A12 12 0 0 0 59 42',
    x: 87,
    y: 8,
    size: 11,
    tilt: 0,
  },
  // point d'interrogation
  { d: 'M35 32 C35 8 70 8 70 30 C70 46 50 46 50 64 M50 80 L50 84', x: 6, y: 64, size: 10, tilt: 8 },
  // allumettes
  {
    d: 'M15 20 L45 20 M15 22 L15 52 M45 22 L45 52 M15 54 L45 54 M60 37 L90 37 M75 22 L75 52',
    x: 88,
    y: 62,
    size: 11,
    tilt: -4,
  },
  // flèche d'un point à l'autre
  {
    d: 'M10 75 Q 35 10 62 42 T 92 22 M92 22 L82 21 M92 22 L89 31 M10 75 L10 76',
    x: 44,
    y: 84,
    size: 12,
    tilt: 0,
  },
  // étoile
  {
    d: 'M50 12 L59 40 L88 40 L64 57 L73 85 L50 68 L27 85 L36 57 L12 40 L41 40 Z',
    x: 24,
    y: 34,
    size: 9,
    tilt: 10,
  },
  // chapeau du professeur
  {
    d: 'M14 72 Q50 84 86 72 M30 72 L33 30 Q50 25 67 30 L70 72 M32 60 Q50 65 68 60',
    x: 70,
    y: 30,
    size: 10,
    tilt: -8,
  },
];

export function Thinking() {
  return (
    <div class="thinking" aria-hidden="true">
      {SKETCHES.map((s, i) => (
        <svg
          key={i}
          class="thinking__sketch"
          viewBox="0 0 100 100"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}vmin`,
            rotate: `${s.tilt}deg`,
            animationDelay: `${i * 2.6}s`,
          }}
        >
          <path d={s.d} pathLength={1} style={{ animationDelay: `${i * 2.6}s` }} />
        </svg>
      ))}
    </div>
  );
}
