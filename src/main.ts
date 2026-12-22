import '@fontsource-variable/archivo/standard.css';
import './ui/style.css';
import './site/site.css';
import { App } from './ui/app';

const app = new App(document.getElementById('app')!);
if (import.meta.env.DEV) { // the browser tests look inside; none of this is part of the published site
  Object.defineProperty(app, 'debug', { get: () => app });
  Object.assign(window, { saat: app });
}
void app.start();
