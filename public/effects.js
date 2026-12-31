// ============================================================
// ✨ Filtres, retouche des photos (les vidéos gardent le même filtre à la lecture)
// Utilise $v (videos.js), pubState et renderPhotoPreview (publications.js)
// Les identifiants sont aussi vérifiés par le serveur (videos.js)
// ============================================================
// b : lumière, c : contraste, s : couleur, warm : chaleur, sepia, soft : peau douce, vignette
const FILTERS = {
  none: { name: 'Naturel' },
  eclat: { name: 'Éclat', b: 1.08, c: 1.1, s: 1.2 },
  doux: { name: 'Beauté', b: 1.1, c: 0.94, s: 1.05, warm: 6, soft: 0.35 },
  chaud: { name: 'Chaud', s: 1.15, warm: 20 },
  froid: { name: 'Froid', s: 1.05, warm: -20 },
  vif: { name: 'Vif', c: 1.15, s: 1.5 },
  nb: { name: 'Noir et blanc', c: 1.12, s: 0 },
  vintage: { name: 'Vintage', b: 1.05, c: 0.9, sepia: 0.45, vignette: 0.35 },
  cinema: { name: 'Cinéma', b: 0.95, c: 1.25, s: 0.9, vignette: 0.5 },
  nuit: { name: 'Nuit claire', b: 1.35, c: 1.05, s: 1.1 }
};
const cssFilter = id => {
  const f = FILTERS[id] || FILTERS.none;
  const sepia = f.sepia || (f.warm > 0 ? f.warm / 80 : 0);
  return `brightness(${f.b || 1}) contrast(${f.c || 1}) saturate(${f.s ?? 1}) sepia(${sepia}) hue-rotate(${f.warm < 0 ? 12 : 0}deg)`;
};
// Les vidéos publiées portent data-filter="..." : le filtre s'applique à la lecture
document.head.append(Object.assign(document.createElement('style'), {
  textContent: Object.keys(FILTERS).filter(id => id !== 'none').map(id => `video[data-filter="${id}"]{filter:${cssFilter(id)}}`).join('')
}));

// Rangée de ronds à toucher, comme dans les applications de vidéo
function filterChips(box, current, choose) {
  box.innerHTML = Object.entries(FILTERS).map(([id, f]) => `<button type="button" class="filter-chip${id === current ? ' on' : ''}" data-filter-id="${id}" aria-pressed="${id === current}"><i style="filter:${cssFilter(id)}"></i>${f.name}</button>`).join('');
  box.onclick = event => {
    const chip = event.target.closest('[data-filter-id]');
    if (!chip) return;
    box.querySelectorAll('.filter-chip').forEach(c => { c.classList.toggle('on', c === chip); c.setAttribute('aria-pressed', c === chip); });
    choose(chip.dataset.filterId);
  };
}

// ---------- Traitement d'une photo ----------
function adjustPixels(data, o) {
  const f = FILTERS[o.filter] || FILTERS.none;
  const bright = (f.b || 1) * o.bright, contrast = (f.c || 1) * o.contrast, sat = (f.s ?? 1) * o.sat;
  const warm = f.warm || 0, sepia = f.sepia || 0, [low, high] = o.levels || [0, 255];
  const stretch = 255 / Math.max(1, high - low);
  for (let i = 0; i < data.length; i += 4) {
    let r = (data[i] - low) * stretch, g = (data[i + 1] - low) * stretch, b = (data[i + 2] - low) * stretch;
    r = (r * bright - 128) * contrast + 128; g = (g * bright - 128) * contrast + 128; b = (b * bright - 128) * contrast + 128;
    const grey = 0.299 * r + 0.587 * g + 0.114 * b;
    r = grey + (r - grey) * sat + warm; g = grey + (g - grey) * sat; b = grey + (b - grey) * sat - warm;
    if (sepia) {
      r += (grey * 1.2 - r) * sepia; g += (grey - g) * sepia; b += (grey * 0.75 - b) * sepia;
    }
    data[i] = r; data[i + 1] = g; data[i + 2] = b; // le tableau limite à 0-255
  }
}

// « Auto » : étend les tons de l'image, du plus sombre au plus clair (1 % ignoré de chaque côté)
function autoLevels(data) {
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < data.length; i += 16) histogram[Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])]++;
  const total = data.length / 16;
  const at = share => { let sum = 0; return histogram.findIndex(n => (sum += n) >= total * share); };
  const low = Math.min(at(0.01), 80), high = Math.max(at(0.99), 180);
  return [low, high];
}

