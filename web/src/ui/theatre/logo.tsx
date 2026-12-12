/**
 * Logo « Hershel » : le nom seul, en Limelight (police Art déco, choisie par l'utilisateur
 * le 12/12/2026), crème avec une ombre portée simple : ni dégradé, ni lueur, ni dessin.
 */
export function Logo({ class: className }: { class?: string }) {
  return (
    <span class={`logo${className ? ` ${className}` : ''}`} role="img" aria-label="Hershel">
      <span class="logo__word" aria-hidden="true">
        Hershel
      </span>
    </span>
  );
}
