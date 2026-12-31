// ============================================================
// 🎬 Espace vidéos (interface)
// Utilise api/esc/token définis dans index.html
// ============================================================
const videoState = { list: [], tab: 'posts', ready: false, maxMb: 100, maxSeconds: 1800, settings: { defaultVisibility: 'public' }, only: null };
const $v = id => document.getElementById(id);

async function loadVideos() {
  if (!token) return;
  try {
    const data = await apiCall('GET', '/api/videos');
    Object.assign(videoState, { list: data.videos, ready: data.ready, maxMb: data.maxMb, maxSeconds: data.maxSeconds, settings: data.settings });
    $v('videoLimit').textContent = `30 minutes et ${data.maxMb} Mo maximum (MP4, MOV ou WebM).`;
    setVideoTitle();
    $v('videoUploadButton').disabled = !data.ready;
    $v('videoVisibility').value = data.settings.defaultVisibility;
    $v('videoDefaultVisibility').value = data.settings.defaultVisibility;
    renderVideos();
  } catch (e) { $v('videoList').innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

function showVideoTab(tab, btn) {
  videoState.tab = tab;
  videoState.only = null;
  document.querySelectorAll('.video-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  $v('videoSettingsBox').classList.toggle('hidden', tab !== 'settings');
  $v('videoUploadBox').classList.toggle('hidden', tab !== 'videos');
  $v('composer').classList.toggle('hidden', tab !== 'posts');
  setVideoTitle();
  renderVideos();
}

// La page sert aux textes et photos (« Mes Publications ») et aux vidéos
function setVideoTitle() {
  window.renderMyHeader?.();
  const posts = videoState.tab === 'posts';
  $v('videoHeading').textContent = posts ? '📝 Mes Publications' : '🎬 Vidéos';
  if (!$v('section-videos').classList.contains('hidden')) $v('appTitle').textContent = posts ? 'Mes Publications' : 'Vidéos';
  $v('videoNotReady').classList.toggle('hidden', posts || videoState.ready);
}

function videoCard(v) {
  const poster = v.url.replace('/video/upload/', '/video/upload/so_0/').replace(/\.\w+$/, '.jpg');
  const minutes = `${Math.floor(v.duration / 60)}:${String(Math.floor(v.duration % 60)).padStart(2, '0')}`;
  return `
    <div class="card video-card" data-id="${esc(v.id)}" style="cursor:default;">
      <video controls playsinline preload="none" data-filter="${esc(v.filter)}" poster="${esc(poster)}" src="${esc(v.url)}"></video>
      <div class="card-content">${videoDetails(v, minutes)}</div>
    </div>`;
}

function videoDetails(v, minutes) {
  const b = (action, label, on) => `<button class="video-action${on ? ' on' : ''}" data-action="${action}">${label}</button>`;
  minutes = minutes || `${Math.floor(v.duration / 60)}:${String(Math.floor(v.duration % 60)).padStart(2, '0')}`;
  return `
    ${v.repostedBy ? `<small>🔁 Republié par ${esc(v.repostedBy)}</small>` : ''}
    <h3>${esc(v.title)}</h3>
    <p>${esc(v.author)} • ${minutes} • ${v.visibility === 'public' ? '🌍 Tous les membres' : '🔒 Privée'}</p>
    <div class="video-actions">
      ${b('like', `${v.liked ? '❤️' : '🤍'} J'aime ${v.likes}`, v.liked)}
      ${v.visibility === 'public' ? b('repost', `🔁 Republier ${v.reposts}`, v.reposted) : ''}
      ${b('save', v.saved ? '☁️ Enregistrée' : '☁️ Enregistrer', v.saved)}
      ${b('copy', '🔗 Copier le lien')}
      ${b('download', '⬇️ Télécharger')}
      ${v.mine ? b('rename', '✏️ Titre') + b('visibility', v.visibility === 'public' ? '🔒 Rendre privée' : '🌍 Rendre visible') : ''}
      ${v.canDelete ? b('delete', '🗑️ Supprimer') : ''}
    </div>
    <details class="video-comments">
      <summary>💬 Commentaires (${v.comments.length})</summary>
      ${v.comments.map(c => `<div class="video-comment"><strong>${esc(c.author)}</strong> ${esc(c.text)}
        ${c.canDelete ? `<button class="video-action" data-action="uncomment" data-comment="${esc(c.id)}" aria-label="Supprimer le commentaire">✕</button>` : ''}</div>`).join('')}
      <div class="video-comment-form"><input type="text" maxlength="500" placeholder="Votre commentaire..."><button class="video-action" data-action="comment">Envoyer</button></div>
    </details>`;
}

function renderVideos() {
  window.renderMyHeader?.();
  const { list, tab, only } = videoState;
  const shown = only ? list.filter(v => v.id === only)
    : tab === 'mine' || tab === 'settings' ? list.filter(v => v.mine)
    : tab === 'saved' ? list.filter(v => v.saved)
    : list;
  if (tab === 'posts' && !only) {
    const posts = pubState.list.filter(p => p.mine);
    $v('videoList').innerHTML = posts.length ? posts.map(p => pubCard(p, 'post')).join('') : '<p>Aucune publication pour le moment.</p>';
  } else $v('videoList').innerHTML = shown.length ? shown.map(videoCard).join('') : '<p>Aucune vidéo pour le moment.</p>';
  stylePosts($v('videoList'));
  renderHomePubs();
}

// Met à jour une seule carte sans arrêter la lecture
function refreshCard(video) {
  videoState.list = videoState.list.map(v => (v.id === video.id ? video : v));
  const card = document.querySelector(`.video-card[data-id="${video.id}"]`);
  if (!card) return;
  const open = card.querySelector('details').open;
  card.querySelector('.card-content').innerHTML = videoDetails(video);
  card.querySelector('details').open = open;
}

async function onVideoAction(event) {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const card = button.closest('.video-card');
  const video = videoState.list.find(v => v.id === card.dataset.id);
  const url = `/api/videos/${encodeURIComponent(video.id)}`;
  const action = button.dataset.action;
  try {
    if (action === 'copy') {
      const link = `${location.origin}/?video=${video.id}`;
      try { await navigator.clipboard.writeText(link); alert('🔗 Lien copié'); }
      catch { prompt('Copiez ce lien :', link); }
      return;
    }
    if (action === 'download') { location.href = (await apiCall('GET', `${url}/download`)).url; return; }
    if (action === 'delete') {
      if (!confirm(`Supprimer « ${video.title} » ? Cette action est définitive.`)) return;
      await apiCall('DELETE', url);
      await loadVideos();
      return;
    }
    let result;
    if (['like', 'save', 'repost'].includes(action)) result = await apiCall('POST', `${url}/${action}`);
    if (action === 'visibility') result = await apiCall('PUT', url, { visibility: video.visibility === 'public' ? 'private' : 'public' });
    if (action === 'rename') {
      const title = prompt('Nouveau titre :', video.title);
      if (!title || !title.trim()) return;
      result = await apiCall('PUT', url, { title });
    }
    if (action === 'comment') {
      const text = card.querySelector('.video-comment-form input').value.trim();
      if (!text) return;
      result = await apiCall('POST', `${url}/comments`, { text });
    }
    if (action === 'uncomment') result = await apiCall('DELETE', `${url}/comments/${encodeURIComponent(button.dataset.comment)}`);
    if (result) refreshCard(result.video);
  } catch (e) { alert('❌ ' + e.message); }
}

// Durée lue sur le téléphone avant l'envoi (null si illisible : le serveur vérifiera)
function readDuration(file) {
  return new Promise(resolve => {
    const el = document.createElement('video');
    const src = URL.createObjectURL(file);
    const done = value => { clearTimeout(timer); URL.revokeObjectURL(src); resolve(value); };
    const timer = setTimeout(() => done(null), 8000);
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => done(null);
    el.src = src;
  });
}

function sendToCloud(url, form, onProgress, onStart) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.upload.onprogress = e => e.lengthComputable && onProgress(Math.round(e.loaded / e.total * 100));
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch {}
      xhr.status === 200 ? resolve(data) : reject(new Error(data.error?.message || "L'envoi a échoué"));
    };
    xhr.onerror = () => reject(new Error('Connexion interrompue'));
    xhr.onabort = () => reject(new Error('Envoi annulé'));
    xhr.send(form);
    onStart?.(xhr);
  });
}

async function uploadVideo(event) {
  event.preventDefault();
  const file = videoState.recording || $v('videoFile').files[0];
  if (!file) return;
  const button = $v('videoUploadButton');
  const status = $v('videoStatus');
  const job = videoState.job = (videoState.job || 0) + 1;
  const cancelled = () => job !== videoState.job; // « Annuler » pendant l'envoi
  button.disabled = true;
  $v('videoCancel').classList.remove('hidden');
  try {
    if (file.size > videoState.maxMb * 1024 * 1024) throw new Error(`Fichier trop lourd : ${Math.ceil(file.size / 1048576)} Mo (maximum ${videoState.maxMb} Mo).`);
    const duration = await readDuration(file);
    if (duration > videoState.maxSeconds) throw new Error('La vidéo dépasse 30 minutes.');
    if (cancelled()) return;
    status.textContent = 'Préparation...';
    const { uploadUrl, fields } = await apiCall('POST', '/api/videos/sign');
    if (cancelled()) return;
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('file', file);
    const uploaded = await sendToCloud(uploadUrl, form, p => { status.textContent = `Envoi : ${p} % (gardez la page ouverte)`; }, xhr => { videoState.xhr = xhr; });
    if (cancelled()) return;
    $v('videoCancel').classList.add('hidden'); // trop tard pour annuler
    status.textContent = 'Publication...';
    await apiCall('POST', '/api/videos', { publicId: uploaded.public_id, title: $v('videoTitle').value, visibility: $v('videoVisibility').value, filter: videoState.filter });
    $v('videoForm').reset();
    setRecording(null);
    status.textContent = '✅ Vidéo publiée';
    await loadVideos();
  } catch (e) {
    if (!cancelled()) status.textContent = '❌ ' + e.message;
  } finally { if (!cancelled()) button.disabled = !videoState.ready; }
}

// Abandonne la vidéo choisie ou l'envoi en cours : rien n'est publié
function cancelVideo() {
  videoState.job = (videoState.job || 0) + 1;
  videoState.xhr?.abort();
  $v('videoForm').reset();
  $v('videoVisibility').value = videoState.settings.defaultVisibility;
  setRecording(null);
  $v('videoUploadButton').disabled = !videoState.ready;
  $v('videoStatus').textContent = 'Publication annulée. Rien n’a été publié.';
}

async function saveVideoSettings() {
  try {
    await apiCall('PUT', '/api/videos-settings', { defaultVisibility: $v('videoDefaultVisibility').value, applyToAll: $v('videoApplyAll').checked });
    $v('videoApplyAll').checked = false;
    await loadVideos();
    alert('✅ Paramètres enregistrés');
  } catch (e) { alert('❌ ' + e.message); }
}

// Ouvre la vidéo d'un lien copié (après connexion)
function openSharedVideo() {
  const id = new URLSearchParams(location.search).get('video');
  if (!id) return;
  history.replaceState(history.state, '', location.pathname);
  openFeed(id);
}

$v('videoList').addEventListener('click', onVideoAction);

const countView = id => apiCall('POST', `/api/videos/${encodeURIComponent(id)}/view`).catch(() => {});
$v('videoList').addEventListener('play', e => countView(e.target.closest('.video-card').dataset.id), true);
