import '@fontsource-variable/archivo/standard.css';
import './ui/style.css';
import './site/site.css';
import { App } from './ui/app';

const app = new App(document.getElementById('app')!);
if (import.meta.env.DEV) Object.assign(window, { saat: app }); // used by scripts/e2e.cjs
void app.start();
