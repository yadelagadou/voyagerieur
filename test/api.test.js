import test from 'node:test';
import assert from 'node:assert/strict';
import { lireChaine, secondes } from '../src/api.js';
import { CHAINE } from '../src/flux.js';

const CLE = 'cle-secrete-de-test-0123456789';
const id = n => String(n).padStart(11, 'v');
const rep = (j, status = 200) => ({ ok: status === 200, status, json: async () => j });
const fiche = (n, x = {}) => ({ id: id(n), snippet: { channelId: CHAINE, title: `T${n}`, publishedAt: '2024-01-01T00:00:00Z', description: '', ...x }, contentDetails: { duration: 'PT1M5S' }, status: { privacyStatus: x.prive ? 'private' : 'public' } });
const adresses = [];
const requete = async (u, o) => {
  adresses.push(u); assert.equal(o.headers['x-goog-api-key'], CLE);
  const p = new URL(u).searchParams;
  if (u.includes('/videos?')) return rep({ items: p.get('id').split(',').map(i => fiche(+i.replace(/^v+/, ''), i === id(3) ? { prive: true } : {})) });
  const el = n => ({ contentDetails: { videoId: id(n) } });
  if (p.get('playlistId').startsWith('UUSH')) return rep({ items: [el(2)] });
  return p.get('pageToken') ? rep({ items: Array.from({ length: 10 }, (_, i) => el(51 + i)) }) : rep({ items: Array.from({ length: 50 }, (_, i) => el(i + 1)), nextPageToken: 'suite' });
};
test('toutes les pages lues, Shorts reconnus, vidéos privées ignorées, clé jamais dans l’adresse', async () => {
  const { videos, ignorees } = await lireChaine(CLE, { requete });
  assert.equal(Object.keys(videos).length, 59);
  assert.deepEqual(ignorees, [id(3)]);
  assert.equal(videos[id(2)].short, true);
  assert.equal(videos[id(1)].short, undefined);
  assert.equal(videos[id(1)].duree, 65);
  assert.ok(adresses.every(u => !u.includes(CLE)));
});
test('clé refusée : message clair, sans la clé', async () => {
  await assert.rejects(lireChaine(CLE, { requete: async () => rep({ error: { message: `API key ${CLE} not valid` } }, 400) }), e => /400/.test(e.message) && !e.message.includes(CLE));
});
test('durées', () => { assert.equal(secondes('PT1H2M3S'), 3723); assert.equal(secondes('PT45S'), 45); assert.equal(secondes(undefined), undefined); });
