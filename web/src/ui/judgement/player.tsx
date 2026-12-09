import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { music } from '../../core/music.ts';
import type { JudgementSequence } from '../../core/schema.gen.ts';
import { JUDGEMENT_SPEED, timeline } from './timeline.ts';

/** Les images de la séquence, décodées une fois (partagé entre écrans). */
const decoded = new Map<string, Promise<void>>();
export function decodeImage(src: string): Promise<void> {
  let p = decoded.get(src);
  if (!p) {
    const img = new Image();
    img.src = src;
    p = img.decode().catch(() => undefined);
    decoded.set(src, p);
  }
  return p;
}

interface Props {
  catalog: Catalog;
  seq: JudgementSequence;
  /** Texte de la carte pour les lecteurs d'écran (CORRECT / INCORRECT). */
  label: string;
  speed?: number;
  /** Change pour rejouer (page de test). */
  run?: number;
  /** Appelé quand la carte apparaît. */
  onCard?: () => void;
}

/**
 * Séquence de jugement du jeu : plans qui surgissent du noir, pose finale, puis la carte
 * et une réplique du personnage. Sons et durées viennent des données (docs/judgement.md).
 * Une minuterie par image ; rien ne tourne une fois la carte affichée.
 */
export function JudgementPlayer({
  catalog,
  seq,
  label,
  speed = JUDGEMENT_SPEED,
  run = 0,
  onCard,
}: Props) {
  const steps = useMemo(() => timeline(seq, speed), [seq, speed]);
  const urls = useMemo(
    () => steps.map((s) => (s.frame ? (assetRef(catalog, s.frame)?.src ?? '') : '')),
    [steps, catalog],
  );
  // Lu au moment voulu : un nouveau rappel ne relance pas la séquence.
  const cardRef = useRef(onCard);
  cardRef.current = onCard;
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(-1);

  // Toutes les images décodées avant de jouer : sinon les premières sautent.
  useEffect(() => {
    let alive = true;
    setReady(false);
    setIndex(-1);
    Promise.all(urls.filter(Boolean).map(decodeImage)).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [urls]);

  useEffect(() => {
    if (!ready) return;
    const timers: number[] = [];
    if (seq.start) music.play(seq.start);
    // Tout le temps du jeu suit la même vitesse : la musique s'éteint avec l'animation.
    music.duck((seq.musicFade ?? 0) / speed);
    let i = 0;
    const next = () => {
      setIndex(i);
      const step = steps[i];
      if (!step) return;
      if (step.sound) music.play(step.sound);
      if (step.card) {
        cardRef.current?.();
        const voices = seq.voices ?? [];
        const voice = voices[Math.floor(Math.random() * voices.length)];
        if (voice)
          timers.push(window.setTimeout(() => music.play(voice), (seq.voiceDelay ?? 0) / speed));
        return;
      }
      i += 1;
      timers.push(window.setTimeout(next, step.ms));
    };
    next();
    return () => {
      for (const t of timers) clearTimeout(t);
      music.unduck();
    };
  }, [ready, run, steps, seq, speed]);

  const step = steps[index];
  return (
    <div class="judgement" aria-live="polite">
      {step?.frame && (
        <img
          key={step.card ? 'card' : `f${index}`}
          class={step.card ? 'judgement__card' : 'judgement__frame'}
          src={urls[index]}
          alt={step.card ? label : ''}
          style={step.fadeIn ? { animationDuration: `${step.fadeIn}ms` } : undefined}
          data-fade={step.fadeIn ? '' : undefined}
        />
      )}
    </div>
  );
}
