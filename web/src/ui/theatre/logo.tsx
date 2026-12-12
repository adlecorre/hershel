/**
 * Logo « Hershel » : le nom en Limelight (police Art déco, choisie par l'utilisateur le
 * 12/12/2026), crème avec une ombre portée simple, sous-titre dans la même police. En
 * filigrane derrière le nom, l'emblème du jeu (chapeau de Layton dans son cercle, découpé
 * du fond des picarats), comme sur l'écran d'ouverture des énigmes.
 */
export function Logo({
  class: className,
  emblem,
}: {
  class?: string;
  /** URL de l'emblème du jeu (masque blanc, teinté en CSS) ; sans lui, pas de filigrane. */
  emblem?: string | undefined;
}) {
  return (
    <span class={`logo${className ? ` ${className}` : ''}`} role="img" aria-label="Hershel">
      {emblem && (
        <span
          class="logo__emblem"
          aria-hidden="true"
          style={{ '--logo-emblem': `url("${emblem}")` }}
        />
      )}
      <span class="logo__word" aria-hidden="true">
        Hershel
      </span>
      <span class="logo__subtitle" aria-hidden="true">
        les énigmes du professeur
      </span>
    </span>
  );
}
