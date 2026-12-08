import { useEffect, useState } from 'preact/hooks';
import { loadCatalog, type Catalog } from './core/data.ts';
import { useRoute } from './core/router.ts';
import { PuzzleList } from './ui/puzzle-list.tsx';
import { PlayableProgress } from './ui/playable-progress.tsx';
import { PuzzleScreen } from './ui/puzzle-screen.tsx';

type State = { status: 'loading' } | { status: 'error'; message: string } | Catalog;

export function App() {
  const route = useRoute();
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    loadCatalog().then(setState, (error: unknown) =>
      setState({ status: 'error', message: String(error) }),
    );
  }, []);

  return (
    <main class="app">
      <header class="app__header">
        <h1 class="app__title">
          <a href="#/">Énigmes Layton</a>
        </h1>
        {!('status' in state) && <PlayableProgress game={state.game} />}
      </header>
      {'status' in state ? (
        state.status === 'loading' ? (
          <p>Chargement…</p>
        ) : (
          <div class="notice">
            <p>Impossible de charger les données du jeu.</p>
            <p>
              Lancez d'abord le pipeline : <code>.venv\Scripts\python pipeline\build.py</code>
            </p>
            <pre>{state.message}</pre>
          </div>
        )
      ) : route.name === 'puzzle' ? (
        <PuzzleScreen key={route.id} catalog={state} id={route.id} />
      ) : (
        <PuzzleList catalog={state} kind={route.kind} />
      )}
    </main>
  );
}
