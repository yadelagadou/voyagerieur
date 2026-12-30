import test from 'node:test';
import assert from 'node:assert/strict';
import { CLE, changements, message } from '../src/indexnow.js';

const plan = o => Object.entries(o).map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n');
test('IndexNow : signale les pages nouvelles, modifiées et retirées, pas les autres', () => {
  const avant = plan({ 'https://a/': '1', 'https://a/b/': '1', 'https://a/c/': '1' });
  const apres = plan({ 'https://a/': '1', 'https://a/b/': '2', 'https://a/d/': '1' });
  assert.deepEqual(changements(avant, apres).sort(), ['https://a/b/', 'https://a/c/', 'https://a/d/']);
  assert.deepEqual(changements(apres, apres), []);
  assert.equal(changements('', apres).length, 3);
});
test('IndexNow : message conforme', () => {
  assert.match(CLE, /^[a-f0-9]{32}$/);
  assert.deepEqual(message('https://voyagerieur.com/', ['u']), { host: 'voyagerieur.com', key: CLE, keyLocation: `https://voyagerieur.com/${CLE}.txt`, urlList: ['u'] });
});
