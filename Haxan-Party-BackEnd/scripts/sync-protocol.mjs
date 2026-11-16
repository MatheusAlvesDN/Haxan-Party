// Copia o contrato de jogo (src/games/protocol.ts) para os dois frontends.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src/games/protocol.ts');
for (const app of ['Haxan-Party-WEB', 'Haxan-Party-APP', 'ito-web', 'ito-app']) {
  const dir = path.resolve(root, '..', app, 'src/game');
  if (!fs.existsSync(path.resolve(root, '..', app))) continue;
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(src, path.join(dir, 'protocol.ts'));
  console.log('protocol.ts →', path.join(dir, 'protocol.ts'));
}
