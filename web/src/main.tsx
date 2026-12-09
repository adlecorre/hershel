import { render } from 'preact';
import './index.css';
import './theatre.css';
import { App } from './app.tsx';

const root = document.getElementById('app');
if (!root) throw new Error('Élément #app introuvable');
render(<App />, root);
