import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { assetRef, loadCatalog, type Catalog } from './core/data.ts';
import { listScroll, rememberList } from './core/list-memory.ts';
import { music } from './core/music.ts';
import { hrefFor, isScene, stageOf, useRoute, type Route } from './core/router.ts';
import { PuzzleList } from './ui/puzzle-list.tsx';
import { PuzzleScreen } from './ui/puzzle-screen.tsx';
import { NowPlaying } from './ui/now-playing.tsx';
import { Settings } from './ui/settings.tsx';
import { SoundToggle } from './ui/sound-toggle.tsx';
import { TapEffect } from './ui/tap-effect.tsx';
import { JudgementLab } from './ui/judgement/judgement-lab.tsx';
import { SoundLab } from './ui/sound-lab.tsx';
import { Curtains, type CurtainState } from './ui/theatre/curtains.tsx';
import { PixelBackdrop } from './ui/theatre/pixel-backdrop.tsx';
import { pickBackdrop } from './ui/theatre/backdrop-pick.ts';
import { Scene } from './ui/theatre/scene.tsx';
import { Thinking } from './ui/theatre/thinking.tsx';
import { followPointer } from './ui/theatre/spotlight.ts';

type State = { status: 'loading' } | { status: 'error'; message: string } | Catalog;

/** Rideau : fermeture, puis réouverture sur le nouvel écran (durées du CSS). */
const CURTAIN_CLOSE_MS = 650;
const CURTAIN_HOLD_MS = 120;

