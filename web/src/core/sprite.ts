import type { Rect } from './schema.gen.ts';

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
