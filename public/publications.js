// ============================================================
// 📝 Publications (textes et photos) : accueil et « Mes Publications »
// Utilise videoState, $v, sendToCloud (videos.js) et ago (news.js)
// ============================================================
const pubState = { list: [], photos: [], photosReady: false, homeCount: 10, busy: false };
const MAX_PHOTOS = 4;

async function loadPublications() {
  if (!token) return;
  try {
    const [data] = await Promise.all([apiCall('GET', '/api/publications'), loadVideos()]);
    pubState.list = data.publications;
    pubState.photosReady = data.photosReady;
    renderVideos(); // redessine aussi l'accueil
  } catch (e) { $v('homePubs').innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

const itemDate = item => new Date(item.lastActivity || item.createdAt);
const findItem = (kind, id) => (kind === 'video' ? videoState.list : pubState.list).find(x => x.id === id);
const apiPath = (kind, id) => `/api/${kind === 'video' ? 'videos' : 'publications'}/${encodeURIComponent(id)}`;

// ---------- Cartes ----------
function pubFoot(item) {
  const button = (action, label, on) => `<button class="pub-action${on ? ' on' : ''}" data-pact="${action}">${label}</button>`;
  return `
    <div class="pub-count">❤️ ${item.likes} &nbsp; 💬 ${item.comments.length}</div>
    <div class="pub-bar">
      ${button('like', `${item.liked ? '❤️' : '👍'} J'aime`, item.liked)}
      ${button('toggle', '💬 Commenter')}
      ${button('share', '↗️ Partager')}
    </div>
    <div class="pub-comments hidden">
      ${item.comments.map(c => `<div class="pub-comment"><strong>${esc(c.author)}</strong> ${esc(c.text)}
        ${c.canDelete ? `<button class="pub-x" data-pact="uncomment" data-comment="${esc(c.id)}" aria-label="Supprimer le commentaire">✕</button>` : ''}</div>`).join('')}
      <div class="video-comment-form"><input type="text" maxlength="500" placeholder="Votre commentaire..."><button class="pub-action" data-pact="comment">Envoyer</button></div>
    </div>`;
}

function pubCard(item, kind) {
  const media = kind === 'video'
    ? `<video controls playsinline preload="none" data-filter="${esc(item.filter)}" poster="${esc(item.url.replace('/video/upload/', '/video/upload/so_0/').replace(/\.\w+$/, '.jpg'))}" src="${esc(item.url)}"></video>`
    : item.photos.length ? `<div class="pub-photos n${item.photos.length}">${item.photos.map(url => `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Photo" loading="lazy"></a>`).join('')}</div>` : '';
  const text = kind === 'video' ? item.title : item.text;
  const manage = kind === 'post' && item.canDelete
    ? `<div class="pub-manage">${item.mine ? `<button class="pub-x" data-pact="edit" aria-label="Modifier">✏️</button>` : ''}<button class="pub-x" data-pact="delete" aria-label="Supprimer">🗑️</button></div>` : '';
  return `
    <article class="pub-card" data-kind="${kind}" data-id="${esc(item.id)}">
      <div class="pub-head">
        <div class="user-avatar" data-no-i18n>${avatarHTML(item.avatar, item.author)}</div>
        <div class="pub-who"><strong data-no-i18n>${esc(item.author)}</strong><small>${ago(itemDate(item).toISOString())}${item.visibility === 'private' ? ' • 🔒' : ''}</small></div>
        ${manage}
      </div>
      ${text ? `<p class="pub-text"${kind === 'post' ? ` data-style="${esc(JSON.stringify(item.style || {}))}"` : ''}>${esc(text)}</p>` : ''}
      ${media}
      <div class="pub-foot">${pubFoot(item)}</div>
    </article>`;
}

// L'accueil montre les textes et les photos ; les vidéos ont leur propre espace
function renderHomePubs() {
  const items = pubState.list;
  $v('homePubs').innerHTML = items.length
    ? items.slice(0, pubState.homeCount).map(p => pubCard(p, 'post')).join('')
    : '<p class="pub-empty">Aucune publication pour le moment. Soyez le premier à publier !</p>';
  stylePosts($v('homePubs'));
  $v('homeMore').classList.toggle('hidden', items.length <= pubState.homeCount);
}
function morePublications() { pubState.homeCount += 10; renderHomePubs(); }

// Met à jour le bas des cartes (sans interrompre une vidéo en cours)
function refreshFoot(kind, item) {
  document.querySelectorAll(`.pub-card[data-kind="${kind}"][data-id="${item.id}"] .pub-foot`).forEach(foot => {
    const open = !foot.querySelector('.pub-comments').classList.contains('hidden');
    foot.innerHTML = pubFoot(item);
    foot.querySelector('.pub-comments').classList.toggle('hidden', !open);
  });
}

async function sharePublication(kind, item) {
  const link = `${location.origin}/?${kind === 'video' ? 'video' : 'post'}=${item.id}`;
  if (navigator.share) {
    try { return await navigator.share({ title: 'Le Ba Bembe', text: (item.title || item.text || '').slice(0, 100), url: link }); }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(link); alert('🔗 Lien copié'); }
  catch { prompt('Copiez ce lien :', link); }
}

async function onPublicationAction(event) {
  const button = event.target.closest('[data-pact]');
  if (!button) return;
  const card = button.closest('.pub-card');
  const { kind, id } = card.dataset;
  const item = findItem(kind, id);
  if (!item) return;
  const action = button.dataset.pact;
  const url = apiPath(kind, id);
  try {
    if (action === 'toggle') return card.querySelector('.pub-comments').classList.toggle('hidden');
    if (action === 'share') return await sharePublication(kind, item);
    if (action === 'delete') {
      if (!confirm('Supprimer cette publication ? Cette action est définitive.')) return;
      await apiCall('DELETE', url);
      return await loadPublications();
    }
    let result;
    if (action === 'like') result = await apiCall('POST', `${url}/like`);
    if (action === 'comment') {
      const text = card.querySelector('.video-comment-form input').value.trim();
      if (!text) return;
      result = await apiCall('POST', `${url}/comments`, { text });
    }
    if (action === 'uncomment') result = await apiCall('DELETE', `${url}/comments/${encodeURIComponent(button.dataset.comment)}`);
    if (action === 'edit') {
      const text = prompt('Modifier le texte :', item.text);
      if (text === null) return;
      await apiCall('PUT', url, { text });
      return await loadPublications();
    }
    if (!result) return;
    const updated = result.publication || result.video;
    const list = kind === 'video' ? videoState.list : pubState.list;
    list[list.findIndex(x => x.id === id)] = updated;
    refreshFoot(kind, updated);
  } catch (e) { alert('❌ ' + e.message); }
}

// ---------- Écrire une publication ----------
// Les photos sont réduites sur le téléphone : envoi plus léger, sans la position GPS
async function shrinkPhoto(file) {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}

// ---------- Photo de profil ----------
// Carré centré de 512 px, comme une photo de profil
async function squarePhoto(file) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(image.width, image.height);
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 });
  canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 512, 512);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  return new File([blob], 'profil.jpg', { type: 'image/jpeg' });
}

// Affiche la nouvelle photo partout
function showMyPhoto(url) {
  currentUser.photoUrl = url;
  const me = users.find(u => u.id === currentUser.id);
  if (me) me.photoUrl = url;
  $v('userAvatar').innerHTML = avatarHTML(url, currentUser.name);
  $v('profAvatar').innerHTML = avatarHTML(url, currentUser.name);
  $v('profPhotoRemove').classList.toggle('hidden', !url);
  loadMembers();
}

async function changeProfilePhoto(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  const status = $v('profPhotoStatus');
  try {
    status.textContent = 'Préparation...';
    let square;
    try { square = await squarePhoto(file); } catch { throw new Error('Cette image ne peut pas être lue'); }
    const { uploadUrl, fields } = await apiCall('POST', '/api/me/photo/sign');
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('file', square);
    const uploaded = await sendToCloud(uploadUrl, form, p => { status.textContent = `Envoi : ${p} % (gardez la page ouverte)`; });
    const { photoUrl } = await apiCall('PUT', '/api/me/photo', { publicId: uploaded.public_id });
    showMyPhoto(photoUrl);
    status.textContent = '✅ Photo enregistrée';
    loadPublications();
  } catch (e) { status.textContent = '❌ ' + e.message; }
}

async function removeProfilePhoto() {
  if (!confirm('Retirer votre photo de profil ?')) return;
  try {
    await apiCall('DELETE', '/api/me/photo');
    showMyPhoto('');
    $v('profPhotoStatus').textContent = '';
    loadPublications();
  } catch (e) { alert('❌ ' + e.message); }
}

async function addPhotos(input) {
  const files = [...input.files];
  input.value = '';
  if (pubState.photos.length + files.length > MAX_PHOTOS) alert('4 photos au maximum par publication.');
  for (const file of files.slice(0, MAX_PHOTOS - pubState.photos.length)) {
    const small = await shrinkPhoto(file);
    pubState.photos.push({ file: small, preview: URL.createObjectURL(small) });
  }
  renderPhotoPreview();
}

function removePhoto(index) {
  URL.revokeObjectURL(pubState.photos.splice(index, 1)[0].preview);
  renderPhotoPreview();
}

function renderPhotoPreview() {
  $v('pubPreview').innerHTML = pubState.photos.map((p, i) => `<figure><img src="${p.preview}" alt="Photo choisie" onclick="editPhoto(${i})"><button type="button" class="photo-fx" onclick="editPhoto(${i})" aria-label="Améliorer">✨</button><button type="button" onclick="removePhoto(${i})" aria-label="Retirer">✕</button></figure>`).join('');
}

async function publish() {
  const text = $v('pubText').value.trim();
  if (pubState.busy) return;
  if (!text && !pubState.photos.length) return alert('Écrivez un texte ou ajoutez une photo');
  const status = $v('pubStatus');
  pubState.busy = true;
  const job = pubState.job = (pubState.job || 0) + 1;
  const cancelled = () => job !== pubState.job;
  $v('pubButton').disabled = true;
  try {
    const ids = [];
    for (const [i, photo] of pubState.photos.entries()) {
      // Une photo déjà envoyée (après un échec) n'est pas renvoyée
      if (!photo.publicId) {
        const { uploadUrl, fields } = await apiCall('POST', '/api/publications/sign');
        if (cancelled()) return;
        const form = new FormData();
        Object.entries(fields).forEach(([k, v]) => form.append(k, v));
        form.append('file', photo.file);
        photo.publicId = (await sendToCloud(uploadUrl, form, p => { status.textContent = `Envoi de la photo ${i + 1} : ${p} %`; }, xhr => { pubState.xhr = xhr; })).public_id;
      }
      ids.push(photo.publicId);
    }
    if (cancelled()) return;
    status.textContent = 'Publication...';
    pubState.sending = true; // trop tard pour annuler
    await apiCall('POST', '/api/publications', { text, photos: ids, visibility: $v('pubVisibility').value, style: postStyle });
    $v('pubText').value = '';
    pubState.photos.forEach(p => URL.revokeObjectURL(p.preview));
    pubState.photos = [];
    renderPhotoPreview();
    resetPostStyle();
    status.textContent = '✅ Publié. Visible sur l’accueil.';
    await loadPublications();
  } catch (e) {
    if (!cancelled()) status.textContent = '❌ ' + e.message;
  } finally {
    if (!cancelled()) {
      pubState.busy = pubState.sending = false;
      $v('pubButton').disabled = false;
    }
  }
}

// Vide la publication en préparation (et arrête l'envoi des photos)
function cancelPublication() {
  if (pubState.sending) return;
  if (!pubState.busy && !pubState.photos.length && !$v('pubText').value.trim()) return;
  if (!confirm('Annuler cette publication ? Le texte et les photos seront retirés.')) return;
  pubState.job = (pubState.job || 0) + 1;
  pubState.xhr?.abort();
  pubState.photos.forEach(p => URL.revokeObjectURL(p.preview));
  pubState.photos = [];
  pubState.busy = false;
  $v('pubButton').disabled = false;
  $v('pubText').value = '';
  renderPhotoPreview();
  resetPostStyle();
  $v('pubStatus').textContent = 'Publication annulée. Rien n’a été publié.';
}

function openTab(tab) {
  showSection('videos');
  showVideoTab(tab, document.querySelector(`[data-tab="${tab}"]`));
}
const openVideos = () => openTab('videos');
const openPublications = () => openTab('posts');

function writePublication() {
  openPublications();
  $v('pubText').focus();
}

// Ouvre la publication d'un lien partagé (après connexion)
async function openSharedPost() {
  const id = new URLSearchParams(location.search).get('post');
  if (!id) return;
  history.replaceState(history.state, '', location.pathname);
  await loadPublications();
  pubState.homeCount = pubState.list.length;
  renderHomePubs();
  const card = document.querySelector(`#homePubs .pub-card[data-id="${CSS.escape(id)}"]`);
  if (card) card.scrollIntoView({ block: 'center' });
  else alert('Cette publication n’est plus disponible.');
}

for (const id of ['homePubs', 'videoList']) $v(id).addEventListener('click', onPublicationAction);
