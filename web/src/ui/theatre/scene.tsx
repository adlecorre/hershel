import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { assetRef, type AssetRef, type Catalog } from '../../core/data.ts';
import { hrefFor, type Route } from '../../core/router.ts';
import { music } from '../../core/music.ts';
import { Logo } from './logo.tsx';
import { ProgressBoard } from './progress-board.tsx';
import { continueId, journal, useSolved } from '../../core/progress.ts';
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

/** Planche de bois, immobile ; elle se soulève au survol. */
function PuppetButton({
  href,
  children,
  onClick,
  small = false,
}: {
  href: string;
  children: ComponentChildren;
  onClick?: () => void;
  /** Bouton secondaire, plus petit (Crédits). */
  small?: boolean;
}) {
  return (
    <a class={`puppet-button${small ? ' puppet-button--small' : ''}`} href={href} onClick={onClick}>
      <span class="puppet-button__plank">{children}</span>
    </a>
  );
}

const GAMES = [
  { id: 'curious-village', title: 'Professeur Layton et l’Étrange Village', playable: true },
  { id: 'diabolical-box', title: 'Professeur Layton et la Boîte de Pandore', playable: false },
  { id: 'unwound-future', title: 'Professeur Layton et le Destin perdu', playable: false },
] as const;

/**
 * Logo d'un jeu fourni à la main (extras/logos, hors APK, jamais commité) ; s'il manque,
 * `fallback` (logo de l'APK ou titre en texte).
 */