// Dessine la photo retouchée dans un canvas (aperçu et fichier final)
function renderPhoto(canvas, image, o, maxSide) {
  const turned = o.turn % 2 === 1;
  const width = turned ? image.height : image.width, height = turned ? image.width : image.height;
  const ratio = { square: 1, portrait: 4 / 5, story: 9 / 16 }[o.format] || width / height;
  const cropWidth = Math.min(width, height * ratio), cropHeight = cropWidth / ratio;
  const scale = Math.min(1, maxSide / Math.max(cropWidth, cropHeight));
  const w = canvas.width = Math.round(cropWidth * scale), h = canvas.height = Math.round(cropHeight * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const draw = () => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(o.turn * Math.PI / 2);
    ctx.drawImage(image, -image.width * scale / 2, -image.height * scale / 2, image.width * scale, image.height * scale);
    ctx.restore();
  };
  draw();
  const f = FILTERS[o.filter] || FILTERS.none;
  if (f.soft) { // peau douce : on superpose une copie légèrement floue
    const small = Object.assign(document.createElement('canvas'), { width: Math.ceil(w / 4), height: Math.ceil(h / 4) });
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    ctx.globalAlpha = f.soft;
    ctx.drawImage(small, 0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  const pixels = ctx.getImageData(0, 0, w, h);
  adjustPixels(pixels.data, o);
  ctx.putImageData(pixels, 0, 0);
  if (f.vignette) {
    const shade = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
    shade.addColorStop(0, 'transparent');
    shade.addColorStop(1, `rgba(0,0,0,${f.vignette})`);
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
  }
  const unit = Math.min(w, h);
  if (o.frame !== 'none') {
    ctx.strokeStyle = o.frame === 'gold' ? '#f2c14e' : '#fff';
    ctx.lineWidth = unit * 0.04;
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  }
  if (o.text) {
    const size = Math.round(unit * 0.08);
    ctx.font = `700 ${size}px Poppins, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.fillStyle = '#fff';
    const lines = [''];
    for (const word of o.text.split(/\s+/)) {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(`${last} ${word}`).width > w * 0.86) lines.push(word);
      else lines[lines.length - 1] = last ? `${last} ${word}` : word;
    }
    lines.forEach((line, i) => {
      const y = h - unit * 0.09 - (lines.length - 1 - i) * size * 1.25;
      ctx.strokeText(line, w / 2, y, w * 0.92);
      ctx.fillText(line, w / 2, y, w * 0.92);
    });
  }
}

// ---------- Écran de retouche ----------
const photoEdit = { photo: null, image: null, options: null, frame: 0 };
const defaultEdit = () => ({ filter: 'none', bright: 1, contrast: 1, sat: 1, turn: 0, format: 'original', frame: 'none', text: '', levels: null });

async function editPhoto(index) {
  const photo = pubState.photos[index];
  if (!photo || pubState.busy) return;
  try {
    const image = await createImageBitmap(photo.original || photo.file, { imageOrientation: 'from-image' });
    Object.assign(photoEdit, { photo, image, options: { ...defaultEdit(), ...photo.edit } });
  } catch { return alert('❌ Cette image ne peut pas être retouchée'); }
  const o = photoEdit.options;
  $v('editBright').value = o.bright; $v('editContrast').value = o.contrast; $v('editSat').value = o.sat;
  $v('editText').value = o.text; $v('editFormat').value = o.format; $v('editFrame').value = o.frame;
  $v('editAuto').classList.toggle('on', Boolean(o.levels));
  filterChips($v('editFilters'), o.filter, id => { o.filter = id; redraw(); });
  $v('photoEditor').classList.add('open');
  redraw();
}
function redraw() {
  cancelAnimationFrame(photoEdit.frame);
  photoEdit.frame = requestAnimationFrame(() => renderPhoto($v('editCanvas'), photoEdit.image, photoEdit.options, 640));
}
function editInput() {
  Object.assign(photoEdit.options, { bright: +$v('editBright').value, contrast: +$v('editContrast').value, sat: +$v('editSat').value, text: $v('editText').value.trim(), format: $v('editFormat').value, frame: $v('editFrame').value });
  redraw();
}
function editAuto() {
  const o = photoEdit.options;
  if (o.levels) o.levels = null;
  else {
    const sample = document.createElement('canvas');
    renderPhoto(sample, photoEdit.image, defaultEdit(), 320);
    o.levels = autoLevels(sample.getContext('2d').getImageData(0, 0, sample.width, sample.height).data);
  }
  $v('editAuto').classList.toggle('on', Boolean(o.levels));
  redraw();
}
function editTurn() { photoEdit.options.turn = (photoEdit.options.turn + 1) % 4; redraw(); }
function editReset() {
  photoEdit.photo.edit = null;
  const index = pubState.photos.indexOf(photoEdit.photo);
  closePhotoEditor();
  editPhoto(index);
}
function closePhotoEditor() { $v('photoEditor').classList.remove('open'); photoEdit.image?.close?.(); photoEdit.image = null; }

async function saveEdit() {
  const { photo, image, options } = photoEdit;
  if (!image || photoEdit.saving) return;
  photoEdit.saving = true;
  const canvas = document.createElement('canvas');
  renderPhoto(canvas, image, options, 1600);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  photoEdit.saving = false;
  if (!blob) return alert('❌ Retouche impossible sur ce téléphone');
  URL.revokeObjectURL(photo.preview);
  Object.assign(photo, { original: photo.original || photo.file, edit: { ...options }, file: new File([blob], 'photo.jpg', { type: 'image/jpeg' }), preview: URL.createObjectURL(blob), publicId: undefined });
  closePhotoEditor();
  renderPhotoPreview();
}
