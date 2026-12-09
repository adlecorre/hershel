import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assetRef, type Catalog } from '../../core/data.ts';
import { music } from '../../core/music.ts';
import type { JudgementSequence } from '../../core/schema.gen.ts';
import { EndScene } from './end-scene.tsx';
import { framesOf, JUDGEMENT_SPEED, timeline } from './timeline.ts';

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
  outcome: 'correct' | 'wrong';
  speed?: number;
  /** Change pour rejouer (page de test). */
  run?: number;
  /** Attente avant la première image (fondu au noir de l'écran appelant), en ms. */
  lead?: number;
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
  outcome,
  speed = JUDGEMENT_SPEED,
  run = 0,
  lead = 0,
  onCard,
}: Props) {
  const steps = useMemo(() => timeline(seq, speed), [seq, speed]);
  const urls = useMemo(
    () => steps.map((s) => (s.frame ? (assetRef(catalog, s.frame)?.src ?? '') : '')),
    [steps, catalog],
  );
  // À décoder avant de jouer : les images et la carte (découpée ou entière).
  const all = useMemo(
    () => framesOf(seq).map((name) => assetRef(catalog, name)?.src ?? ''),
    [seq, catalog],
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
    Promise.all(all.filter(Boolean).map(decodeImage)).then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [all]);

  useEffect(() => {
    if (!ready) return;
    const timers: number[] = [];
    // Tout le temps du jeu suit la même vitesse : la musique s'éteint avec l'animation.
    music.duck(lead + (seq.musicFade ?? 0) / speed);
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
    timers.push(
      window.setTimeout(() => {
        if (seq.start) music.play(seq.start);
        next();
      }, lead),
    );
    return () => {
      for (const t of timers) clearTimeout(t);
      music.unduck();
    };
  }, [ready, run, steps, seq, speed, lead]);

  const step = steps[index];
  // Dans un même plan, l'image précédente reste dessous : la suivante s'y fond (plus doux
  // qu'une coupe sèche entre trois images d'un zoom).
  const prev = index > 0 && step && !step.fadeIn && !step.card ? steps[index - 1] : undefined;
  const xfade = step ? Math.min(90, Math.round(step.ms * 0.6)) : 0;
  return (
    <div class="judgement" aria-live="polite">
      {prev?.frame && (
        <img key={`f${index - 1}`} class="judgement__frame" src={urls[index - 1]} alt="" />
      )}
      {step?.card && <EndScene catalog={catalog} seq={seq} label={label} outcome={outcome} enter />}
      {step?.frame && !step.card && (
        <img
          key={`f${index}`}
          class="judgement__frame"
          src={urls[index]}
          alt=""
          style={
            step.fadeIn
              ? { animationDuration: `${step.fadeIn}ms` }
              : prev
                ? { animationDuration: `${xfade}ms` }
                : undefined
          }
          data-fade={step.fadeIn ? '' : undefined}
          data-xfade={prev ? '' : undefined}
        />
      )}
    </div>
  );
}
