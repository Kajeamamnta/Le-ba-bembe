// ============================================================
// ✉️ Messagerie de l'administrateur + boîtes de dialogue des membres
// Utilise apiCall, users, currentUser, token, esc (index.html)
// ============================================================
const mailState = { data: null, folder: 'inbox', open: null, draft: null, busy: false };
const $m = id => document.getElementById(id);
const FOLDERS = { inbox: '📥 Réception', sent: '📤 Envoyés', drafts: '📝 Brouillons', trash: '🗑️ Corbeille', popups: '💬 Dialogues' };
const when = iso => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
// Date ISO -> valeur d'un champ « datetime-local » (heure du téléphone)
const localValue = iso => (iso ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

async function loadMail() {
  try {
    mailState.data = await apiCall('GET', '/api/mail');
    mailState.open = null;
    renderMail();
  } catch (e) { $m('admin-mail').innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

function renderMail() {
  const { data, folder, open } = mailState;
  const unread = data.messages.filter(m => m.folder === 'inbox' && !m.read).length;
  const head = `<p class="mail-address">${data.ready ? `Adresse du site : <strong>${esc(data.address || 'non indiquée')}</strong>` : '⚠️ E-mail pas encore relié. Les boîtes de dialogue fonctionnent déjà.'}</p>
    <div class="mail-bar"><button class="btn btn-primary" data-act="new">✏️ Nouveau message</button><button class="btn btn-secondary" data-act="refresh">🔄 Actualiser</button></div>
    <div class="admin-tabs">${Object.entries(FOLDERS).map(([k, label]) => `<button class="admin-tab${k === folder ? ' active' : ''}" data-folder="${k}">${label}${k === 'inbox' && unread ? ` (${unread})` : ''}</button>`).join('')}</div>`;
  let body;
  if (folder === 'popups') {
    body = data.announcements.map(a => `<div class="mail-item"><strong>${esc(a.title)}</strong>
      <small>${a.to === 'all' ? 'Tous les membres' : `${a.to.length} membre(s)`} · à partir du ${when(a.showAt)}${a.expiresAt ? ` jusqu'au ${when(a.expiresAt)}` : ''} · vu par ${a.seenBy.length}</small>
      <button class="btn btn-danger" data-act="cancel" data-id="${a.id}">Supprimer</button></div>`).join('');
  } else if (open) {
    const m = data.messages.find(x => x.id === open);
    body = `<button class="btn btn-secondary" data-act="back">← Retour</button>
      <h4>${esc(m.subject)}</h4><small>${m.folder === 'inbox' || m.prevFolder === 'inbox' ? `De : ${esc(m.fromName)} &lt;${esc(m.from)}&gt;` : `À : ${esc(recipients(m))}`} · ${when(m.date)}</small>
      <div class="mail-text">${esc(m.text)}</div>
      <div class="mail-bar">${m.folder === 'inbox' ? `<button class="btn btn-primary" data-act="reply" data-id="${m.id}">↩️ Répondre</button>` : ''}${m.folder === 'trash' ? `<button class="btn btn-secondary" data-act="restore" data-id="${m.id}">♻️ Restaurer</button>` : ''}
      <button class="btn btn-danger" data-act="delete" data-id="${m.id}">${m.folder === 'trash' ? 'Supprimer définitivement' : '🗑️ Supprimer'}</button></div>`;
  } else {
    body = data.messages.filter(m => m.folder === folder).map(m => `<button class="mail-item${m.read ? '' : ' unread'}" data-act="open" data-id="${m.id}">
      <strong>${esc(m.folder === 'inbox' ? m.fromName || m.from : recipients(m))}</strong><span>${esc(m.subject || '(sans objet)')}</span><small>${when(m.date)}</small></button>`).join('');
  }
  $m('admin-mail').innerHTML = head + (body || '<p>Aucun message.</p>');
}

const recipients = m => (m.audience === 'all' ? 'Tous les membres'
  : m.audience === 'members' ? (m.memberIds || []).map(id => users.find(u => u.id === id)?.name || 'Membre').join(', ')
  : (m.to || []).join(', ')) || '(aucun destinataire)';

function composeMail(m = {}) {
  mailState.draft = m.id || null;
  const chosen = new Set(m.memberIds || []);
  const members = users.filter(u => u.id !== currentUser.id && u.isActive !== false);
  $m('admin-mail').innerHTML = `<button class="btn btn-secondary" data-act="back">← Retour</button>
    <form id="mailForm" class="mail-form" onsubmit="return false">
      <label>Destinataires<select id="mailAudience">
        <option value="emails">Adresses e-mail</option><option value="all">Tous les membres</option><option value="members">Membres choisis</option></select></label>
      <label data-for="emails">À<input id="mailTo" type="text" inputmode="email" placeholder="nom@exemple.com, ..." value="${esc((m.to || []).join(', '))}"></label>
      <div data-for="members" class="mail-members">${members.map(u => `<label><input type="checkbox" value="${esc(u.id)}"${chosen.has(u.id) ? ' checked' : ''}> ${esc(u.name)}${u.email && !u.email.endsWith('@babembe.com') ? '' : ' <small>(sans e-mail)</small>'}</label>`).join('')}</div>
      <label>Objet<input id="mailSubject" maxlength="150" value="${esc(m.subject || '')}"></label>
      <label>Message<textarea id="mailText" rows="8" maxlength="10000">${esc(m.text || '')}</textarea></label>
      <div data-for="site" class="mail-options">
        <label><input type="checkbox" id="mailByEmail"${m.byEmail ? ' checked' : ''}> 📧 Envoyer par e-mail</label>
        <label><input type="checkbox" id="mailPopup"${m.popup === false ? '' : ' checked'}> 💬 Boîte de dialogue sur le site</label>
        <label data-popup>Afficher à partir du (vide = maintenant)<input type="datetime-local" id="mailShowAt" value="${localValue(m.showAt)}"></label>
        <label data-popup>Jusqu'au (facultatif)<input type="datetime-local" id="mailExpiresAt" value="${localValue(m.expiresAt)}"></label>
      </div>
      <div class="mail-bar"><button class="btn btn-primary" data-act="send">➤ Envoyer</button><button class="btn btn-secondary" data-act="draft">💾 Brouillon</button></div>
    </form>`;
  $m('mailAudience').value = m.audience || 'emails';
  $m('mailForm').addEventListener('change', syncForm);
  syncForm();
}

function syncForm() {
  const audience = $m('mailAudience').value;
  const show = (selector, on) => $m('mailForm').querySelectorAll(selector).forEach(el => el.classList.toggle('hidden', !on));
  show('[data-for="emails"]', audience === 'emails');
  show('[data-for="members"]', audience === 'members');
  show('[data-for="site"]', audience !== 'emails');
  show('[data-popup]', $m('mailPopup').checked);
}

const formData = () => ({
  id: mailState.draft, audience: $m('mailAudience').value, to: $m('mailTo').value,
  memberIds: [...$m('mailForm').querySelectorAll('.mail-members input:checked')].map(i => i.value),
  subject: $m('mailSubject').value, text: $m('mailText').value,
  byEmail: $m('mailByEmail').checked, popup: $m('mailPopup').checked,
  showAt: $m('mailShowAt').value ? new Date($m('mailShowAt').value).toISOString() : '',
  expiresAt: $m('mailExpiresAt').value ? new Date($m('mailExpiresAt').value).toISOString() : ''
});

$m('admin-mail').addEventListener('click', async event => {
  const t = event.target.closest('[data-act],[data-folder]');
  if (!t || mailState.busy) return;
  const { act, id, folder } = t.dataset;
  if (folder) { mailState.folder = folder; mailState.open = null; return renderMail(); }
  const message = mailState.data?.messages.find(m => m.id === id);
  const url = `/api/mail/${encodeURIComponent(id)}`;
  try {
    mailState.busy = true;
    if (act === 'new') composeMail();
    if (act === 'back') { mailState.open = null; renderMail(); }
    if (act === 'refresh') await loadMail();
    if (act === 'open') {
      if (message.folder === 'drafts') composeMail(message);
      else {
        mailState.open = id;
        if (!message.read) { message.read = true; await apiCall('PUT', url, { read: true }); }
        renderMail();
      }
    }
    if (act === 'reply') composeMail({ audience: 'emails', to: [message.from], subject: `Re: ${message.subject}`.slice(0, 150) });
    if (act === 'restore') { await apiCall('PUT', url, { restore: true }); await loadMail(); }
    if (act === 'delete' && (message.folder !== 'trash' || confirm('Supprimer définitivement ce message ?'))) { await apiCall('DELETE', url); await loadMail(); }
    if (act === 'cancel' && confirm('Supprimer cette boîte de dialogue ?')) { await apiCall('DELETE', `/api/announcements/${encodeURIComponent(id)}`); await loadMail(); }
    if (act === 'draft') {
      mailState.draft = (await apiCall('POST', '/api/mail/drafts', formData())).id;
      alert('✅ Brouillon enregistré');
    }
    if (act === 'send') {
      const body = formData();
      if (body.audience === 'all' && !confirm('Envoyer à tous les membres ?')) return;
      t.disabled = true;
      const r = await apiCall('POST', '/api/mail/send', body);
      alert(`✅ Envoyé${r.emails ? ` par e-mail à ${r.emails} personne(s)` : ''}${r.popup ? ' · boîte de dialogue enregistrée' : ''}${body.byEmail && !r.emails && body.audience !== 'emails' ? " · aucun membre n'a d'e-mail" : ''}`);
      mailState.folder = 'sent';
      await loadMail();
      checkAnnouncements();
    }
  } catch (e) { alert('❌ ' + e.message); }
  finally { mailState.busy = false; if (t.isConnected) t.disabled = false; }
});

// ---------- Boîte de dialogue affichée aux membres ----------
let shownAnnouncement = null;
async function checkAnnouncements() {
  if (!currentUser || !token || shownAnnouncement || document.hidden) return;
  try {
    const next = (await apiCall('GET', '/api/announcements/pending')).announcements[0];
    if (!next || shownAnnouncement) return;
    shownAnnouncement = next.id;
    $m('noticeTitle').textContent = next.title;
    $m('noticeText').textContent = next.text;
    $m('noticeTranslation').classList.add('hidden');
    $m('noticeLanguages').classList.add('hidden');
    $m('noticeBox').classList.add('open');
  } catch (e) { console.warn('Annonces :', e.message); }
}
// Sans langue choisie : celle du membre ; s'il lit en français, on lui propose les autres
async function translateNotice(lang) {
  if (!lang && language === 'fr') return $m('noticeLanguages').classList.toggle('hidden');
  const id = shownAnnouncement;
  const show = (title, text) => {
    $m('noticeTranslatedTitle').textContent = title;
    $m('noticeTranslatedText').textContent = text;
    $m('noticeTranslation').classList.remove('hidden');
    $m('noticeTranslation').scrollIntoView({ block: 'nearest' });
  };
  show('', 'Traduction...');
  try {
    const r = await apiCall('POST', `/api/announcements/${encodeURIComponent(id)}/translate`, { lang: lang || language });
    if (shownAnnouncement === id) show(r.title, r.text);
  } catch (e) { if (shownAnnouncement === id) show('', '❌ ' + e.message); }
}
async function closeNotice() {
  $m('noticeBox').classList.remove('open');
  try { await apiCall('POST', `/api/announcements/${encodeURIComponent(shownAnnouncement)}/seen`); } catch {}
  shownAnnouncement = null;
  checkAnnouncements();
}
setInterval(checkAnnouncements, 60000);
setTimeout(checkAnnouncements, 4000);
document.addEventListener('visibilitychange', checkAnnouncements);

// L'adresse affichée sur le site est celle qui reçoit vraiment les messages
fetch('/api/contact').then(r => r.json()).then(({ email }) => {
  document.querySelectorAll('.site-mail').forEach(a => {
    a.classList.toggle('hidden', !email);
    if (email) { a.href = `mailto:${email}`; a.textContent = `✉️ ${email}`; }
  });
}).catch(() => {});
