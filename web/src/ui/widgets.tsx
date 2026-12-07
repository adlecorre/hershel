import { useState } from 'preact/hooks';
import type { AssetRef, FrameCycler, Puzzle, Rect } from '../core/data.ts';
import { percentBox } from '../mechanics/stage.ts';

/**
 * Style CSS affichant un seul rectangle d'une planche de sprites, à l'échelle de son
 * conteneur : la planche est agrandie pour que le rectangle remplisse la boîte.
 */
export function frameStyle(sheetUrl: string, sheet: { width: number; height: number }, f: Rect) {
  const pos = (offset: number, size: number, total: number) =>
    total === size ? '0%' : `${(offset / (total - size)) * 100}%`;
  return {
    backgroundImage: `url("${sheetUrl}")`,
    backgroundSize: `${(sheet.width / f.width) * 100}% ${(sheet.height / f.height) * 100}%`,
    backgroundPosition: `${pos(f.x, f.width, sheet.width)} ${pos(f.y, f.height, sheet.height)}`,
  };
}

function FrameCyclerView({ widget, image }: { widget: FrameCycler; image: AssetRef }) {
  const [index, setIndex] = useState(0);
  const frame = widget.frames[index % widget.frames.length];
  if (!frame || !image.width || !image.height) return null;
  return (
    <button
      type="button"
      class="frame-cycler"
      aria-label={`Changer l'angle de vue (vue ${index + 1} sur ${widget.frames.length})`}
      style={{
        ...percentBox(widget.x, widget.y, frame.width, frame.height),
        ...frameStyle(image.src, { width: image.width, height: image.height }, frame),
      }}
      onClick={() => setIndex((i) => (i + 1) % widget.frames.length)}
    />
  );
}

/** Éléments interactifs du moteur, posés sur la scène au-dessus de la mécanique. */
export function Widgets({
  puzzle,
  asset,
}: {
  puzzle: Puzzle;
  asset: (logical: string) => AssetRef | undefined;
}) {
  if (!puzzle.widgets?.length) return null;
  return (
    <>
      {puzzle.widgets.map((widget, i) => {
        const image = asset(widget.image);
        return image ? <FrameCyclerView key={i} widget={widget} image={image} /> : null;
      })}
    </>
  );
}
