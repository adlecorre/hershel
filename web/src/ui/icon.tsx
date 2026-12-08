import type { IconDefinition } from '@fortawesome/free-solid-svg-icons';

/**
 * Icône Font Awesome Free (CC BY 4.0) rendue en SVG en ligne : seul le tracé de chaque
 * icône utilisée entre dans le paquet, sans police ni script Font Awesome.
 */
export function Icon({ icon, class: className }: { icon: IconDefinition; class?: string }) {
  const [width, height, , , path] = icon.icon;
  const paths = Array.isArray(path) ? path : [path];
  return (
    <svg
      class={`icon${className ? ` ${className}` : ''}`}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, i) => (
        <path key={i} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}
