// ============================================================
// 📰 Actualités, anniversaires, vidéos les plus vues, assistant
// Utilise apiCall, esc, token, currentUser (index.html)
// ============================================================
const newsState = { items: [], region: 'est', topic: '', period: 'day', top: {} };
const $n = id => document.getElementById(id);
const TOPIC_NAMES = { '': 'Tout', politique: 'Politique', culture: 'Culture', education: 'Éducation', economie: 'Économie', religion: 'Religion', autres: 'Autres' };
const REGION_NAMES = { est: 'Est de la RDC', national: 'National', monde: 'Monde' };

function ago(iso) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
  if (minutes < 60) return `il y a ${minutes} min`;
  return minutes < 1440 ? `il y a ${Math.round(minutes / 60)} h` : `il y a ${Math.round(minutes / 1440)} j`;
}

const newsItem = i => `
  <div class="news-item">
    <span class="news-tag">${esc(REGION_NAMES[i.region])}</span><span class="news-tag">${esc(TOPIC_NAMES[i.topic])}</span>
    <h4><a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a></h4>
    <p>${esc(i.summary)}</p>
    <small style="color:#888;">📅 ${ago(i.date)} • ${esc(i.source)}</small>
    ${currentUser.role === 'admin' ? `<button class="video-action" data-hide="${esc(i.id)}" style="float:right;">Masquer</button>` : ''}
  </div>`;

function renderNews() {
  const list = newsState.items.filter(i => i.region === newsState.region && (!newsState.topic || i.topic === newsState.topic));
  $n('newsList').innerHTML = list.length ? list.slice(0, 30).map(newsItem).join('') : '<p>Aucun article pour ce choix pour le moment.</p>';
  renderUne(newsState.items);
  window.renderAside?.();
  // Accueil : l'est d'abord, puis le reste
  const home = [...newsState.items.filter(i => i.region === 'est').slice(0, 2), ...newsState.items.filter(i => i.region === 'national').slice(0, 2), ...newsState.items.filter(i => i.region === 'monde').slice(0, 1)];
  $n('homeNews').innerHTML = home.length ? home.map(newsItem).join('') : '<p>Les actualités seront bientôt disponibles.</p>';
  document.querySelectorAll('[data-region]').forEach(b => b.classList.toggle('active', b.dataset.region === newsState.region));
  document.querySelectorAll('[data-topic]').forEach(b => b.classList.toggle('active', b.dataset.topic === newsState.topic));
}

// ---------- À la une (carrousel de l'accueil) ----------
function renderUne(items) {
  // Les articles avec photo d'abord : l'est, le pays, puis le monde
  const best = region => items.filter(i => i.region === region).sort((a, b) => Boolean(b.image) - Boolean(a.image) || b.date.localeCompare(a.date));
  const list = [...best('est').slice(0, 2), ...best('national').slice(0, 2), ...best('monde').slice(0, 1)];
  const html = list.length
    ? list.map(i => `<a class="une-slide${i.image ? ' has-image' : ''}" href="${esc(i.link)}" target="_blank" rel="noopener">
        ${i.image ? `<img src="${esc(i.image)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('has-image'); this.remove()">` : ''}
        <span class="une-date">${ago(i.date)}</span><strong>${esc(i.title)}</strong><small>${esc(i.source)} • Lire l'article →</small></a>`).join('')
    : '<div class="une-slide une-wait">Les actualités seront bientôt disponibles.</div>';
  $n('une').innerHTML = html;
  $n('une').scrollLeft = 0;
  $n('uneDots').innerHTML = list.map((_, n) => `<i class="${n ? '' : 'on'}"></i>`).join('');
}
const uneIndex = () => Math.round($n('une').scrollLeft / ($n('une').clientWidth + 12));
let uneTouched = 0;
$n('une').addEventListener('pointerdown', () => { uneTouched = Date.now(); });
$n('une').addEventListener('scroll', () => [...$n('uneDots').children].forEach((dot, n) => dot.classList.toggle('on', n === uneIndex())), { passive: true });
setInterval(() => {
  const box = $n('une'), count = $n('uneDots').children.length;
  if (count < 2 || !box.clientWidth || document.hidden || Date.now() - uneTouched < 8000) return;
  box.scrollTo({ left: ((uneIndex() + 1) % count) * (box.clientWidth + 12), behavior: 'smooth' });
}, 5000);

function renderTop() {
  const list = newsState.top[newsState.period] || [];
  $n('topVideos').innerHTML = list.length
    ? list.map((v, i) => `<button class="call-member" data-video="${esc(v.id)}"><span class="user-avatar">${['🥇', '🥈', '🥉'][i]}</span><span><strong>${esc(v.title)}</strong><br><small>${esc(v.author)} • 👁️ ${v.views}</small></span></button>`).join('')
    : '<p>Aucune vidéo vue sur cette période.</p>';
  document.querySelectorAll('[data-period]').forEach(b => b.classList.toggle('active', b.dataset.period === newsState.period));
}