function ExtraLogo({
  game,
  title,
  fallback,
}: {
  game: string;
  title: string;
  fallback: ComponentChildren;
}) {
  const [missing, setMissing] = useState(false);
  if (missing) return <>{fallback}</>;
  return (
    <img
      class="game-card__extra-logo"
      src={`${import.meta.env.BASE_URL}extras/logos/${game}.webp`}
      alt={title}
      onError={() => setMissing(true)}
    />
  );
}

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
  // Crédits : pas de travelling de la caméra, ni à l'aller ni au retour ;
  // le programme est là d'emblée.
  const prevShot = useRef(shot);
  const instant = shot === 'credits' || prevShot.current === 'credits';
  useEffect(() => {
    prevShot.current = shot;
  }, [shot]);
  const logo = catalog && assetRef(catalog, catalog.game.ui?.logo);
  const poster = catalog && assetRef(catalog, catalog.game.ui?.poster);
  // Abonné à la progression : Continuer reprend la dernière énigme ouverte, ou la suivante
  // non résolue si elle l'est déjà.
  const solved = useSolved(catalog?.game.game.id ?? '');
  const lastId =
    catalog && continueId(catalog.game.puzzles, journal(catalog.game.game.id).last, solved);
  const last = catalog?.game.puzzles.find((p) => p.id === lastId);
  const set = (name: Shot) => ({
    class: `set set--${name}`,
    style: { left: `${SHOTS[name][0] * 100}%`, top: `${SHOTS[name][1] * 100}%` },
    inert: shot !== name,
    'aria-hidden': shot !== name,
  });

  return (
    <div class="scene">
      <div
        class={`world${instant ? ' world--instant' : ''}`}
        style={{ transform: `translate(${-cx * 100}%, ${-cy * 100}%)` }}
      >
        <section {...set('home')} aria-label="Accueil">
          <h1 class="home__title">
            <Logo emblem={catalog && assetRef(catalog, catalog.game.ui?.emblem)?.src} />
          </h1>
          <div class="home__body">
            {catalog && <ProgressBoard catalog={catalog} />}
            <nav class="home__menu" aria-label="Menu principal">
              <PuppetButton href={hrefFor.games()} onClick={() => music.unlock()}>
                {catalog && <GameIcon catalog={catalog} icon="hat" />}
                Jouer
              </PuppetButton>
              {/* Comme le bouton « Continuer » du jeu (son icône de parchemin). */}
              {last && (
                <PuppetButton href={hrefFor.puzzle(last.id)} onClick={() => music.unlock()}>
                  {catalog && <GameIcon catalog={catalog} icon="scroll" />}
                  <span class="puppet-button__text">
                    Continuer
                    <small class="puppet-button__sub">Énigme {numberLabel(last)}</small>
                  </span>
                </PuppetButton>
              )}
              <PuppetButton href={hrefFor.credits()} onClick={() => music.unlock()} small>
                Crédits
              </PuppetButton>
            </nav>
          </div>
          <p class="home__version">v{__APP_VERSION__}</p>
        </section>

        <section {...set('games')} aria-label="Choix du jeu">
          {/* Comme sur les pages : un lien discret, pas un panneau. */}
          <a class="app__home set__home" href={hrefFor.home()}>
            ← Accueil
          </a>
          <h2 class="set__title set__title--logo">Choisissez une aventure</h2>
          {/* Affiches immobiles, sans fil. Le jeu 1 en grand ; les deux
              autres, annoncés, à côté. */}
          <div class="games">
            {GAMES.filter((g) => g.playable).map((g) => (
              <div key={g.id} class="games__main">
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
                  <ExtraLogo
                    game={g.id}
                    title={g.title}
                    fallback={
                      logo ? (
                        // Recadré au-dessus du badge « HD pour mobile » (lignes 197 et suivantes).
                        <span class="game-card__logo">
                          <img src={logo.src} alt={g.title} />
                        </span>
                      ) : (
                        <span class="game-card__name">{g.title}</span>
                      )
                    }
                  />
                  {catalog && (
                    <span class="game-card__meta">
                      {solved.size} / {catalog.game.puzzles.length} énigmes résolues
                    </span>
                  )}
                </a>
              </div>
            ))}
            <ul class="games__soon">
              {GAMES.filter((g) => !g.playable).map((g) => (
                <li key={g.id}>
                  <div class="game-card game-card--soon" aria-disabled="true">
                    <span class="game-card__soon">Bientôt</span>
                    <ExtraLogo
                      game={g.id}
                      title={g.title}
                      fallback={<span class="game-card__name">{g.title}</span>}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section {...set('credits')} aria-label="Crédits">
          {/* Comme sur les pages : un lien discret, pas un panneau. */}
          <a class="app__home set__home" href={hrefFor.home()}>
            ← Accueil
          </a>
          <div class="programme">
            <div class="programme__card">
              <p class="programme__kicker" aria-hidden="true">
                Programme
              </p>
              {/* Titre pour les lecteurs d'écran ; à l'œil, « Programme » suffit. */}
              <h2 class="sr-only">Crédits</h2>

              <section class="act" aria-labelledby="act-play">
                <h3 id="act-play">La pièce</h3>
                <p class="act__lead">Les énigmes du Professeur, en trois actes</p>
                <ol class="act__acts">
                  <li>
                    <span class="act__number">Acte I</span>{' '}
                    <cite>Professeur Layton et l’Étrange Village</cite>
                  </li>
                  <li>
                    <span class="act__number">Acte II</span>{' '}
                    <cite>Professeur Layton et la Boîte de Pandore</cite>{' '}
                    <span class="act__soon">(à venir)</span>
                  </li>
                  <li>
                    <span class="act__number">Acte III</span>{' '}
                    <cite>Professeur Layton et le Destin perdu</cite>{' '}
                    <span class="act__soon">(à venir)</span>
                  </li>
                </ol>
                <p class="act__small">
                  Jeux de Level-5, musique de Tomohito Nishiura. Énigmes, images, sons, musique et
                  logos © Level-5.
                </p>
              </section>

              <p class="act__sep" aria-hidden="true">
                ✦
              </p>

              <section class="act" aria-labelledby="act-staging">
                <h3 id="act-staging">La mise en scène</h3>
                <p class="act__lead">
                  Hershel, par <a href="https://github.com/adlecorre">adlecorre</a>
                </p>
                <p>
                  <a href="https://github.com/adlecorre/hershel">Code source</a> (licence MIT) ·
                  version {__APP_VERSION__}
                </p>
              </section>

              <p class="act__sep" aria-hidden="true">
                ✦
              </p>

              <section class="act" aria-labelledby="act-backstage">
                <h3 id="act-backstage">En coulisses</h3>
                <dl class="credits">
                  <dt>Polices</dt>
                  <dd>
                    <ul>
                      <li>
                        Professor Layton (titres) : innards333, d’après « Prof. Layton » d’ocheung,{' '}
                        <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> (
                        <a href={licenseUrl}>licence</a>, <a href={readmeUrl}>notice</a>)
                      </li>
                      <li>
                        <a href="https://github.com/SorkinType/Limelight">Limelight</a> (logo) :
                        Eben Sorkin ·{' '}
                        <a href="https://github.com/huertatipografica/Alegreya">Alegreya</a> (texte)
                        : Juan Pablo del Peral ·{' '}
                        <a href="https://openfontlicense.org/">SIL OFL 1.1</a>
                      </li>
                    </ul>
                  </dd>
                  <dt>Icônes</dt>
                  <dd>
                    <a href="https://fontawesome.com/">Font Awesome Free</a> (CC BY 4.0) ; les
                    boutons viennent du jeu
                  </dd>
                  <dt>IA</dt>
                  <dd>
                    Volontairement, rien n’est généré par IA : ni image, ni retouche des visuels du
                    jeu. Claude (Anthropic) m’a assisté pour le code, y compris celui qui trace les
                    rideaux, les croquis dessinés en fond des énigmes et les curseurs, d’après mes
                    idées. À terme, ces éléments tracés par l’IA seront remplacés.
                  </dd>
                </dl>
              </section>

              <p class="act__sep" aria-hidden="true">
                ✦
              </p>

              <p class="programme__notice">
                Site de fan, non officiel, sans but commercial, sans lien avec Level-5. Les marques
                citées appartiennent à leurs propriétaires.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
