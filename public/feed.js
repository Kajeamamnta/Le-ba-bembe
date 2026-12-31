// ============================================================
// ▶️ Lecteur vertical plein écran (vidéos courtes)
// Utilise videoState (videos.js), apiCall / esc / token (index.html)
// ============================================================
const feed = { items: [], current: null, muted: false, observer: null, commentsFor: null, toastTimer: null };

const feedIcon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  like: 'M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.9 1.2 5.2 3 1.3-1.8 3.1-3 5.2-3 3.800 0 5.900 3.900 4.400 7.200C19.500 16.400 12 21 12 21z',
  comment: 'M12 3C6.500 3 2 6.700 2 11.300c0 2.600 1.400 4.900 3.700 6.400L5 22l4.800-2.700c.700.100 1.400.200 2.200.200 5.500 0 10-3.700 10-8.200S17.500 3 12 3z',
  share: 'M14 4l8 7.500-8 7.500v-4.500C8 14.500 4.500 16.500 2 20c.500-6 4-10.500 12-11.500V4z',
  download: 'M11 3h2v10.200l3.600-3.600L18 11l-6 6-6-6 1.400-1.400 3.600 3.600V3zM4 19h16v2H4z'
};
const shortCount = n => (n < 1000 ? String(n) : (n / 1000).toFixed(1).replace('.0', '') + ' k');

async function openFeed(startId) {
  if (!token) return;
  const box = $v('feed');
  if (box.classList.contains('open')) return;
  document.querySelectorAll('#videoList video, #homePubs video').forEach(v => v.pause());
  $v('chatWidget').classList.remove('active');
  $v('aiWidget').classList.remove('active');
  box.classList.add('open');
  document.body.style.overflow = 'hidden';
  history.pushState({ feed: true }, ''); // le bouton « retour » du téléphone ferme le lecteur
  $v('feedScroll').innerHTML = '<div class="feed-empty">Chargement...</div>';
  try {
    const data = await apiCall('GET', '/api/videos');
    videoState.list = data.videos;
    videoState.ready = data.ready;
    if (!box.classList.contains('open')) return;
    feed.items = data.videos.filter(v => v.visibility === 'public' || v.id === startId);
    renderFeed(startId);
  } catch (e) { $v('feedScroll').innerHTML = `<div class="feed-empty">❌ ${esc(e.message)}</div>`; }
}

function renderFeed(startId) {
  const scroll = $v('feedScroll');
  if (!feed.items.length) {
    scroll.innerHTML = `<div class="feed-empty">
      <p>${videoState.ready ? 'Aucune vidéo pour le moment.' : "Le stockage des vidéos n'est pas encore activé."}</p>
      ${videoState.ready ? '<button class="btn btn-primary" style="width:auto;" data-feed="add">➕ Publier la première</button>' : ''}</div>`;
    return;
  }
  const action = (name, label, count) => `<button class="feed-btn" data-feed="${name}" aria-label="${label}">${feedIcon(ICONS[name])}<span>${count}</span></button>`;
  scroll.innerHTML = feed.items.map(v => `
    <div class="feed-slide" data-id="${esc(v.id)}">
      <video playsinline loop preload="none" data-filter="${esc(v.filter)}" poster="${esc(v.url.replace('/video/upload/', '/video/upload/so_0/').replace(/\.\w+$/, '.jpg'))}" data-src="${esc(v.url)}"></video>
      <div class="feed-paused">▶</div>
      <div class="feed-info"><strong>@${esc(v.author)}</strong><p>${esc(v.title)}</p><small>👁️ ${shortCount(v.views || 0)} vues</small></div>
      <div class="feed-side">
        <div class="feed-avatar">${avatarHTML(v.avatar, v.author)}</div>
        ${action('like', "J'aime", shortCount(v.likes))}
        ${action('comment', 'Commenter', shortCount(v.comments.length))}
        ${action('share', 'Partager', 'Partager')}
        ${action('download', 'Télécharger', 'Télécharger')}
      </div>
      <div class="feed-progress"><i></i></div>
    </div>`).join('');

  scroll.querySelectorAll('.feed-slide').forEach(slide => {
    const video = slide.querySelector('video');
    video.addEventListener('timeupdate', () => { slide.querySelector('.feed-progress i').style.width = `${(video.currentTime / video.duration) * 100 || 0}%`; });
    video.addEventListener('play', () => slide.classList.remove('paused'));
    video.addEventListener('pause', () => slide.classList.toggle('paused', slide === feed.current));
    feed.observer.observe(slide);
    updateSlide(feed.items.find(v => v.id === slide.dataset.id));
  });
  const start = startId && scroll.querySelector(`[data-id="${CSS.escape(startId)}"]`);
  scroll.scrollTop = start ? start.offsetTop : 0;
}

// Ne charge que la vidéo affichée et ses voisines (économie de données)
function activateSlide(slide) {
  if (slide === feed.current) return;
  feed.current = slide;
  closeComments();
  const slides = [...$v('feedScroll').querySelectorAll('.feed-slide')];
  const index = slides.indexOf(slide);
  slides.forEach((s, i) => {
    const video = s.querySelector('video');
    if (i !== index) video.pause();
    if (Math.abs(i - index) <= 1) {
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      video.preload = i === index ? 'auto' : 'metadata';
    } else if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
  });
  const video = slide.querySelector('video');
  // Comptée comme vue après 3 secondes à l'écran
  setTimeout(() => { if (feed.current === slide && !video.paused) countView(slide.dataset.id); }, 3000);
  video.currentTime = 0;
  video.muted = feed.muted;
  video.play().catch(() => {
    // Certains téléphones n'autorisent que la lecture sans le son au départ
    setMuted(true);
    video.play().catch(() => slide.classList.add('paused'));
  });
}

