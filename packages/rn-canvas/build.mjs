// Build reconstitué (le build.mjs d'origine n'est pas publié dans le paquet) : CLI Node + éditeur navigateur.
import fs from 'node:fs';
import * as esbuild from 'esbuild';

const watch = process.argv.includes('--watch');

const cli = {
  entryPoints: ['src/cli/index.ts'],
  outfile: 'dist/cli.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'external',
  sourcemap: true,
};

const editor = {
  entryPoints: { editor: 'src/editor/main.tsx' },
  outdir: 'dist/editor',
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  sourcemap: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  // Les routes du serveur (police des icônes…) sont servies à l'exécution, pas embarquées.
  external: ['/api/*'],
};

// Page de l'éditeur : copiée telle quelle à côté de son script.
fs.mkdirSync('dist/editor', { recursive: true });
fs.copyFileSync('src/editor/index.html', 'dist/editor/index.html');

if (watch) {
  await Promise.all([(await esbuild.context(cli)).watch(), (await esbuild.context(editor)).watch()]);
} else {
  await Promise.all([esbuild.build(cli), esbuild.build(editor)]);
}
