// ============================================================
// 🎄 Affiche d'accueil de Noël (styles : accueil-noel.css)
// Le texte n'est pas découpé : la traduction continue de fonctionner.
// ============================================================
(() => {
  const poster = document.getElementById('noel');
  if (!poster) return;
  const spread = (box, count, make) => { const el = poster.querySelector(box); for (let i = 0; i < count; i++) el.append(make(i)); };
  const item = (style) => { const i = document.createElement('i'); i.style.cssText = style; return i; };
  const colors = ['#ffcf4a', '#ff5a4f', '#4ade80', '#60a5fa', '#f9a8d4'];
  poster.querySelectorAll('.noel-lights').forEach(line => {
    for (let i = 0; i < 11; i++) line.append(item(`--c:${colors[i % colors.length]};animation-delay:${(i % 5) * -0.8}s`));
  });
  spread('.noel-snow', 24, i => item(`left:${(i * 37) % 100}%;width:${3 + i % 4}px;height:${3 + i % 4}px;animation-duration:${8 + i % 7}s;animation-delay:${-(i * 1.3) % 12}s`));

  // Les cinq animations du message, à tour de rôle
  const effects = [
    [{ opacity: 0 }, { opacity: 1 }], // fondu (estompé)
    [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], // balayage
    [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], // montée
    [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.75 }, { opacity: 1, transform: 'none' }], // zoom
    [{ opacity: 0, filter: 'blur(10px)', letterSpacing: '0.18em' }, { opacity: 1, filter: 'blur(0)', letterSpacing: 'normal' }] // mise au point
  ];
  const message = poster.querySelector('.noel-message');
  if (!message.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let next = 0;
  const play = () => {
    if (document.hidden || !poster.offsetParent) return; // accueil non affiché
    message.animate(effects[next], { duration: 1800, easing: 'ease-out', fill: 'backwards' });
    next = (next + 1) % effects.length;
  };
  setInterval(play, 5500);
  new IntersectionObserver(entries => { if (entries[0].isIntersecting) play(); }, { threshold: 0.4 }).observe(poster);
})();
