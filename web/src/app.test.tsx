import { render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.tsx';

describe('App', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('affiche le titre et le chargement', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Énigmes Layton');
    expect(screen.getByText('Chargement…')).toBeTruthy();
  });

  it('explique quoi faire si les données manquent', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('', { status: 404 })));
    render(<App />);
    expect(await screen.findByText(/Lancez d'abord le pipeline/)).toBeTruthy();
  });
});
