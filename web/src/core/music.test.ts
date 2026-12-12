import { describe, expect, it } from 'vitest';
import { DEFAULT_VOLUME, gainFor, Music, readMuted, readVolume, isVoice } from './music.ts';

describe('musique', () => {
  it('le choix « muet » se relit, et un stockage cassé ne bloque rien', () => {
    expect(readMuted({ getItem: () => '1' })).toBe(true);
    expect(readMuted({ getItem: () => null })).toBe(false);
    expect(
      readMuted({
        getItem: () => {
          throw new Error('refusé');
        },
      }),
    ).toBe(false);
    expect(readMuted(null)).toBe(false);
  });

  it('volume : relu, borné, plus bas par défaut ; courbe quadratique', () => {
    expect(readVolume({ getItem: () => '0.8' })).toBe(0.8);
    expect(readVolume({ getItem: () => null })).toBe(DEFAULT_VOLUME);
    expect(readVolume({ getItem: () => '7' })).toBe(DEFAULT_VOLUME);
    expect(readVolume({ getItem: () => 'abc' })).toBe(DEFAULT_VOLUME);
    expect(gainFor(DEFAULT_VOLUME)).toBe(0.25);
    expect(gainFor(1)).toBe(1);
    expect(gainFor(-1)).toBe(0);
  });

  it('sans geste du visiteur, rien ne démarre (et rien ne plante)', () => {
    const m = new Music();
    m.setTracks({ menu: { src: 'a.webm', duration: 10 } }, 'https://x/');
    m.want('menu');
    expect(m.unlocked).toBe(false);
  });

  it('bruitage : sans geste du visiteur ou rôle inconnu, rien ne se passe', () => {
    const m = new Music();
    m.setSounds({ submit: { src: 's.webm', duration: 1 } }, 'https://x/');
    expect(() => m.play('submit')).not.toThrow();
    expect(() => m.play('inconnu')).not.toThrow();
  });
});

describe('répliques du jugement', () => {
  it('reconnues à leur rôle (sp_ et un numéro), pas la voix de l’ouverture', () => {
    expect(isVoice('sp_009')).toBe(true);
    expect(isVoice('intro')).toBe(false);
    expect(isVoice('se_032')).toBe(false);
  });

  it('salle de musique : le morceau choisi pour un rôle est retenu, et s’oublie', () => {
    localStorage.clear();
    const m = new Music();
    expect(m.choice('menu')).toBeNull();
    m.setChoice('menu', 'bgm_001');
    expect(m.choice('menu')).toBe('bgm_001');
    expect(new Music().choice('menu')).toBe('bgm_001');
    m.setChoice('menu', null);
    expect(new Music().choice('menu')).toBeNull();
  });
});
