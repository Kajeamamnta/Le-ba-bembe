// ============================================================
// 💬 Tchat : général, clan et privé
// Utilise socket, users, currentUser, esc (index.html) et les appels (calls.js)
// ============================================================
const chat = { scope: 'general', to: null, unread: {}, request: 0, owner: null };
const $t = id => document.getElementById(id);
const chatTarget = () => ({ scope: chat.scope, to: chat.to });
const memberName = id => users.find(u => u.id === id)?.name || 'Membre';
// Même règle que sur le serveur (chat.js)
const clanKey = name => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^clan /, '');

function openChat(scope, to = null) {
  Object.assign(chat, { scope, to });
  if (voice.recorder) stopVoice(false); // un vocal commencé ne change pas de destinataire
  const list = scope === 'private' && !to;
  if (to) delete chat.unread[to];
  document.querySelectorAll('.chat-tabs button').forEach(b => b.classList.toggle('active', b.dataset.scope === scope));
  $t('chatTitle').textContent = scope === 'general' ? '💬 Tchat communautaire' : scope === 'clan' ? `👨‍👩‍👧 Clan ${currentUser.clan || ''}`.trim() : to ? `👤 ${memberName(to)}` : '👤 Messages privés';
  $t('chatPeople').classList.toggle('hidden', !list);
  $t('chatBack').classList.toggle('hidden', !to);
  $t('chatMessages').classList.toggle('hidden', list);
  $t('chatInputBar').classList.toggle('hidden', list);
  // Appels et vocaux : clan et privé seulement
  const calls = (scope === 'clan' && Boolean(clanKey(currentUser.clan))) || Boolean(to);
  document.querySelectorAll('.chat-call, .chat-mic').forEach(b => b.classList.toggle('hidden', !calls));
  showUnread();
  $t('chatMessages').innerHTML = '';
  if (list) return renderPeople();
  const request = ++chat.request;
  socket?.emit('chat:open', chatTarget(), result => {
    if (request !== chat.request) return; // on a déjà changé de discussion
    $t('chatMessages').innerHTML = result.error ? `<div class="message received">${esc(result.error)}</div>` : '';
    result.messages?.forEach(addMessage);
  });
}

function renderPeople() {
  const search = $t('chatSearch').value.toLowerCase();
  const others = users.filter(u => u.id !== currentUser.id && u.isActive !== false && u.name.toLowerCase().includes(search))
    .sort((a, b) => (chat.unread[b.id] || 0) - (chat.unread[a.id] || 0) || onlineIds.includes(b.id) - onlineIds.includes(a.id) || a.name.localeCompare(b.name));
  $t('chatPeopleList').innerHTML = others.map(u => `<button class="call-member" data-id="${esc(u.id)}"><span class="user-avatar">${esc(u.name.charAt(0).toUpperCase())}</span>${esc(u.name)}${chat.unread[u.id] ? `<b>${chat.unread[u.id]}</b>` : ''}<i class="${onlineIds.includes(u.id) ? '' : 'off'}"></i></button>`).join('') || '<p>Aucun membre.</p>';
}
$t('chatPeopleList').addEventListener('click', e => {
  const button = e.target.closest('.call-member');
  if (button) openChat('private', button.dataset.id);
});

// Depuis la page « Membres »
async function writeTo(id) {
  if (!$t('chatWidget').classList.contains('active')) toggleChat();
  openChat('private', id);
}

function showUnread() {
  $t('chatUnread').textContent = Object.values(chat.unread).reduce((a, b) => a + b, 0) || '';
}

function toggleChat() {
  const open = $t('chatWidget').classList.toggle('active');
  $t('aiWidget').classList.remove('active');
  if (open) openChat(chat.scope, chat.to);
}

function addMessage(m) {
  const msgs = $t('chatMessages');
  const mine = m.userId === currentUser.id;
  // insertAdjacentHTML : n'interrompt pas un message vocal en cours d'écoute
  const content = m.audio ? `<audio controls preload="none" src="${esc(m.audio)}"></audio><small>🎤 ${Math.floor((m.duration || 0) / 60)}:${String((m.duration || 0) % 60).padStart(2, '0')}</small>` : esc(m.text);
  msgs.insertAdjacentHTML('beforeend', `<div class="message ${mine ? 'sent' : 'received'}">${mine ? '' : `<strong>${esc(m.author)}</strong><br>`}${content}</div>`);
  msgs.scrollTop = msgs.scrollHeight;
}

async function onMessage(m) {
  const other = m.to ? (m.userId === currentUser.id ? m.to : m.userId) : null;
  const here = m.to ? chat.scope === 'private' && chat.to === other : m.clan ? chat.scope === 'clan' : chat.scope === 'general';
  const visible = $t('chatWidget').classList.contains('active');
  if (here && visible) return addMessage(m);
  if (!m.to || m.userId === currentUser.id) return;
  if (!users.some(u => u.id === other)) await refreshUsers();
  chat.unread[other] = (chat.unread[other] || 0) + 1;
  showUnread();
  if (chat.scope === 'private' && !chat.to) renderPeople();
  if (!visible) $t('chatToggle').textContent = '📩';
}
$t('chatToggle').addEventListener('click', () => { $t('chatToggle').textContent = '💬'; });

async function refreshUsers() {
  try { users = (await apiCall('GET', '/api/users')).users.map(withName); } catch {}
}

function chatCall(type) {
  if (chat.scope === 'private' && chat.to) {
    if (!onlineIds.includes(chat.to)) return alert("❌ Ce membre n'est pas en ligne");
    call.video = type === 'video';
    return callMember(chat.to, type);
  }
  if (chat.scope === 'clan') startCall(type, clanKey(currentUser.clan));
}

function connectChat() {
  if (chat.owner !== currentUser.id) Object.assign(chat, { owner: currentUser.id, scope: 'general', to: null, unread: {} });
  socket = io({ auth: { token } });
  bindCalls(socket);
  socket.on('connect', () => { if ($t('chatWidget').classList.contains('active')) openChat(chat.scope, chat.to); });
  socket.on('new-message', onMessage);
  socket.on('users-online', ids => {
    $t('onlineCount').textContent = ids.length;
    if (chat.scope === 'private' && !chat.to) refreshUsers().then(renderPeople);
  });
}

function sendMessage() {
  const input = $t('chatInput');
  const text = input.value.trim();
  if (!text || !socket) return;
  socket.emit('send-message', { ...chatTarget(), text }, result => { if (result?.error) alert('❌ ' + result.error); });
  input.value = '';
}
