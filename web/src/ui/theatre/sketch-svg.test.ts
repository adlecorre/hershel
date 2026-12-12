import { describe, expect, it } from 'vitest';
import { parseSketch, shapeToPath } from './sketch-svg.ts';

const el = (markup: string) =>
  new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`,
    'image/svg+xml',
  ).documentElement.firstElementChild as Element;

describe('shapeToPath', () => {
  it('convertit chaque forme en tracé', () => {
    expect(shapeToPath(el('<line x1="1" y1="2" x2="3" y2="4"/>'))).toBe('M1 2L3 4');
    expect(shapeToPath(el('<polyline points="0,0 10,0 10,10"/>'))).toBe('M0 0L10 0L10 10');
    expect(shapeToPath(el('<polygon points="0 0 10 0 10 10"/>'))).toBe('M0 0L10 0L10 10Z');
    expect(shapeToPath(el('<rect x="1" y="2" width="3" height="4"/>'))).toBe('M1 2h3v4h-3Z');
    expect(shapeToPath(el('<circle cx="5" cy="5" r="2"/>'))).toBe(
      'M3 5A2 2 0 1 0 7 5A2 2 0 1 0 3 5Z',
    );
  });

  it('ignore les formes vides', () => {
    expect(shapeToPath(el('<rect width="0" height="4"/>'))).toBeNull();
    expect(shapeToPath(el('<circle r="0"/>'))).toBeNull();
    expect(shapeToPath(el('<polyline points="1 2"/>'))).toBeNull();
  });
});

describe('parseSketch', () => {
  it('garde la géométrie et les transformations, oublie couleurs, textes et images', () => {
    const sketch = parseSketch(
      'loupe',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 50" width="200">
        <style>path { stroke: red }</style>
        <defs><path id="hidden" d="M0 0L9 9"/></defs>
        <g transform="translate(5 5)" fill="#123" stroke="blue">
          <circle cx="10" cy="10" r="5" transform="scale(2)"/>
          <text>Bonjour</text>
        </g>
        <image href="x.png"/>
        <path d="M0 0L1 1" display="none"/>
        <path d="M20 20L30 30" style="stroke: green"/>
      </svg>`,
    );
    expect(sketch).toEqual({
      name: 'loupe',
      viewBox: '0 0 50 50',
      strokes: [
        { d: 'M5 10A5 5 0 1 0 15 10A5 5 0 1 0 5 10Z', transform: 'translate(5 5) scale(2)' },
        { d: 'M20 20L30 30' },
      ],
    });
  });

  it('sans viewBox, prend la largeur et la hauteur', () => {
    const s = parseSketch(
      'a',
      '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><path d="M0 0L1 1"/></svg>',
    );
    expect(s?.viewBox).toBe('0 0 40 30');
  });

  it('refuse un fichier illisible ou sans trait', () => {
    expect(parseSketch('x', 'pas du svg')).toBeNull();
    expect(
      parseSketch('x', '<svg xmlns="http://www.w3.org/2000/svg"><text>a</text></svg>'),
    ).toBeNull();
  });
});
