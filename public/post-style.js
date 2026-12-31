// ============================================================
// 🎨 Présentation des publications : fonds, polices, taille, gras, italique
// Les choix autorisés sont aussi vérifiés par le serveur (publications.js)
// ============================================================
// identifiant : [nom, fond, couleur du texte]
const POST_BACKGROUNDS = {
  none: ['Aucun', '', ''],
  ocean: ['Océan', 'radial-gradient(circle at 15% 20%, rgba(255,255,255,0.35), transparent 40%), linear-gradient(135deg, #0ea5e9, #1e3a8a)', '#fff'],
  sunset: ['Coucher de soleil', 'radial-gradient(circle at 80% 85%, #fde047 0 12%, transparent 13%), linear-gradient(160deg, #7c3aed, #db2777 50%, #f97316)', '#fff'],
  forest: ['Forêt', 'repeating-linear-gradient(60deg, rgba(255,255,255,0.07) 0 14px, transparent 14px 28px), linear-gradient(135deg, #065f46, #16a34a)', '#fff'],
  night: ['Nuit étoilée', 'radial-gradient(#fff 1px, transparent 1.6px) 0 0/34px 34px, radial-gradient(#fde68a 1px, transparent 1.6px) 17px 11px/53px 53px, linear-gradient(180deg, #020617, #312e81)', '#fff'],
  gold: ['Or', 'linear-gradient(135deg, #fef3c7, #f59e0b 55%, #fde68a)', '#3b2300'],
  rose: ['Rose', 'radial-gradient(circle at 10% 10%, #fff 0 8%, transparent 25%), radial-gradient(circle at 90% 90%, #fff 0 10%, transparent 30%), linear-gradient(135deg, #fbcfe8, #f9a8d4)', '#500724'],
  royal: ['Royal', 'repeating-radial-gradient(circle at 50% 120%, rgba(253,224,71,0.18) 0 3px, transparent 3px 22px), linear-gradient(135deg, #3b0764, #6d28d9)', '#fff'],
  wax: ['Wax africain', 'linear-gradient(rgba(20,10,0,0.55), rgba(20,10,0,0.55)), repeating-conic-gradient(#d97706 0 25%, #15803d 0 50%, #b91c1c 0 75%, #1d4ed8 0) 0 0/44px 44px', '#fff'],
  dots: ['Confettis', 'radial-gradient(#f43f5e 3px, transparent 4px) 0 0/48px 48px, radial-gradient(#22c55e 3px, transparent 4px) 24px 16px/56px 56px, radial-gradient(#3b82f6 3px, transparent 4px) 8px 30px/64px 64px, linear-gradient(#fffdf5, #fffdf5)', '#111827'],
  fire: ['Feu', 'radial-gradient(ellipse at 50% 115%, #fde047, #f97316 35%, #b91c1c 65%, #1c0a0a)', '#fff']
};
const POST_FONTS = {
  normal: ['Normale', 'inherit'], elegant: ['Élégante', "'Playfair Display', serif"], manuscrit: ['Manuscrite', "'Dancing Script', cursive"],
  festif: ['Festive', "'Lobster', cursive"], affiche: ['Affiche', "'Oswald', sans-serif"], cahier: ['Cahier', "'Caveat', cursive"], machine: ['Machine', "'Courier Prime', monospace"]
};
const POST_SIZES = { s: ['Petit', '0.9rem'], m: ['Moyen', '1.1rem'], l: ['Grand', '1.45rem'], xl: ['Très grand', '1.9rem'] };
const POST_EMOJIS = ['😀', '😂', '😍', '🙏', '❤️', '🎉', '🎂', '👏', '🌹', '🔥', '🕊️', '🇨🇩'];
let postStyle = {};

