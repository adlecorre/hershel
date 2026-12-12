import type { MusicTrack } from './schema.gen.ts';

/**
 * Musique de fond (Web Audio API).
 *
 * Pourquoi pas une balise <audio> : sa boucle laisse un petit blanc, et elle ne sait pas
 * boucler sur un point au milieu du morceau. Ici, la piste entière est décodée une fois,
 * puis jouée avec loopStart / loopEnd à l'échantillon près, et deux pistes se croisent
 * en fondu. Le navigateur n'autorise le son qu'après un geste du visiteur : rien ne
 * démarre avant `unlock()`.
 */

const MUTED_KEY = 'hershel.muted';
const VOLUME_KEY = 'hershel.volume';
/** Morceau choisi pour un rôle dans la salle de musique (« hershel.music.menu »). */
const choiceKey = (role: Role) => `hershel.music.${role}`;
/** Position du curseur par défaut (0 à 1). */
export const DEFAULT_VOLUME = 0.5;

/**
 * Gain pour une position du curseur. L'oreille entend le volume de façon logarithmique :
 * avec un gain linéaire, tout se jouerait dans le bas du curseur. Le carré est une
 * approximation simple et courante (50 % -> 0,25, soit -12 dB).
 */
export const gainFor = (volume: number) => Math.min(1, Math.max(0, volume)) ** 2;

