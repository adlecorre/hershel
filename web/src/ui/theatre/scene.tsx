import type { ComponentChildren } from 'preact';
import { assetRef, type AssetRef, type Catalog } from '../../core/data.ts';
import { hrefFor, type Route } from '../../core/router.ts';
import { music } from '../../core/music.ts';
import { Logo } from './logo.tsx';
import { ProgressBoard } from './progress-board.tsx';
import { journal, useSolved } from '../../core/progress.ts';
import { numberLabel } from '../../core/data.ts';
import licenseUrl from '../../assets/fonts/professor-layton/license.txt?url';
import readmeUrl from '../../assets/fonts/professor-layton/readme.txt?url';

/** Plans de la scène : position de la caméra (en largeurs / hauteurs d'écran). */
const SHOTS = { home: [0, 0], games: [1, 0], credits: [-1, 0] } as const;
type Shot = keyof typeof SHOTS;

/**
 * Icône découpée dans un bouton du jeu (deux états empilés : on garde celui du haut).
 * Planches françaises, mesurées : le chapeau occupe les colonnes 12 à 43 et le « D » de
 * « Débuter » commence en 44 ; le parchemin, 5 à 34, et le « C » commence en 35. On
 * s'arrête une colonne avant : agrandie avec lissage, la planche mélange le pixel voisin,
 * et le bord de la lettre faisait un trait sombre à droite de l'icône.
 */
const ICONS = {
  hat: { role: 'startButton', x: 12, w: 31 },
  scroll: { role: 'continueButton', x: 5, w: 29 },
} as const;

function GameIcon({ catalog, icon }: { catalog: Catalog; icon: keyof typeof ICONS }) {
  const { role, x, w } = ICONS[icon];
  const ref: AssetRef | undefined = assetRef(catalog, catalog.game.ui?.[role]);
  if (!ref?.width || !ref.height) return null;
  const h = ref.height / 2;
  return (
    <span
      class="puppet-button__icon"
      aria-hidden="true"
      style={{
        aspectRatio: `${w} / ${h}`,
        backgroundImage: `url(${ref.src})`,
        backgroundSize: `${(ref.width / w) * 100}% ${(ref.height / h) * 100}%`,
        backgroundPosition: `${(x / (ref.width - w)) * 100}% 0%`,
      }}
    />
  );
}

/** Élément suspendu par deux fils (logo, affiches) : il tangue doucement. */
function Hanging({
  children,
  class: className,
  sway = 0,
}: {
  children: ComponentChildren;
  class?: string;
  sway?: number;
}) {
  return (
    <div class={`hang${className ? ` ${className}` : ''}`} style={{ '--sway-seed': sway }}>
      <span class="hang__string hang__string--left" aria-hidden="true" />
      <span class="hang__string hang__string--right" aria-hidden="true" />
      {children}
    </div>
  );
}

/** Planche de bois qui flotte doucement, comme le logo. */
function PuppetButton({
  href,
  children,
  onClick,
  sway = 0,
  small = false,
}: {
  href: string;
  children: ComponentChildren;
  onClick?: () => void;
  sway?: number;
  /** Bouton secondaire, plus petit (Crédits). */
  small?: boolean;
}) {
  return (
    <a
      class={`puppet-button${small ? ' puppet-button--small' : ''}`}
      href={href}
      onClick={onClick}
      style={{ '--sway-seed': sway }}
    >
      <span class="puppet-button__plank">{children}</span>
    </a>
  );
}

const GAMES = [
  { id: 'curious-village', title: 'Professeur Layton et l’Étrange Village', playable: true },
  { id: 'diabolical-box', title: 'Professeur Layton et la Boîte de Pandore', playable: false },
  { id: 'unwound-future', title: 'Professeur Layton et le Destin perdu', playable: false },
] as const;

