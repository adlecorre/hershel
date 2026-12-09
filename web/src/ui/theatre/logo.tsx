/**
 * Logo « Hershel », dessiné à la main en SVG : le nom dans la police du jeu, en couches
 * (contour sombre, liseré doré, dégradé or-rouge comme le logo du jeu), et un
 * haut-de-forme posé de travers sur le H.
 */
export function Logo({
  class: className,
  subtitle = true,
}: {
  class?: string;
  subtitle?: boolean;
}) {
  const word = 'Hershel';
  const text = { x: 300, y: 178, 'text-anchor': 'middle', class: 'logo__word' } as const;
  return (
    <svg
      class={`logo${className ? ` ${className}` : ''}`}
      viewBox="0 0 600 270"
      role="img"
      aria-label="Hershel"
    >
      <defs>
        <linearGradient id="logo-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffe08a" />
          <stop offset="0.45" stop-color="#f29a2e" />
          <stop offset="1" stop-color="#b3261b" />
        </linearGradient>
        <linearGradient id="logo-hat" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#2a2320" />
          <stop offset="0.55" stop-color="#4a3f39" />
          <stop offset="1" stop-color="#231c19" />
        </linearGradient>
      </defs>
      <text {...text} fill="none" stroke="#2a1308" stroke-width="26" stroke-linejoin="round">
        {word}
      </text>
      <text {...text} fill="none" stroke="#f0cf86" stroke-width="12" stroke-linejoin="round">
        {word}
      </text>
      <text {...text} fill="url(#logo-fill)" stroke="#5c1a0c" stroke-width="3">
        {word}
      </text>
      {/* Haut-de-forme sur le H */}
      <g transform="translate(118 58) rotate(-14)" stroke="#140c09" stroke-width="5">
        <path
          d="M-34 0 C-34 -6 -30 -58 -28 -64 L28 -64 C30 -58 34 -6 34 0 Z"
          fill="url(#logo-hat)"
        />
        <path d="M-33 -6 L33 -6 L32 -18 L-32 -18 Z" fill="#c8431f" stroke-width="3" />
        <ellipse cx="0" cy="2" rx="56" ry="11" fill="#2e2622" />
        <path
          d="M-18 -58 C-16 -40 -16 -20 -18 -8"
          stroke="#6b5d55"
          stroke-width="5"
          fill="none"
          opacity="0.7"
        />
      </g>
      {subtitle && (
        <text x="300" y="246" text-anchor="middle" class="logo__subtitle">
          les énigmes du professeur
        </text>
      )}
    </svg>
  );
}
