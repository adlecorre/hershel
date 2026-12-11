/**
 * Logo « Hershel » : le nom écrit à la plume (police Pinyon Script, choisie par
 * l'utilisateur le 11/12/2026), doré, avec le chapeau de Layton du jeu (découpé du fond des
 * picarats, sans son cercle) posé de travers sur le H. Sans le chapeau si l'asset manque.
 */
export function Logo({
  class: className,
  subtitle = true,
  hat,
}: {
  class?: string;
  subtitle?: boolean;
  /** URL du chapeau du jeu (masque blanc, teinté en CSS). */
  hat?: string | undefined;
}) {
  return (
    <span class={`logo${className ? ` ${className}` : ''}`} role="img" aria-label="Hershel">
      <span class="logo__mark" aria-hidden="true">
        {hat && <span class="logo__hat" style={{ '--logo-hat': `url("${hat}")` }} />}
        <span class="logo__word">Hershel</span>
      </span>
      {subtitle && (
        <span class="logo__subtitle" aria-hidden="true">
          les énigmes du professeur
        </span>
      )}
    </span>
  );
}