function setMuted(muted) {
  feed.muted = muted;
  $v('feedSound').textContent = muted ? '🔇' : '🔊';
  if (feed.current) feed.current.querySelector('video').muted = muted;
}

function updateSlide(video) {
  videoState.list = videoState.list.map(v => (v.id === video.id ? video : v));
  feed.items = feed.items.map(v => (v.id === video.id ? video : v));
  const slide = $v('feedScroll').querySelector(`[data-id="${CSS.escape(video.id)}"]`);
  if (!slide) return;
  const like = slide.querySelector('[data-feed=like]');
  like.classList.toggle('on', video.liked);
  like.querySelector('span').textContent = shortCount(video.likes);
  slide.querySelector('[data-feed=comment] span').textContent = shortCount(video.comments.length);
}

async function feedPost(video, path, body, method = 'POST') {
  try {
    const result = await apiCall(method, `/api/videos/${encodeURIComponent(video.id)}/${path}`, body);
    updateSlide(result.video);
    if (feed.commentsFor === video.id) renderComments();
    return true;
  } catch (e) { feedToast('❌ ' + e.message); return false; }
}

function feedToast(message) {
  const toast = $v('feedToast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(feed.toastTimer);
  feed.toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

async function shareVideo(video) {
  const link = `${location.origin}/?video=${video.id}`;
  if (navigator.share) {
    try { await navigator.share({ title: video.title, text: 'Regarde cette vidéo sur Le Ba Bembe', url: link }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(link); feedToast('🔗 Lien copié'); }
  catch { prompt('Copiez ce lien :', link); }
}

function renderComments() {
  const video = feed.items.find(v => v.id === feed.commentsFor);
  if (!video) return;
  $v('feedCommentsTitle').textContent = `${video.comments.length} commentaire${video.comments.length > 1 ? 's' : ''}`;
  $v('feedCommentsList').innerHTML = video.comments.length ? video.comments.map(c => `
    <div class="feed-comment">
      <div class="feed-avatar small">${esc(c.author.charAt(0).toUpperCase())}</div>
      <div><strong>${esc(c.author)}</strong><br>${esc(c.text)}</div>
      ${c.canDelete ? `<button data-comment="${esc(c.id)}" aria-label="Supprimer le commentaire">✕</button>` : ''}
    </div>`).join('') : '<p class="feed-none">Soyez le premier à commenter.</p>';
}

function openComments(id) { feed.commentsFor = id; renderComments(); $v('feedComments').classList.add('open'); }
function closeComments() { feed.commentsFor = null; $v('feedComments').classList.remove('open'); }

function hideFeed() {
  const box = $v('feed');
  if (!box.classList.contains('open')) return;
  closeComments();
  feed.observer.disconnect();
  feed.current = null;
  $v('feedScroll').querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
  $v('feedScroll').innerHTML = '';
  box.classList.remove('open');
  document.body.style.overflow = '';
  if (!$v('section-videos').classList.contains('hidden')) loadVideos();
}
const closeFeed = () => (history.state?.feed ? history.back() : hideFeed());
window.addEventListener('popstate', hideFeed);

feed.observer = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.6) activateSlide(e.target); });
}, { root: $v('feedScroll'), threshold: 0.6 });

let lastTap = 0, tapTimer = null;
$v('feedScroll').addEventListener('click', event => {
  const button = event.target.closest('[data-feed]');
  if (button?.dataset.feed === 'add') { closeFeed(); setTimeout(openVideos, 100); return; }
  const slide = event.target.closest('.feed-slide');
  if (!slide) return;
  const video = feed.items.find(v => v.id === slide.dataset.id);
  if (button) {
    const name = button.dataset.feed;
    if (name === 'like') feedPost(video, 'like');
    if (name === 'comment') openComments(video.id);
    if (name === 'share') shareVideo(video);
    if (name === 'download') {
      feedToast('⬇️ Téléchargement...');
      apiCall('GET', `/api/videos/${encodeURIComponent(video.id)}/download`)
        .then(r => { location.href = r.url; }).catch(e => feedToast('❌ ' + e.message));
    }
    return;
  }
  if (feed.commentsFor) { closeComments(); return; }
  const player = slide.querySelector('video');
  // Un appui : pause / lecture. Deux appuis rapides : J'aime
  if (Date.now() - lastTap < 300) {
    clearTimeout(tapTimer);
    lastTap = 0;
    const heart = document.createElement('div');
    heart.className = 'feed-heart';
    heart.textContent = '❤️';
    slide.appendChild(heart);
    setTimeout(() => heart.remove(), 800);
    const fresh = feed.items.find(v => v.id === slide.dataset.id);
    if (!fresh.liked) feedPost(fresh, 'like');
    return;
  }
  lastTap = Date.now();
  tapTimer = setTimeout(() => (player.paused ? player.play().catch(() => {}) : player.pause()), 300);
});

$v('feedCommentsList').addEventListener('click', event => {
  const button = event.target.closest('[data-comment]');
  const video = feed.items.find(v => v.id === feed.commentsFor);
  if (button && video) feedPost(video, `comments/${encodeURIComponent(button.dataset.comment)}`, undefined, 'DELETE');
});

$v('feedCommentForm').addEventListener('submit', async event => {
  event.preventDefault();
  const input = $v('feedCommentInput');
  const video = feed.items.find(v => v.id === feed.commentsFor);
  const text = input.value.trim();
  if (!video || !text) return;
  if (await feedPost(video, 'comments', { text })) input.value = '';
});
