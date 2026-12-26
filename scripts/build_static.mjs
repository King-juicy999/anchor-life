import { rmSync, mkdirSync, cpSync, existsSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/static', { recursive: true });

cpSync('core/templates/core/game.html', 'dist/index.html');
cpSync('core/static/core', 'dist/static/core', { recursive: true });

for (const file of [
  'dist/index.html',
  'dist/static/core/ui/game.js',
  'dist/static/core/ui/config.js',
  'dist/static/core/ui/pathfinding.js',
  'dist/static/core/world/campus.js',
  'dist/static/core/models/female.glb',
  'dist/static/core/models/male.glb'
]) {
  if (!existsSync(file)) {
    console.error('Missing after build: ' + file);
    process.exit(1);
  }
}
console.log('Static build ready in dist/');