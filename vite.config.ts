import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** Lets the browser fetch the two font files every page needs along with the program instead of after it. */
const fonts: Plugin = {
  name: 'preload-fonts', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_, { bundle }) => Object.keys(bundle ?? {}).filter((f) => /archivo-latin(-ext)?-standard-normal.*\.woff2$/.test(f))
    .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href: `./${f}` }, injectTo: 'head-prepend' as const })) },
};

// The site is a folder of files. `npm run build:single` packs everything into one HTML file that opens anywhere.
export default defineConfig({ base: './', plugins: [process.env.SINGLE ? viteSingleFile() : fonts], build: { chunkSizeWarningLimit: 4000 } });
