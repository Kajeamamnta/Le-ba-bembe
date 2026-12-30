// ============================================================
// ✏️ Rubriques modifiables : l'administrateur touche une carte pour la changer
// ============================================================
const CARDS = new Map(); // clé -> { element, original }
for (const section of ['history', 'gallery']) {
  document.querySelectorAll(`#section-${section} .card`).forEach((element, i) => {
    const key = `${section}-${i + 1}`;
    element.dataset.card = key;
    CARDS.set(key, { element, original: element.innerHTML });
    element.addEventListener('click', () => openEditor(key));
  });
}

let siteContent = {};
let editedKey = null;
let removeImage = false;
const isEditor = () => currentUser?.role === 'admin';
const byId = id => document.getElementById(id);

function applyContent() {
  CARDS.forEach(({ element, original }, key) => {
    element.innerHTML = original;
    const saved = siteContent[key];
    if (saved) {
      element.querySelector('h3').textContent = saved.title;
      element.querySelector('p').textContent = saved.text;
      if (saved.imageUrl) {
        const image = element.querySelector('.card-image');
        image.innerHTML = `<img src="${esc(saved.imageUrl)}" alt="">`;
      }
    }
    if (isEditor()) element.insertAdjacentHTML('beforeend', '<span class="card-edit">✏️ Modifier</span>');
    element.classList.toggle('editable', isEditor());
  });
}

async function loadContent() {
  try { siteContent = (await apiCall('GET', '/api/content')).content; } catch (e) { console.error(e); }
  applyContent();
}

function openEditor(key) {
  if (!isEditor()) return;
  editedKey = key;
  removeImage = false;
  const saved = siteContent[key];
  const { element, original } = CARDS.get(key);
  // Le texte d'origine est lu en français, quelle que soit la langue affichée
  const source = document.createElement('div');
  source.innerHTML = original;
  byId('cardTitle').value = saved ? saved.title : source.querySelector('h3').textContent;
  byId('cardText').value = saved ? saved.text : source.querySelector('p').textContent;
  byId('cardPhoto').value = '';
  byId('cardStatus').textContent = '';
  showPreview(saved?.imageUrl);
  byId('cardRestore').classList.toggle('hidden', !saved);
  byId('cardPanel').classList.add('active');
}

function showPreview(url) {
  byId('cardPreview').src = url || '';
  byId('cardPreview').classList.toggle('hidden', !url);
  byId('cardRemove').classList.toggle('hidden', !url);
}

function closeEditor() { byId('cardPanel').classList.remove('active'); }

function pickCardPhoto(input) {
  if (!input.files[0]) return;
  removeImage = false;
  showPreview(URL.createObjectURL(input.files[0]));
}

function dropCardPhoto() {
  removeImage = true;
  byId('cardPhoto').value = '';
  showPreview('');
}

async function saveCard(event) {
  event.preventDefault();
  const key = editedKey;
  const button = byId('cardSave');
  const status = byId('cardStatus');
  button.disabled = true;
  try {
    const body = { title: byId('cardTitle').value, text: byId('cardText').value, removeImage };
    const file = byId('cardPhoto').files[0];
    if (file) {
      status.textContent = 'Préparation...';
      let small;
      try { small = await shrinkPhoto(file); } catch { throw new Error('Cette image ne peut pas être lue'); }
      const { uploadUrl, fields } = await apiCall('POST', '/api/content/sign');
      const form = new FormData();
      Object.entries(fields).forEach(([k, v]) => form.append(k, v));
      form.append('file', small);
      body.imageId = (await sendToCloud(uploadUrl, form, p => { status.textContent = `Envoi : ${p} % (gardez la page ouverte)`; })).public_id;
    }
    siteContent = (await apiCall('PUT', `/api/content/${key}`, body)).content;
    applyContent();
    closeEditor();
  } catch (e) { status.textContent = '❌ ' + e.message; }
  button.disabled = false;
}

async function restoreCard() {
  if (!confirm("Revenir au texte et à l'image d'origine ?")) return;
  try {
    siteContent = (await apiCall('DELETE', `/api/content/${editedKey}`)).content;
    applyContent();
    closeEditor();
  } catch (e) { alert('❌ ' + e.message); }
}
