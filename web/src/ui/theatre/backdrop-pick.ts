/**
 * Fond de l'accueil et de la liste : un lieu du jeu tiré au hasard à chaque visite
 * (chargement de la page), parmi `game.backdrops` ; à défaut, le fond d'interface unique.
 */
export function pickBackdrop(
  backdrops: readonly string[] | undefined,
  fallback: string | undefined,
  random: () => number = Math.random,
): string | undefined {
  if (!backdrops?.length) return fallback;
  return backdrops[Math.min(backdrops.length - 1, Math.floor(random() * backdrops.length))];
}