async function loadCommunity() {
  if (!token) return;
  try {
    const data = await apiCall('GET', '/api/community');
    newsState.top = data.top;
    $n('birthdays').innerHTML = data.birthdays.length
      ? data.birthdays.map(name => `<div class="news-item">🎂 <strong>Joyeux anniversaire, ${esc(name)} !</strong><br>Toute la communauté vous souhaite une belle journée.</div>`).join('')
      : "<p>Aucun anniversaire aujourd'hui.</p>";
    renderTop();
  } catch (e) { $n('birthdays').innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

async function loadNews() {
  if (!token) return;
  try {
    const data = await apiCall('GET', '/api/news');
    newsState.items = data.items;
    renderNews();
    if (data.config) {
      $n('aiSources').value = data.config.sources;
      $n('aiFrequency').value = data.config.frequency;
      $n('aiModeration').checked = data.config.moderation;
      $n('aiStatus').textContent = (data.updatedAt ? `Dernière mise à jour ${ago(data.updatedAt)}. ` : '') + (data.status || []).map(s => `${s.name} : ${s.error ? '❌ ' + s.error : s.count + ' articles'}`).join(' • ');
    }
  } catch (e) { $n('newsList').innerHTML = $n('homeNews').innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

async function saveAI(refreshNow) {
  const button = $n(refreshNow ? 'aiRefresh' : 'aiSave');
  button.disabled = true;
  try {
    await apiCall('PUT', '/api/news/settings', { sources: $n('aiSources').value, frequency: $n('aiFrequency').value, moderation: $n('aiModeration').checked });
    if (refreshNow) await apiCall('POST', '/api/news/refresh');
    await loadNews();
    if (!refreshNow) alert('✅ Configuration enregistrée');
  } catch (e) { alert('❌ ' + e.message); }
  finally { button.disabled = false; }
}

document.addEventListener('click', async event => {
  const t = event.target.closest('[data-region],[data-topic],[data-period],[data-hide],[data-video]');
  if (!t || !t.closest('#section-news, #section-home')) return;
  if (t.dataset.region) { newsState.region = t.dataset.region; renderNews(); }
  if (t.dataset.topic !== undefined) { newsState.topic = t.dataset.topic; renderNews(); }
  if (t.dataset.period) { newsState.period = t.dataset.period; renderTop(); }
  if (t.dataset.video) openFeed(t.dataset.video);
  if (t.dataset.hide && confirm('Masquer cet article pour tout le monde ?')) {
    try { await apiCall('DELETE', `/api/news/${encodeURIComponent(t.dataset.hide)}`); await loadNews(); }
    catch (e) { alert('❌ ' + e.message); }
  }
});

// ---------- Vœux à la première connexion ----------
async function loadGreetings() {
  try {
    const { greetings } = await apiCall('GET', '/api/greetings');
    if (!greetings.length) return;
    $n('greetingList').innerHTML = greetings.map(g => `<div class="greeting"><div class="greeting-icon">${g.icon}</div><h2>${esc(g.title)}</h2><p>${esc(g.text)}</p></div>`).join('');
    $n('greetingBox').dataset.ids = greetings.map(g => g.id).join(',');
    $n('greetingBox').classList.add('open');
  } catch (e) { console.warn('Vœux :', e.message); }
}

function closeGreetings() {
  const box = $n('greetingBox');
  box.classList.remove('open');
  apiCall('POST', '/api/greetings/seen', { ids: box.dataset.ids.split(',') }).catch(() => {});
}

// ---------- Langue de l'assistant : français au départ, puis celle des questions ----------
const AI_TEXT = {
  sw: { title: '🤖 Msaidizi wa Ba Bembe', status: 'Anapatikana kila wakati', ask: 'Uliza swali lako...', name: '🤖 Msaidizi', welcome: 'Jambo! 👋 Mimi ni msaidizi wa jumuiya ya Ba Bembe. Nikusaidie nini? Niulize swali lolote. Usiandike siri au taarifa binafsi.' },
  fr: { title: '🤖 Assistant Ba Bembe', status: 'Toujours disponible', ask: 'Posez votre question...', name: '🤖 Assistant', welcome: "Bonjour ! 👋 Je suis l'assistant de la communauté Ba Bembe. Comment puis-je vous aider ? Posez-moi toute question. N'écrivez pas d'informations privées." },
  en: { title: '🤖 Ba Bembe Assistant', status: 'Always available', ask: 'Ask your question...', name: '🤖 Assistant', welcome: 'Hello! 👋 I am the Ba Bembe community assistant. How can I help you? Please do not write private information.' }
};
let aiLanguage = 'fr';
let aiHistory = []; // derniers échanges avec l'IA, pour suivre la conversation
let aiOwner = null;
function setAILanguage(lang) {
  aiLanguage = AI_TEXT[lang] ? lang : 'fr';
  const text = AI_TEXT[aiLanguage];
  $n('aiTitle').textContent = text.title;
  $n('aiState').textContent = text.status;
  $n('aiInput').placeholder = text.ask;
  $n('aiWelcome').innerHTML = `<strong>${text.name}</strong><br>${esc(text.welcome)}`;
}

async function sendAIMessage() {
  const input = $n('aiInput');
  const q = input.value.trim();
  if (!q) return;
  const box = $n('aiMessages');
  box.insertAdjacentHTML('beforeend', `<div class="message sent">${esc(q)}</div>`);
  input.value = '';
  if (aiOwner !== token) { aiOwner = token; aiHistory = []; } // autre compte : nouvelle conversation
  box.insertAdjacentHTML('beforeend', '<div class="message received" id="aiPending">…</div>');
  box.scrollTop = box.scrollHeight;
  let html;
  try {
    const r = await apiCall('POST', '/api/ai/ask', { q, lang: aiLanguage, history: aiHistory });
    if (r.ai) aiHistory = [...aiHistory, { role: 'user', text: q }, { role: 'ai', text: r.text.slice(0, 2000) }].slice(-6);
    if (r.lang !== aiLanguage) setAILanguage(r.lang); // on continue dans la langue de la question
    html = `<span style="white-space:pre-wrap">${esc(r.text)}</span>` + r.links.map(l => `<br>• <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>`).join('');
  } catch (e) { html = '❌ ' + esc(e.message); }
  $n('aiPending')?.remove();
  box.insertAdjacentHTML('beforeend', `<div class="message received"><strong>${AI_TEXT[aiLanguage].name}</strong><br>${html}</div>`);
  box.scrollTop = box.scrollHeight;
}

setAILanguage('fr');
