/// <reference types="node" />
// Vitest rend les fichiers CSS vides (même en ?raw) : on les lit sur le disque.
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NO_SCROLL, blocksScroll, installTouchGuard } from './touch-guard.ts';

/** Sélecteurs qui portent `touch-action: none` dans les feuilles de style du site. */
function touchActionNone(): string[] {
  const dir = resolve('src', 'styles');
  const css = readdirSync(dir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => readFileSync(resolve(dir, f), 'utf8'))
    .join('\n');
  const out = new Set<string>();
  for (const [, selectors = '', body = ''] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/touch-action:\s*none/.test(body)) continue;
    for (const s of selectors.replace(/\/\*[\s\S]*?\*\//g, '').split(',')) out.add(s.trim());
  }
  return [...out];
}

describe('touch-guard', () => {
  it('reprend exactement les éléments à touch-action: none du CSS', () => {
    expect([...NO_SCROLL].sort()).toEqual(touchActionNone().sort());
  });

  it('bloque le défilement sur une pièce et ses enfants, pas ailleurs', () => {
    document.body.innerHTML =
      '<div class="tile__piece"><span id="in"></span></div><p id="out">texte</p>';
    expect(blocksScroll(document.getElementById('in'))).toBe(true);
    expect(blocksScroll(document.getElementById('out'))).toBe(false);
    expect(blocksScroll(null)).toBe(false);
  });

  it('annule le touchmove qui part d’une pièce', () => {
    document.body.innerHTML = '<div class="coin__piece" id="p"></div><p id="t"></p>';
    const remove = installTouchGuard();
    const move = (id: string) => {
      const e = new Event('touchmove', { bubbles: true, cancelable: true });
      document.getElementById(id)?.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(move('p')).toBe(true);
    expect(move('t')).toBe(false);
    remove();
    expect(move('p')).toBe(false);
  });
});
