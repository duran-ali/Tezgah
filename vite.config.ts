import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The site is a folder of files. `npm run build:single` packs everything into one HTML file that opens anywhere.
export default defineConfig({ base: './', plugins: process.env.SINGLE ? [viteSingleFile()] : [], build: { chunkSizeWarningLimit: 4000 } });