export function readVolume(store: Pick<Storage, 'getItem'> | null): number {
  try {
    const v = Number(store?.getItem(VOLUME_KEY) ?? NaN);
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}
const FADE_S = 0.8;

/**
 * Répliques du jugement (« sp_003 » à « sp_020 ») : enregistrées bas (−22 dB en moyenne,
 * contre −13 dB pour le jingle de la pose qui joue en même temps et −19/−15 dB pour la
 * musique ; mesuré avec ffmpeg volumedetect le 11/12/2026). Montées de 8 dB ; leur crête
 * n'a que 4 dB de marge, un compresseur rattrape le reste au lieu de saturer.
 */
export const isVoice = (role: string) => /^sp_\d+$/.test(role);
export const VOICE_GAIN_DB = 8;

export type Role = string;

interface Playing {
  /** Morceau joué : le rôle, ou le morceau choisi pour lui (« bgm_017 »). */
  key: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

type Listener = () => void;

/** Morceau qui vient de commencer, pour l'annoncer à l'écran. */
export interface NowPlaying {
  key: string;
  title: string;
  /** Change à chaque départ, même du même morceau. */
  serial: number;
}

export function readMuted(store: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return store?.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export class Music {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Bus de la musique seule : baissé pendant le jugement, sans toucher aux bruitages. */
  private bus: GainNode | null = null;
  /** Chaîne des répliques : gain puis compresseur, vers le volume général. */
  private voices: GainNode | null = null;
  private ducked = false;
  private wantedSounds = new Set<string>();
  private tracks = new Map<Role, MusicTrack & { url: string }>();
  private sounds = new Map<string, string>();
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private playing: Playing | null = null;
  private wanted: Role | null = null;
  /** Morceau choisi par rôle (salle de musique), retenu d'une visite à l'autre. */
  private choices = new Map<Role, string>();
  private titles = new Map<string, string>();
  nowPlaying: NowPlaying | null = null;
  private listeners = new Set<Listener>();
  unlocked = false;
  muted = readMuted(storage());
  volume = readVolume(storage());

  /** Le navigateur sait-il jouer de la musique ? (sinon tout est sans effet) */
  readonly supported = typeof window !== 'undefined' && 'AudioContext' in window;

  setTracks(tracks: Record<Role, MusicTrack> | undefined, base: string) {
    this.tracks.clear();
    for (const [role, t] of Object.entries(tracks ?? {})) {
      this.tracks.set(role, { ...t, url: base + t.src });
    }
    void this.sync();
  }

  /** Titres des morceaux (salle de musique), pour les annoncer quand ils commencent. */
  setTitles(titles: Record<string, string> | undefined) {
    this.titles = new Map(Object.entries(titles ?? {}));
  }

  /** Morceau choisi pour un rôle (null : celui du jeu). */
  choice(role: Role): string | null {
    if (!this.choices.has(role)) {
      let saved: string | null = null;
      try {
        saved = storage()?.getItem(choiceKey(role)) ?? null;
      } catch {
        // stockage refusé : celui du jeu
      }
      if (saved) this.choices.set(role, saved);
    }
    return this.choices.get(role) ?? null;
  }

  setChoice(role: Role, key: string | null) {
    if (key) this.choices.set(role, key);
    else this.choices.delete(role);
    try {
      if (key) storage()?.setItem(choiceKey(role), key);
      else storage()?.removeItem(choiceKey(role));
    } catch {
      // stockage refusé : le choix vaut pour la visite
    }
    void this.sync();
    this.emit();
  }

  /** Morceau à jouer pour un rôle : le choix du joueur s'il existe encore, sinon le rôle. */
  private resolve(role: Role): string {
    const chosen = this.choice(role);
    return chosen && this.tracks.has(chosen) ? chosen : role;
  }

  /** Bruitages par rôle (« submit », « back »…). */
  setSounds(sounds: Record<string, MusicTrack> | undefined, base: string) {
    this.sounds.clear();
    for (const [role, t] of Object.entries(sounds ?? {})) this.sounds.set(role, base + t.src);
    this.preloadSounds();
  }

  /** Bruitages à charger dès que le son est permis (les autres : au premier usage). */
  preload(roles: Iterable<string>) {
    for (const r of roles) this.wantedSounds.add(r);
    this.preloadSounds();
  }

  private preloadSounds() {
    if (!this.ctx) return;
    for (const role of this.wantedSounds) {
      const url = this.sounds.get(role);
      if (url) this.load(url).catch(() => undefined);
    }
  }

  /** Baisse la musique jusqu'au silence en `ms` (le jeu le fait pendant le jugement). */
  duck(ms: number) {
    this.ducked = true;
    this.rampBus(0, ms);
  }

  /** Rend la musique, en fondu. */
  unduck(ms = FADE_S * 1000) {
    if (!this.ducked) return;
    this.ducked = false;
    this.rampBus(1, ms);
  }

  private rampBus(to: number, ms: number) {
    const ctx = this.ctx;
    const bus = this.bus;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(to, now + Math.max(0.01, ms / 1000));
  }

  /**
   * Joue un bruitage une fois, au volume du curseur. Sans effet avant le premier geste,
   * en muet, ou si le rôle n'existe pas : un jeu sans bruitages reste jouable.
   */
  play(role: string) {
    const url = this.sounds.get(role);
    const ctx = this.ctx;
    const master = this.master;
    if (!url || !ctx || !master || this.muted) return;
    this.load(url)
      .then((buffer) => {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(isVoice(role) && this.voices ? this.voices : master);
        source.start();
      })
      .catch(() => undefined);
  }

  /** Piste souhaitée pour l'écran courant (null : silence). */
  want(role: Role | null) {
    this.wanted = role;
    void this.sync();
  }

  /** Premier geste du visiteur : le son devient possible. */
  unlock() {
    if (this.unlocked || !this.supported) return;
    this.unlocked = true;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.level();
    this.master.connect(this.ctx.destination);
    this.bus = this.ctx.createGain();
    this.bus.gain.value = this.ducked ? 0 : 1;
    this.bus.connect(this.master);
    this.voices = this.ctx.createGain();
    this.voices.gain.value = 10 ** (VOICE_GAIN_DB / 20);
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 3;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.1;
    this.voices.connect(limiter);
    limiter.connect(this.master);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.preloadSounds();
    void this.sync();
    this.emit();
  }

  private level() {
    return this.muted ? 0 : gainFor(this.volume);
  }

  /** Volume (position du curseur, 0 à 1), retenu d'une visite à l'autre. */
  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume));
    try {
      storage()?.setItem(VOLUME_KEY, String(this.volume));
    } catch {
      // stockage refusé : le choix vaut pour la visite
    }
    // Monter le volume d'un son coupé le rallume.
    if (this.muted && this.volume > 0) this.toggleMute();
    else this.applyLevel();
    this.emit();
  }

  private applyLevel() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.level(), now, 0.05);
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      storage()?.setItem(MUTED_KEY, this.muted ? '1' : '0');
    } catch {
      // stockage refusé : le choix vaut pour la visite
    }
    if (this.ctx && this.master) {
      this.applyLevel();
      // Muet : le contexte s'arrête (plus aucun calcul audio) ; sinon il reprend.
      if (this.muted) setTimeout(() => this.muted && void this.ctx?.suspend(), 400);
      else void this.ctx.resume();
    }
    this.emit();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private onVisibility = () => {
    if (!this.ctx) return;
    if (document.hidden) void this.ctx.suspend();
    else if (!this.muted) void this.ctx.resume();
  };

  private load(url: string): Promise<AudioBuffer> {
    let p = this.buffers.get(url);
    if (!p) {
      const ctx = this.ctx;
      if (!ctx) return Promise.reject(new Error('audio verrouillé'));
      p = fetch(url)
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status} ${url}`);
          return r.arrayBuffer();
        })
        .then((data) => ctx.decodeAudioData(data));
      this.buffers.set(url, p);
      p.catch(() => this.buffers.delete(url));
    }
    return p;
  }

  private async sync() {
    const ctx = this.ctx;
    const bus = this.bus;
    if (!ctx || !bus) return;
    const role = this.wanted;
    const key = role === null ? null : this.resolve(role);
    if (this.playing?.key === key || (this.playing === null && key === null)) return;
    const track = key === null ? undefined : this.tracks.get(key);
    this.fadeOut();
    if (!track || key === null) return;
    let buffer: AudioBuffer;
    try {
      buffer = await this.load(track.url);
    } catch {
      return; // musique absente : le site reste jouable
    }
    // Le visiteur a pu changer d'écran pendant le chargement.
    if (this.wanted !== role || role === null || this.resolve(role) !== key) return;
    if (this.playing?.key === key) return;
    if (!this.muted && ctx.state === 'suspended' && !document.hidden) await ctx.resume();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = track.loopStart ?? 0;
    source.loopEnd = track.loopEnd ?? buffer.duration;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE_S);
    source.connect(gain).connect(bus);
    source.start();
    this.playing = { key, source, gain };
    // Annonce du morceau (titre de la salle de musique ; celui du jeu pour un rôle).
    const title = this.titles.get(key) ?? this.titles.get(track.src.match(/bgm_\d+/)?.[0] ?? '');
    if (title) {
      this.nowPlaying = { key, title, serial: (this.nowPlaying?.serial ?? 0) + 1 };
      this.emit();
    }
  }

  private fadeOut() {
    const old = this.playing;
    const ctx = this.ctx;
    if (!old || !ctx) return;
    this.playing = null;
    const now = ctx.currentTime;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + FADE_S);
    old.source.stop(now + FADE_S + 0.05);
  }
}

export const music = new Music();
