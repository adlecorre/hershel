import { render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { GameData } from '../core/data.ts';
import { PlayableProgress, playableCount } from './playable-progress.tsx';

const game = (mechanics: string[]): GameData => ({
  schemaVersion: 1,
  game: { id: 't', title: 't' },
  langs: ['fr'],
  files: {},
  puzzles: mechanics.map((mechanic, i) => ({
    id: i + 1,
    mechanic,
    params: [],
    assets: { files: [] },
  })),
});

describe('PlayableProgress', () => {
  it('compte les énigmes dont la mécanique est codée', () => {
    expect(playableCount(game(['Draw Input2', 'Inconnue', 'Draw Input2']))).toEqual({
      playable: 2,
      total: 3,
    });
  });

  it('affiche le compte et le pourcentage', () => {
    render(<PlayableProgress game={game(['Draw Input2', 'Inconnue'])} />);
    expect(screen.getByText('50 %')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Énigmes jouables' })).toBeTruthy();
  });
});