export function Scene({
  catalog,
  route,
  onHover,
}: {
  catalog: Catalog | undefined;
  route: Route;
  onHover: (game: string | null) => void;
}) {
  const shot: Shot = route.name === 'games' || route.name === 'credits' ? route.name : 'home';
  const [cx, cy] = SHOTS[shot];
  const logo = catalog && assetRef(catalog, catalog.game.ui?.logo);
  const poster = catalog && assetRef(catalog, catalog.game.ui?.poster);
  const hat = catalog && assetRef(catalog, catalog.game.ui?.hat);
  // Abonné à la progression : le panneau et Continuer suivent la dernière énigme ouverte.
  const solved = useSolved(catalog?.game.game.id ?? '');
  const lastId = catalog && journal(catalog.game.game.id).last;
  const last = catalog?.game.puzzles.find((p) => p.id === lastId);
  const set = (name: Shot) => ({
    class: `set set--${name}`,
    style: { left: `${SHOTS[name][0] * 100}%`, top: `${SHOTS[name][1] * 100}%` },
    inert: shot !== name,
    'aria-hidden': shot !== name,
  });

  return (
    <div class="scene">
      <div class="world" style={{ transform: `translate(${-cx * 100}%, ${-cy * 100}%)` }}>
        <section {...set('home')} aria-label="Accueil">
          {/* Le logo flotte, libre : ni fil ni tige. */}
          <h1 class="home__title">
            <Logo hat={hat?.src} />
          </h1>
          <div class="home__body">
            {catalog && <ProgressBoard catalog={catalog} />}
            <nav class="home__menu" aria-label="Menu principal">
              <PuppetButton href={hrefFor.games()} onClick={() => music.unlock()} sway={1}>
                {catalog && <GameIcon catalog={catalog} icon="hat" />}
                Jouer
              </PuppetButton>
              {/* Comme le bouton « Continuer » du jeu (son icône de parchemin). */}
              {last && (
                <PuppetButton
                  href={hrefFor.puzzle(last.id)}
                  onClick={() => music.unlock()}
                  sway={3}
                >
                  {catalog && <GameIcon catalog={catalog} icon="scroll" />}
                  <span class="puppet-button__text">
                    Continuer
                    <small class="puppet-button__sub">Énigme {numberLabel(last)}</small>
                  </span>
                </PuppetButton>
              )}
              <PuppetButton href={hrefFor.credits()} onClick={() => music.unlock()} sway={2} small>
                Crédits
              </PuppetButton>
            </nav>
          </div>
        </section>

        <section {...set('games')} aria-label="Choix du jeu">
          <h2 class="set__title set__title--script">Choisissez une aventure</h2>
          {/* Les affiches flottent, sans fil (comme le logo). Le jeu 1 en grand ; les deux
              autres, annoncés, à côté. */}
          <div class="games">
            {GAMES.filter((g) => g.playable).map((g) => (
              <div key={g.id} class="games__main float" style={{ '--sway-seed': 3 }}>
                <a
                  class="game-card"
                  href={hrefFor.list()}
                  onMouseEnter={() => onHover(g.id)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(g.id)}
                  onBlur={() => onHover(null)}
                >
                  {poster && (
                    <img class="game-card__poster" src={poster.src} alt="" loading="lazy" />
                  )}
                  {logo ? (
                    // Recadré au-dessus du badge « HD pour mobile » (lignes 197 et suivantes).
                    <span class="game-card__logo">
                      <img src={logo.src} alt={g.title} />
                    </span>
                  ) : (
                    <span class="game-card__name">{g.title}</span>
                  )}
                  {catalog && (
                    <span class="game-card__meta">
                      {solved.size} / {catalog.game.puzzles.length} énigmes résolues
                    </span>
                  )}
                </a>
              </div>
            ))}
            <ul class="games__soon">
              {GAMES.filter((g) => !g.playable).map((g, i) => (
                <li key={g.id} class="float" style={{ '--sway-seed': i + 4 }}>
                  <div class="game-card game-card--soon" aria-disabled="true">
                    <span class="game-card__soon">Bientôt</span>
                    <span class="game-card__name">{g.title}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div class="set__back">
            <PuppetButton href={hrefFor.home()} sway={6}>
              ← Retour
            </PuppetButton>
          </div>
        </section>

        <section {...set('credits')} aria-label="Crédits">
          <Hanging class="hang--scroll" sway={7}>
            <div class="scroll-panel">
              <h2>Crédits</h2>
              <p>
                <strong>Hershel</strong> : projet personnel et éducatif, sans but commercial.
              </p>
              <p>
                Énigmes, images et musique : <em>Professeur Layton et l’Étrange Village</em> ©
                Level-5. Musique composée par Tomohito Nishiura.
              </p>
              <p>
                Police « Professor Layton » par innards333, d’après « Prof. Layton » d’ocheung, sous
                licence <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> (
                <a href={licenseUrl}>licence</a>, <a href={readmeUrl}>notice</a>).
              </p>
              <p>
                Logo : <a href="https://github.com/googlefonts/pinyon-script">Pinyon Script</a> de
                Nicole Fally, sous licence{' '}
                <a href="https://openfontlicense.org/">SIL Open Font License 1.1</a> ; chapeau
                repris du jeu.
              </p>
              <p>
                Texte courant : <a href="https://github.com/huertatipografica/Alegreya">Alegreya</a>{' '}
                de Juan Pablo del Peral (Huerta Tipográfica), sous licence{' '}
                <a href="https://openfontlicense.org/">SIL Open Font License 1.1</a>.
              </p>
              <p>
                Icônes : <a href="https://fontawesome.com/">Font Awesome Free</a> (CC BY 4.0).
              </p>
              <p>
                Code :{' '}
                <a href="https://github.com/adlecorre/hershel">github.com/adlecorre/hershel</a>
              </p>
            </div>
          </Hanging>
          <div class="set__back">
            <PuppetButton href={hrefFor.home()} sway={8}>
              ← Retour
            </PuppetButton>
          </div>
        </section>
      </div>
    </div>
  );
}
