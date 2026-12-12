import { render } from 'preact';
// Texte courant : Alegreya (SIL OFL). unicode-range : seuls les sous-ensembles et
// graisses affichés sont téléchargés (latin 400 : 23 Ko).
import '@fontsource/alegreya/400.css';
import '@fontsource/alegreya/400-italic.css';
import '@fontsource/alegreya/700.css';
import '@fontsource/limelight/400.css';
import './index.css';
import './theatre.css';
import { App } from './app.tsx';
import { installTouchGuard } from './core/touch-guard.ts';

const root = document.getElementById('app');
if (!root) throw new Error('Élément #app introuvable');
installTouchGuard();
render(<App />, root);