// Applique la présentation à un texte (publié ou en cours d'écriture)
function styleText(el, style = {}, writing = false) {
  const [, background, color] = POST_BACKGROUNDS[style.bg] || POST_BACKGROUNDS.none;
  const framed = Boolean(background);
  Object.assign(el.style, {
    background, color, fontFamily: POST_FONTS[style.font]?.[1] || '', fontSize: POST_SIZES[style.size]?.[1] || '',
    fontWeight: style.bold ? '700' : '', fontStyle: style.italic ? 'italic' : '',
    textAlign: style.align || (framed ? 'center' : ''),
    padding: framed ? '34px 18px' : '', borderRadius: framed ? '16px' : '',
    minHeight: framed ? '170px' : '', alignContent: framed && !writing ? 'center' : '',
    textShadow: color === '#fff' ? '0 1px 4px rgba(0,0,0,0.6)' : ''
  });
  el.classList.toggle('framed', framed);
}
const stylePosts = root => root.querySelectorAll('.pub-text[data-style]').forEach(el => styleText(el, JSON.parse(el.dataset.style)));

function renderStyleTools() {
  const chosen = (key, value, fallback) => ((postStyle[key] || fallback) === value ? ' class="on" aria-pressed="true"' : '');
  const options = (list, current) => Object.entries(list).map(([k, v]) => `<option value="${k}"${k === current ? ' selected' : ''}>${v[0]}</option>`).join('');
  $v('styleTools').innerHTML = `
    <div class="style-row style-backgrounds">${Object.entries(POST_BACKGROUNDS).map(([k, v]) => `<button type="button" data-key="bg" data-value="${k}" aria-label="${v[0]}" title="${v[0]}"${chosen('bg', k, 'none')}>${k === 'none' ? '∅' : ''}</button>`).join('')}</div>
    <div class="style-row">
      <select data-key="font" aria-label="Police">${options(POST_FONTS, postStyle.font || 'normal')}</select>
      <select data-key="size" aria-label="Taille">${options(POST_SIZES, postStyle.size || 'm')}</select>
    </div>
    <div class="style-row">
      <button type="button" data-key="bold"${postStyle.bold ? ' class="on" aria-pressed="true"' : ''} aria-label="Gras"><b>G</b></button>
      <button type="button" data-key="italic"${postStyle.italic ? ' class="on" aria-pressed="true"' : ''} aria-label="Italique"><i>I</i></button>
      ${[['left', '⇤', 'Aligner à gauche'], ['center', '↔', 'Centrer'], ['right', '⇥', 'Aligner à droite']].map(([k, icon, label]) => `<button type="button" data-key="align" data-value="${k}" aria-label="${label}"${chosen('align', k, '')}>${icon}</button>`).join('')}
      <button type="button" data-key="reset" aria-label="Effacer la présentation">↺</button>
    </div>
    <div class="style-row">${POST_EMOJIS.map(e => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div>
    <small id="pubCounter"></small>`;
  $v('styleTools').querySelectorAll('.style-backgrounds button').forEach(b => { b.style.background = POST_BACKGROUNDS[b.dataset.value][1]; });
  styleText($v('pubText'), postStyle, true);
  countText();
}
const countText = () => { $v('pubCounter').textContent = `${$v('pubText').value.length} / 5000`; };
function resetPostStyle() { postStyle = {}; renderStyleTools(); }

$v('styleTools').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { key, value, emoji } = button.dataset;
  if (emoji) {
    const box = $v('pubText');
    if (box.value.length + emoji.length <= box.maxLength) box.setRangeText(emoji, box.selectionStart, box.selectionEnd, 'end');
    return countText();
  }
  if (key === 'reset') return resetPostStyle();
  if (key === 'bold' || key === 'italic') postStyle[key] = !postStyle[key];
  else postStyle[key] = value;
  renderStyleTools();
});
$v('styleTools').addEventListener('change', event => {
  const { key } = event.target.dataset;
  if (key) { postStyle[key] = event.target.value; renderStyleTools(); }
});
$v('pubText').addEventListener('input', countText);
renderStyleTools();
