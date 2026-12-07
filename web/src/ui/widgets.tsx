import { useState } from 'preact/hooks';
import type { AssetRef, FrameCycler, Puzzle } from '../core/data.ts';
import { frameStyle } from '../core/sprite.ts';
import { percentBox } from '../mechanics/stage.ts';

export { frameStyle };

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
