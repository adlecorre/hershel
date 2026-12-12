import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { RichText } from '../core/rich-text.tsx';
import { useCount } from './picarats.tsx';
import { revealTimes, shownAt, TYPE_SOUND_MS } from './typing.ts';

/** Sortie : le contenu s'efface dans le noir (même durée en CSS). */
export const INTRO_OUT_MS = 450;
/** Puis le noir se lève sur l'énigme (même durée en CSS). */
export const INTRO_REVEAL_MS = 550;
/** La voix part un peu après l'arrivée de l'écran (demandé à l'écoute, 11/12/2026). */
export const INTRO_VOICE_DELAY_MS = 400;
/** Retour après un échec : la valeur descend une fois l'écran arrivé (même moment en CSS). */
export const DROP_DELAY_MS = 1100;
export const DROP_MS = 700;

interface Props {
  /** « 001 » : numéro affiché par le jeu. */
  number: string;
  title: string;
  /**
   * Valeur en picarats : actuelle (elle baisse après un échec dans le jeu) sur maximale.
   * Absente ou nulle (énigmes bonus) : pas de valeur.
   */
  value?: number | undefined;
  max?: number | undefined;
  /** Retour après un échec : la valeur d'avant, qui descend jusqu'à `value`. */
  from?: number | undefined;
  /** Énigme bonus : « Bonus » à la place de la valeur, qu'elle n'a pas. */
  bonus?: boolean | undefined;
  /** Silhouette du village (découpée de la carte du jugement), en masque. */
  sky?: string | undefined;
  /** Chapeau de Layton du jeu (découpé du fond des picarats), en masque. */
  emblem?: string | undefined;
  /** Le noir commence à se lever : l'énigme derrière peut commencer son énoncé. */
  onOpen: () => void;
  /** Le voile est parti. */
  onGone: () => void;
}

type Step = 'card' | 'out' | 'reveal';

/**
 * Écran d'ouverture d'une énigme, comme dans le jeu (`QuestionIntroObject`) : sortie du
 * noir avec la voix du jeu, numéro, titre et valeur ; un clic (ou Entrée) éteint l'écran,
 * puis le noir se lève sur l'énigme.
 */
export function PuzzleIntro({
  number,
  title,
  value,
  max,
  from,
  bonus,
  sky,
  emblem,
  onOpen,
  onGone,
}: Props) {
  const [step, setStep] = useState<Step>('card');
  const timers = useRef<number[]>([]);
  const screen = useRef<HTMLDivElement>(null);
  const shown = value ?? max ?? 0;
  const dropping = from !== undefined && from > shown;
  const score = useCount(dropping ? from : shown, shown, true, DROP_DELAY_MS, DROP_MS);

  useEffect(() => {
    // Le jeu se tait pendant l'écran : seule la voix.
    music.duck(300);
    const list = timers.current;
    list.push(window.setTimeout(() => music.play('intro'), INTRO_VOICE_DELAY_MS));
    screen.current?.focus();
    return () => {
      for (const t of list) clearTimeout(t);
      music.unduck();
    };
  }, []);

  const leave = () => {
    if (step !== 'card') return;
    setStep('out');
    timers.current.push(
      window.setTimeout(() => {
        setStep('reveal');
        music.unduck();
        onOpen();
      }, INTRO_OUT_MS),
      window.setTimeout(onGone, INTRO_OUT_MS + INTRO_REVEAL_MS),
    );
  };

  return (
    // Pas de bouton visible : tout l'écran se touche ; au clavier, Entrée ou Espace.
    <div
      ref={screen}
      class={`puzzle-intro puzzle-intro--${step}`}
      role="button"
      tabIndex={0}
      aria-label="Commencer"
      onClick={leave}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          leave();
        }
      }}
    >
      <div
        class="puzzle-intro__card"
        style={{
          ...(sky ? { '--intro-sky': `url("${sky}")` } : {}),
          ...(emblem ? { '--intro-emblem': `url("${emblem}")` } : {}),
        }}
      >
        {sky && <div class="puzzle-intro__sky" aria-hidden="true" />}
        {emblem && <div class="puzzle-intro__emblem" aria-hidden="true" />}
        <p class="puzzle-intro__label">Énigme</p>
        <p class="puzzle-intro__number">{number}</p>
        <h2 class="puzzle-intro__title">{title}</h2>
        {max ? (
          <p class="puzzle-intro__value" aria-label={`Valeur : ${shown} picarats sur ${max}`}>
            {dropping && (
              <span class="puzzle-intro__drop" aria-hidden="true">
                −{from - shown}
              </span>
            )}
            <span class="puzzle-intro__score" aria-hidden="true">
              {score}
              <span class="puzzle-intro__max">
                <span class="puzzle-intro__slash">/</span>
                {max}
              </span>
            </span>
            <span class="puzzle-intro__unit" aria-hidden="true">
              picarats
            </span>
          </p>
        ) : bonus ? (
          <p class="puzzle-intro__value puzzle-intro__value--bonus">
            <span class="puzzle-intro__unit">Bonus</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface TypedProps {
  text: string;
  /** Pas encore commencé (écran d'ouverture) : rien d'écrit. */
  waiting: boolean;
  /** En cours d'écriture ; faux : le texte entier. */
  running: boolean;
}

/** L'énoncé qui s'écrit sous les yeux du joueur, comme dans le jeu. */
export function TypedText({ text, waiting, running }: TypedProps) {
  const times = useMemo(() => revealTimes(text), [text]);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let frame = 0;
    let written = 0;
    let lastSound = -Infinity;
    const tick = (now: number) => {
      const n = shownAt(times, now - start);
      // Le bruit de plume du jeu, tant que des lettres s'ajoutent.
      if (n > written && now - lastSound >= TYPE_SOUND_MS) {
        music.play('type');
        lastSound = now;
      }
      written = n;
      setCount(n);
      if (n < times.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, times]);
  return <RichText text={text} initial shown={waiting ? 0 : running ? count : undefined} />;
}

interface TouchProps {
  /** Image « TOUCHEZ! » du jeu (traduite) ; sans elle, le mot en texte. */
  src?: string | undefined;
}

/** « TOUCHEZ! » qui clignote sur le plateau tant que l'énigme n'a pas commencé. */
export function TouchPrompt({ src }: TouchProps) {
  return (
    <div class="touch-prompt" aria-hidden="true">
      {src ? <img src={src} alt="" /> : <span>TOUCHEZ !</span>}
    </div>
  );
}
