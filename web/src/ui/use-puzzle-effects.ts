import { useEffect } from 'preact/hooks';
import { assetRef, findPuzzle, type Catalog, type Puzzle } from '../core/data.ts';
import { music } from '../core/music.ts';
import { preloadImage } from '../core/picture.tsx';
import { addPlayTime, markOpened } from '../core/progress.ts';
import { prefetchSequence } from './judgement/player.tsx';
import type { JudgementSequence } from '../core/schema.gen.ts';
import { soundsOf } from './judgement/timeline.ts';

/**
 * Carnet de l'accueil : l'énigme est notée comme ouverte, et le temps passé dessus
 * s'ajoute au temps de jeu (onglet visible seulement).
 */
export function usePlayTime(catalog: Catalog, puzzle: Puzzle | undefined): void {
  useEffect(() => {
    if (!puzzle) return;
    const game = catalog.game.game.id;
    markOpened(game, puzzle.id);
    let since = document.hidden ? 0 : performance.now();
    const flush = () => {
      if (since) addPlayTime(game, performance.now() - since);
      since = 0;
    };
    const onVisibility = () => {
      if (document.hidden) flush();
      else since = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      flush();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
    };
  }, [catalog, puzzle]);
}

/**
 * Préchargements de l'écran d'énigme : le jugement (sons tout de suite, images une fois
 * l'écran affiché), les images de fin de cette énigme, puis le fond de la suivante.
 */
export function usePreloads(
  catalog: Catalog,
  puzzle: Puzzle | undefined,
  nextId: number | undefined,
  judge: { correct: JudgementSequence; wrong: JudgementSequence } | undefined,
): void {
  useEffect(() => {
    if (!judge) return;
    const seqs = [judge.correct, judge.wrong];
    music.preload(seqs.flatMap(soundsOf));
    const timer = setTimeout(() => {
      for (const seq of seqs) prefetchSequence(catalog, seq);
    }, 1500);
    return () => clearTimeout(timer);
  }, [judge, catalog]);

  useEffect(() => {
    if (puzzle) {
      void preloadImage(assetRef(catalog, puzzle.assets.solution));
      void preloadImage(assetRef(catalog, puzzle.assets.failure));
    }
    const next = nextId === undefined ? undefined : findPuzzle(catalog, nextId);
    if (next) void preloadImage(assetRef(catalog, next.assets.background));
  }, [catalog, puzzle, nextId]);
}
