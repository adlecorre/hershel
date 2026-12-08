import type { AssetRef } from './data.ts';

/**
 * Image en AVIF si le navigateur sait l'afficher, sinon en WebP.
 * C'est le navigateur qui choisit, via <picture> : il prend la première source qu'il gère.
 */
export function Picture({
  image,
  class: className,
  lazy = false,
}: {
  image: AssetRef;
  class?: string;
  /** Chargement différé : l'image n'est téléchargée qu'à l'approche de l'écran. */
  lazy?: boolean;
}) {
  return (
    <picture>
      {image.avif && <source type="image/avif" srcSet={image.avif} />}
      <img
        class={className}
        src={image.src}
        alt=""
        width={image.width}
        height={image.height}
        decoding="async"
        loading={lazy ? 'lazy' : undefined}
      />
    </picture>
  );
}

// Plus petit AVIF valide (1×1) : sert à savoir si le navigateur décode ce format.
const AVIF_PROBE =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAIQAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAQAAAAEAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAKW1kYXQSAAoIGAAGiAhoNCAyExlHh4Yhh5555oAAAJBAyRxgimo=';

let avifSupport: Promise<boolean> | undefined;

export function supportsAvif(): Promise<boolean> {
  avifSupport ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.width > 0);
    img.onerror = () => resolve(false);
    img.src = AVIF_PROBE;
  });
  return avifSupport;
}

/** Télécharge à l'avance le fichier que <Picture> choisira, pour un affichage instantané. */
export async function preloadImage(image: AssetRef | undefined): Promise<void> {
  if (!image) return;
  const url = image.avif && (await supportsAvif()) ? image.avif : image.src;
  new Image().src = url;
}
