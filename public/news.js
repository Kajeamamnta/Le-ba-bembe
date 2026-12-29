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
  // Accueil : l'est d'abord, puis le reste
  const home = [...newsState.items.filter(i => i.region === 'est').slice(0, 2), ...newsState.items.filter(i => i.region === 'national').slice(0, 2), ...newsState.items.filter(i => i.region === 'monde').slice(0, 1)];
  $n('homeNews').innerHTML = home.length ? home.map(newsItem).join('') : '<p>Les actualités seront bientôt disponibles.</p>';
  document.querySelectorAll('[data-region]').forEach(b => b.classList.toggle('active', b.dataset.region === newsState.region));
  document.querySelectorAll('[data-topic]').forEach(b => b.classList.toggle('active', b.dataset.topic === newsState.topic));
}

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

async function sendAIMessage() {
  const input = $n('aiInput');
  const q = input.value.trim();
  if (!q) return;
  const box = $n('aiMessages');
  box.insertAdjacentHTML('beforeend', `<div class="message sent">${esc(q)}</div>`);
  input.value = '';
  let html;
  try {
    const r = await apiCall('POST', '/api/ai/ask', { q });
    html = esc(r.text) + r.links.map(l => `<br>• <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>`).join('');
  } catch (e) { html = '❌ ' + esc(e.message); }
  box.insertAdjacentHTML('beforeend', `<div class="message received"><strong>🤖 Assistant</strong><br>${html}</div>`);
  box.scrollTop = box.scrollHeight;
}
