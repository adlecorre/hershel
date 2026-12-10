import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { music } from '../core/music.ts';
import { RichText } from '../core/rich-text.tsx';
import { revealTimes, shownAt, TYPE_SOUND_MS } from './typing.ts';

/** Sortie : le contenu s'efface dans le noir (même durée en CSS). */
export const INTRO_OUT_MS = 450;
/** Puis le noir se lève sur l'énigme (même durée en CSS). */
export const INTRO_REVEAL_MS = 550;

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
  /** Silhouette du village (découpée de la carte du jugement), en masque. */
  sky?: string | undefined;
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
export function PuzzleIntro({ number, title, value, max, sky, onOpen, onGone }: Props) {
  const [step, setStep] = useState<Step>('card');
  const timers = useRef<number[]>([]);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Le jeu se tait pendant l'écran : seule la voix.
    music.duck(300);
    music.play('intro');
    button.current?.focus();
    const list = timers.current;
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
    <div class={`puzzle-intro puzzle-intro--${step}`} onClick={leave}>
      <div class="puzzle-intro__card" style={sky ? { '--intro-sky': `url("${sky}")` } : undefined}>
        {sky && <div class="puzzle-intro__sky" aria-hidden="true" />}
        <HatEmblem />
        <p class="puzzle-intro__label">Énigme</p>
        <p class="puzzle-intro__number">{number}</p>
        <h2 class="puzzle-intro__title">{title}</h2>
        {max ? (
          <p
            class="puzzle-intro__value"
            aria-label={`Valeur : ${value ?? max} picarats sur ${max}`}
          >
            <span class="puzzle-intro__score" aria-hidden="true">
              {value ?? max}
              <span class="puzzle-intro__slash">/</span>
              {max}
            </span>
            <span class="puzzle-intro__unit" aria-hidden="true">
              picarats
            </span>
          </p>
        ) : null}
        {/* Le clic n'importe où suffit ; le bouton sert au clavier et le dit. */}
        <button ref={button} type="button" class="puzzle-intro__go">
          Commencer
        </button>
      </div>
    </div>
  );
}

/**
 * Chapeau de Layton dans un cercle, en filigrane : l'emblème du fond des picarats du jeu
 * (bg/picarat_bg.png), redessiné en vecteur, car sur l'image du jeu le texte le recouvre.
 */
function HatEmblem() {
  return (
    <svg class="puzzle-intro__emblem" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" stroke-width="9" />
      <path
        fill="currentColor"
        d="M66 36 Q102 28 138 36 Q134 80 128 122 Q100 128 76 122 Q70 80 66 36 Z M40 134 Q48 118 76 120 Q100 126 128 120 Q156 114 166 124 Q160 146 122 150 Q100 152 80 150 Q46 148 40 134 Z"
      />
      <path class="puzzle-intro__band" d="M77 108 Q102 114 128 108" fill="none" stroke-width="6" />
    </svg>
  );
}

interface TypedProps {
  text: string;
  /** Pas encore commencé (écran d'ouverture) : rien d'écrit. */
  waiting: boolean;
  /** En cours d'écriture ; faux : le texte entier. */
  running: boolean;
  onDone: () => void;
}

/** L'énoncé qui s'écrit sous les yeux du joueur, comme dans le jeu. */
export function TypedText({ text, waiting, running, onDone }: TypedProps) {
  const times = useMemo(() => revealTimes(text), [text]);
  const [count, setCount] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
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
      if (n >= times.length) done.current();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, times]);
  return <RichText text={text} shown={waiting ? 0 : running ? count : undefined} />;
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
