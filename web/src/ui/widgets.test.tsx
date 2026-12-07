import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import type { Puzzle } from '../core/data.ts';
import { Widgets, frameStyle } from './widgets.tsx';

const puzzle: Puzzle = {
  id: 23,
  mechanic: 'Free Button',
  params: [],
  assets: { files: ['ani/gear.png'] },
  widgets: [
    {
      type: 'frame-cycler',
      image: 'ani/gear.png',
      x: 45,
      y: 0,
      frames: [
        { x: 0, y: 0, width: 255, height: 240 },
        { x: 255, y: 0, width: 255, height: 240 },
        { x: 0, y: 240, width: 255, height: 240 },
        { x: 255, y: 240, width: 255, height: 240 },
      ],
    },
  ],
};

const asset = () => ({ src: 'gear.webp', width: 510, height: 480 });

describe('frameStyle', () => {
  it('cadre la 4e vue (en bas à droite) d’une planche 2×2', () => {
    expect(
      frameStyle(
        's.webp',
        { width: 510, height: 480 },
        { x: 255, y: 240, width: 255, height: 240 },
      ),
    ).toEqual({
      backgroundImage: 'url("s.webp")',
      backgroundSize: '200% 200%',
      backgroundPosition: '100% 100%',
    });
  });
});

describe('Widgets', () => {
  it('un clic passe à la vue suivante, puis revient à la première', () => {
    render(<Widgets puzzle={puzzle} asset={asset} />);
    const button = screen.getByRole('button', { name: /vue 1 sur 4/ });
    expect(button.style.backgroundPosition).toBe('0% 0%');
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: /vue 2 sur 4/ }).style.backgroundPosition).toBe(
      '100% 0%',
    );
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByRole('button', { name: /vue 1 sur 4/ })).toBeTruthy();
  });

  it('rien sans widget', () => {
    const { container } = render(<Widgets puzzle={{ ...puzzle, widgets: [] }} asset={asset} />);
    expect(container.innerHTML).toBe('');
  });
});
