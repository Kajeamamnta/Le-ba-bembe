// ============================================================
// 🎨 Affiche d'accueil : le style suit les événements, la semaine et le week-end
// (styles : accueil-noel.css). La date est celle du téléphone.
// Le texte n'est pas découpé : la traduction continue de fonctionner.
// ============================================================
(() => {
  const poster = document.getElementById('noel');
  if (!poster) return;

  // Dimanche de Pâques (calcul grégorien)
  const easter = y => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
  };
  const theme = (label, colors, motifs, particle, motion) => ({ label, colors, motifs, particle, motion });

  // Événement du jour, sinon null. Pour en ajouter un : une ligne avec sa date (mois, jour).
  function eventOf(date) {
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate(), is = (mm, dd) => m === mm && d === dd;
    if ((m === 12 && d >= 27) || (m === 1 && d <= 3)) return theme(`🎆 Bonne année ${m === 12 ? y + 1 : y}`, ['#0b1026', '#3b0764', '#831843'], ['🎆', '🥂', '🎉', '🥂', '🎇'], '✨', 'twinkle');
    if (m === 12) return theme('🎄 Joyeux Noël', ['#0b1a3f', '#0f3b2e', '#7f1d1d'], null, '', 'fall');
    if (is(1, 4)) return theme("🕯️ Journée des martyrs de l'indépendance", ['#0f172a', '#1e293b', '#334155'], ['🕯️', '🕊️', '🇨🇩', '🕊️', '🕯️'], '', 'rise');
    if (is(1, 16) || is(1, 17)) return theme('🇨🇩 Journée des héros nationaux', ['#0c2d5e', '#1e3a8a', '#7f1d1d'], ['🕯️', '🇨🇩', '🕊️', '🇨🇩', '🕯️'], '', 'rise');
    if (is(2, 14)) return theme('💖 Fête de l’amour', ['#4c0519', '#9d174d', '#be185d'], ['🌹', '💝', '💖', '💝', '🌹'], '❤️', 'rise');
    if (is(3, 8)) return theme('🌷 Journée des droits des femmes', ['#3b0764', '#7e22ce', '#be185d'], ['🌷', '👩🏾', '💐', '👩🏾', '🌷'], '🌸', 'fall');
    const days = Math.round((new Date(y, m - 1, d) - easter(y)) / 86400000);
    if (days === 0 || days === 1) return theme('🌅 Joyeuses Pâques', ['#1e3a8a', '#a16207', '#15803d'], ['🌿', '🌼', '✝️', '🌼', '🌿'], '🌸', 'fall');
    if (is(5, 1)) return theme('🛠️ Bonne fête du travail', ['#7c2d12', '#b45309', '#1e3a8a'], ['🌾', '🛠️', '💪🏾', '🛠️', '🌾'], '✦', 'twinkle');
    if (m === 5 && date.getDay() === 0 && d >= 8 && d <= 14) return theme('💐 Bonne fête des mères', ['#831843', '#be185d', '#7c3aed'], ['💐', '🌹', '🤱🏾', '🌹', '💐'], '🌸', 'fall');
    if (is(6, 30)) return theme("🇨🇩 Joyeuse fête de l'indépendance", ['#0369a1', '#1d4ed8', '#b91c1c'], ['🎉', '🇨🇩', '⭐', '🇨🇩', '🎉'], '⭐', 'twinkle');
    if (is(8, 1)) return theme('👨‍👩‍👧 Bonne fête des parents', ['#134e4a', '#0f766e', '#92400e'], ['🌺', '👨🏾‍👩🏾‍👧🏾', '🏡', '👨🏾‍👩🏾‍👧🏾', '🌺'], '❤️', 'rise');
    return null;
  }

  // Sans événement : un style composé automatiquement, différent chaque semaine et chaque week-end
  const PALETTES = [['#0c4a6e', '#0369a1', '#0f766e'], ['#3b0764', '#6d28d9', '#be185d'], ['#052e16', '#15803d', '#a16207'], ['#450a0a', '#b91c1c', '#c2410c'],
    ['#020617', '#1e3a8a', '#4338ca'], ['#431407', '#9a3412', '#854d0e'], ['#042f2e', '#0d9488', '#1d4ed8'], ['#500724', '#9f1239', '#6b21a8'], ['#111827', '#374151', '#0e7490']];
  const MOTIFS = [['🌴', '🥁', '🌍', '🥁', '🌴'], ['🌺', '🦜', '🌞', '🦜', '🌺'], ['🌿', '🛖', '🌳', '🛖', '🌿'], ['🎶', '🪘', '💃🏾', '🪘', '🎶'], ['🌾', '🐘', '🌅', '🐘', '🌾'], ['🦋', '🌻', '🌈', '🌻', '🦋'], ['🌙', '⭐', '🏞️', '⭐', '🌙']];
  const PARTICLES = [['', 'fall'], ['✦', 'twinkle'], ['🍃', 'fall'], ['🎵', 'rise'], ['✨', 'twinkle'], ['', 'rise'], ['🌸', 'fall']];
  function weeklyTheme(date) {
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    // Numéro de semaine depuis un lundi de référence ; le week-end compte comme un style à part
    const week = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 + 3) / 7);
    const n = week * 2 + (weekend ? 1 : 0);
    const [particle, motion] = PARTICLES[(n * 3) % PARTICLES.length];
    return theme(weekend ? '🎉 Bon week-end' : '🌞 Bonne semaine', PALETTES[(n * 2) % PALETTES.length], MOTIFS[(n * 4) % MOTIFS.length], particle, motion);
  }

  const lights = ['#ffcf4a', '#ff5a4f', '#4ade80', '#60a5fa', '#f9a8d4'];
  const element = (text, style) => { const i = document.createElement('i'); i.textContent = text; i.style.cssText = style; return i; };
  const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));
  const trees = poster.querySelector('.noel-trees');
  const treeArt = trees.innerHTML;
  poster.querySelectorAll('.noel-lights').forEach(line => line.replaceChildren(...many(11, i => element('', `--c:${lights[i % 5]};animation-delay:${(i % 5) * -0.8}s`))));

  let shownDay = '', seed = 0;
  function apply(date = new Date()) {
    if (date.toDateString() === shownDay) return;
    shownDay = date.toDateString();
    seed = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 / 3);
    const t = eventOf(date) || weeklyTheme(date);
    poster.style.setProperty('--a', t.colors[0]);
    poster.style.setProperty('--b', t.colors[1]);
    poster.style.setProperty('--z', t.colors[2]);
    poster.querySelector('.noel-deco').textContent = t.label;
    if (t.motifs) trees.replaceChildren(...t.motifs.map(x => element(x, ''))); else trees.innerHTML = treeArt;
    poster.querySelector('.noel-snow').replaceChildren(...many(t.particle ? 16 : 24, i => {
      const size = t.particle ? `font-size:${10 + i % 4 * 3}px` : `width:${3 + i % 4}px;height:${3 + i % 4}px;background:#fff`;
      const flake = element(t.particle, `left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;${size};animation-duration:${(t.motion === 'twinkle' ? 2 : 8) + i % 7}s;animation-delay:${-(i * 1.3) % 12}s`);
      flake.className = t.motion;
      return flake;
    }));
  }

  // Animations du message : cinq à tour de rôle, choisies parmi huit (le choix change tous les trois jours)
  const effects = [
    [{ opacity: 0 }, { opacity: 1 }], // fondu (estompé)
    [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], // balayage
    [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], // montée
    [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.75 }, { opacity: 1, transform: 'none' }], // zoom
    [{ opacity: 0, filter: 'blur(10px)', letterSpacing: '0.18em' }, { opacity: 1, filter: 'blur(0)', letterSpacing: 'normal' }], // mise au point
    [{ opacity: 0, transform: 'translateX(-60px)' }, { opacity: 1, transform: 'none' }], // glissement
    [{ opacity: 0, transform: 'perspective(600px) rotateX(85deg)' }, { opacity: 1, transform: 'perspective(600px) rotateX(0)' }], // bascule
    [{ clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(100% at 50% 50%)' }] // ouverture ronde
  ];
  apply();
  window.applyPosterTheme = apply; // pour les essais
  document.addEventListener('visibilitychange', () => apply());
  const message = poster.querySelector('.noel-message');
  if (!message.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let next = 0;
  const play = () => {
    if (document.hidden || !poster.offsetParent) return; // accueil non affiché
    apply();
    message.animate(effects[(seed + (next % 5)) % effects.length], { duration: 1800, easing: 'ease-out', fill: 'backwards' });
    next++;
  };
  setInterval(play, 5500);
  new IntersectionObserver(entries => { if (entries[0].isIntersecting) play(); }, { threshold: 0.4 }).observe(poster);
})();
