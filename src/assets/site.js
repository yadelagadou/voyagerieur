// Lecteur YouTube chargé au clic seulement. Sans JavaScript, le lien ouvre YouTube.
const ecran = document.querySelector('a.ecran');
function lire(debut = 0) {
  const cible = document.querySelector('.ecran');
  if (!cible) return;
  const boite = document.createElement('div');
  boite.className = 'ecran';
  boite.dataset.id = cible.dataset.id;
  boite.dataset.titre = cible.dataset.titre;
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(cible.dataset.id)}?autoplay=1&playsinline=1&rel=0&start=${debut}`;
  f.title = cible.dataset.titre;
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  boite.append(f);
  cible.replaceWith(boite);
  f.focus();
  boite.scrollIntoView({ block: 'nearest' });
}
const clicSimple = e => e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey;
ecran?.addEventListener('click', e => { if (clicSimple(e)) { e.preventDefault(); lire(); } });
document.querySelectorAll('[data-debut]').forEach(a => a.addEventListener('click', e => {
  if (clicSimple(e)) { e.preventDefault(); lire(Number(a.dataset.debut)); }
}));

// La vache meugle : assets/meuh.mp3 s'il existe, sinon un son fabriqué par le navigateur
const vache = document.querySelector('.meuh');
if (vache) {
  const dit = document.querySelector('.dit');
  const mots = ['Meuuuh !', 'Encore ? Meuuuh !', 'Abonne-toi, au lieu de m’embêter', 'Je préviens le fermier'];
  let n = 0, ac, enregistre;
  vache.addEventListener('click', () => {
    dit.textContent = mots[n++ % mots.length];
    vache.classList.remove('oui'); void vache.offsetWidth; vache.classList.add('oui');
    if (vache.dataset.son) {
      enregistre ||= new Audio(vache.dataset.son);
      enregistre.currentTime = 0;
      enregistre.play().catch(() => {});
      return;
    }
    try {
      ac ||= new AudioContext();
      const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(115, t); o.frequency.linearRampToValueAtTime(165, t + .35); o.frequency.linearRampToValueAtTime(98, t + 1.3);
      f.type = 'lowpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(750, t + .45); f.frequency.linearRampToValueAtTime(300, t + 1.3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .15); g.gain.linearRampToValueAtTime(0, t + 1.35);
      o.connect(f).connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.4);
    } catch { /* pas de son : la vache bouge quand même */ }
  });
}