/** Rideau levé : noué sur la scène et les pages, retiré pour une énigme. */
const raised = (r: Route): CurtainState => (stageOf(r) === 'bare' ? 'away' : 'open');

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function App() {
  const route = useRoute();
  const [state, setState] = useState<State>({ status: 'loading' });
  // Écran affiché : il suit la route, avec un temps de retard quand le rideau doit tomber.
  const [shown, setShown] = useState<Route>(route);
  const [curtain, setCurtain] = useState<CurtainState>('closed');
  const [hovered, setHovered] = useState<string | null>(null);
  const catalog = 'status' in state ? undefined : state;
  const loading = 'status' in state && state.status === 'loading';

  useEffect(() => {
    loadCatalog().then(setState, (error: unknown) =>
      setState({ status: 'error', message: String(error) }),
    );
  }, []);

  // Lever de rideau au premier affichage, une fois les données là.
  useEffect(() => {
    if (!loading) {
      const t = setTimeout(() => setCurtain(raised(shown)), 200);
      return () => clearTimeout(t);
    }
  }, [loading]);

  // Défilement à reprendre une fois le nouvel écran affiché (null : ne pas toucher).
  const pendingScroll = useRef<number | null>(null);

  // Quand le décor change (scène, page, énigme seule), le rideau tombe puis se relève.
  useEffect(() => {
    // On quitte une liste : sa position est gardée pour y revenir.
    if (shown.name === 'list' && route.name !== 'list') {
      rememberList({ kind: shown.kind, y: scrollY });
    }
    const place = () => (route.name === 'list' ? listScroll(route.kind) : 0);
    if (stageOf(route) === stageOf(shown) || reducedMotion()) {
      if (stageOf(route) !== stageOf(shown)) pendingScroll.current = place();
      setShown(route);
      if (!loading) setCurtain(raised(route));
      return;
    }
    setCurtain('closed');
    const t = setTimeout(() => {
      pendingScroll.current = place();
      setShown(route);
      setCurtain(raised(route));
    }, CURTAIN_CLOSE_MS + CURTAIN_HOLD_MS);
    return () => clearTimeout(t);
    // Dépend de `route` seulement : `shown` la rattrape ici même.
  }, [route]);

  // Après l'affichage du nouvel écran (sa hauteur est connue), derrière le rideau.
  useEffect(() => {
    const y = pendingScroll.current;
    if (y === null) return;
    pendingScroll.current = null;
    scrollTo(0, y);
  }, [shown]);

  // Musique : thème des énigmes pendant une énigme, thème principal ailleurs.
  useEffect(() => {
    if (catalog) {
      music.setTitles(catalog.lang.musicTitles);
      music.setTracks(catalog.game.music, catalog.base);
      music.setSounds(catalog.game.sounds, catalog.base);
      // Les bruitages des boutons, tout de suite ; ceux du jugement, sur l'écran d'énigme.
      music.preload([
        'hints',
        'quit',
        'memo',
        'retry',
        'submit',
        'tab',
        'back',
        'close',
        'intro',
        'type',
        'touch',
        'balance',
      ]);
    }
  }, [catalog]);
  useEffect(() => {
    music.want(shown.name === 'puzzle' ? 'puzzle' : 'menu');
  }, [shown]);
  // Comme dans un jeu : pas de menu du clic droit, ni de sélection de texte (sur iPad,
  // un appui long ouvrait le menu « Copier / Traduire »), sauf dans les champs de saisie,
  // pour coller une réponse. Le CSS (user-select: none) ne suffit pas toujours sur iOS.
  useEffect(() => {
    const block = (e: Event) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      e.preventDefault();
    };
    document.addEventListener('contextmenu', block);
    document.addEventListener('selectstart', block);
    return () => {
      document.removeEventListener('contextmenu', block);
      document.removeEventListener('selectstart', block);
    };
  }, []);
  // Le premier geste du visiteur, où qu'il soit, autorise le son.
  useEffect(() => {
    const unlock = () => music.unlock();
    addEventListener('pointerdown', unlock, { once: true });
    addEventListener('keydown', unlock, { once: true });
    return () => {
      removeEventListener('pointerdown', unlock);
      removeEventListener('keydown', unlock);
    };
  }, []);

  const ui = catalog?.game.ui;
  // Un lieu du jeu au hasard, tiré une fois par visite (12/12/2026).
  const backdropName = useMemo(
    () => catalog && pickBackdrop(catalog.game.backdrops, catalog.game.ui?.backdrop),
    [catalog],
  );
  const backdrop = catalog && assetRef(catalog, backdropName);
  const poster = catalog && assetRef(catalog, ui?.poster);
  const posterOn = shown.name === 'games' && hovered === 'curious-village';
  // Sans données, l'explication s'affiche quel que soit l'écran demandé.
  const shade = useRef<HTMLDivElement>(null);
  useEffect(() => (shade.current ? followPointer(shade.current) : undefined), []);

  const failed = 'status' in state && state.status === 'error';
  const scene = isScene(shown) && !failed;

  return (
    <div
      class={`theatre${scene ? ' theatre--scene' : ' theatre--page'}${
        !failed && stageOf(shown) === 'bare' ? ' theatre--bare' : ''
      }`}
    >
      <div class="backdrop" aria-hidden="true">
        {backdrop && <PixelBackdrop src={backdrop.src} active={!posterOn} />}
        {poster && <PixelBackdrop src={poster.src} active={posterOn} position="center 35%" />}
        <div class="backdrop__shade" ref={shade} />
        {!failed && stageOf(shown) === 'bare' && <Thinking />}
      </div>

      {scene ? (
        <Scene catalog={catalog} route={shown} onHover={setHovered} />
      ) : (
        <main class="app">
          <header class="app__header">
            {/* Retour discret à l'accueil (plus de logo au-dessus de la liste, 12/12/2026). */}
            <a class="app__home" href={hrefFor.home()}>
              ← Accueil
            </a>
          </header>
          {!catalog ? (
            loading ? (
              <p>Chargement…</p>
            ) : (
              <div class="notice">
                <p>Impossible de charger les données du jeu.</p>
                <p>
                  Lancez d'abord le pipeline : <code>.venv\Scripts\python pipeline\build.py</code>
                </p>
                <pre>{'message' in state ? state.message : ''}</pre>
              </div>
            )
          ) : shown.name === 'puzzle' ? (
            <PuzzleScreen key={shown.id} catalog={catalog} id={shown.id} />
          ) : shown.name === 'list' ? (
            <PuzzleList catalog={catalog} kind={shown.kind} />
          ) : shown.name === 'judgement-lab' ? (
            <JudgementLab catalog={catalog} />
          ) : shown.name === 'settings' ? (
            <Settings catalog={catalog} />
          ) : shown.name === 'sound-lab' ? (
            <SoundLab catalog={catalog} />
          ) : null}
        </main>
      )}

      <div class={`stage-frame stage-frame--${curtain}`}>
        <Curtains state={curtain} />
        {loading && (
          <p class="stage-frame__loading" role="status">
            Chargement…
          </p>
        )}
      </div>
      <div class="crt" aria-hidden="true" />
      <SoundToggle />
      <NowPlaying />
      {/* Pas d'anneaux pendant une énigme : ils gênent le jeu. */}
      {catalog && shown.name !== 'puzzle' && <TapEffect catalog={catalog} />}
    </div>
  );
}
