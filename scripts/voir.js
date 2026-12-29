// Petit serveur local : npm run voir
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// On construit d'abord le site pour cette adresse locale (donc en noindex)
const port = Number(process.env.PORT) || 4321; // 8080 est souvent pris par un autre programme
process.env.SITE_URL = `http://localhost:${port}/`;
await import('./generer.js');

const racine = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg' };
const repondre = async (req, res) => {
  try {
    let f = resolve(join(racine, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (f !== racine && !f.startsWith(racine + sep)) throw new Error('interdit');
    if (!extname(f)) f = join(f, 'index.html');
    const corps = await readFile(f);
    res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(corps);
  } catch { // comme GitHub Pages : la page 404 du site
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' }).end(await readFile(join(racine, '404.html')).catch(() => 'Page introuvable'));
  }
};

// localhost peut désigner 127.0.0.1 ou ::1 selon le navigateur : on écoute sur les deux
const ecouter = hote => new Promise((ok, ko) => {
  const s = createServer(repondre);
  s.once('error', ko);
  s.listen(port, hote, ok);
});
try {
  await ecouter('127.0.0.1');
  await ecouter('::1').catch(e => { if (e.code === 'EADDRINUSE') throw e; }); // IPv6 parfois désactivé
  console.log(`Site visible sur http://localhost:${port}  (Ctrl+C pour arrêter)`);
} catch (e) {
  console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris. Essaie : $env:PORT=4322; npm run voir` : e.message);
  process.exit(1);
}
