// ============================================================
// ✉️ MESSAGERIE DE L'ADMINISTRATEUR + boîtes de dialogue pour les membres
// Les e-mails passent par un petit script Google (docs/gmail-bridge.gs) relié à l'adresse
// Gmail du site : Render (offre gratuite) bloque l'envoi d'e-mails direct (SMTP).
// Variables : MAIL_ADDRESS, MAIL_BRIDGE_URL, MAIL_BRIDGE_SECRET (16 caractères minimum)
// ============================================================
const crypto = require('crypto');
const ai = require('./ai');

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isoDate = v => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');
const sameSecret = (a, b) => {
  const hash = v => crypto.createHash('sha256').update(String(v)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
};

module.exports = function mail(app, { db, saveDB, authenticate, requireAdmin }) {
  const config = () => ({ address: process.env.MAIL_ADDRESS || '', url: process.env.MAIL_BRIDGE_URL || '', secret: process.env.MAIL_BRIDGE_SECRET || '' });
  const ready = () => { const c = config(); return Boolean(c.url && c.secret.length >= 16); };
  const messages = () => (db.mail = db.mail || []);
  const announcements = () => (db.announcements = db.announcements || []);
  const admin = [authenticate, requireAdmin];
  const fail = (res, message, status = 400) => res.status(status).json({ success: false, message });
  // Les adresses @babembe.com du site ne sont pas de vraies boîtes : on n'y envoie rien
  const realEmail = e => EMAIL.test(e || '') && !e.endsWith('@babembe.com');

  app.get('/api/contact', (req, res) => res.json({ success: true, email: config().address }));

  // Réception : appelé par le script Google avec le mot secret
  app.post('/api/mail/inbound', (req, res) => {
    if (!ready() || !sameSecret(req.body?.secret, config().secret)) return fail(res, 'Refusé', 403);
    const known = new Set([...messages().map(m => m.externalId), ...(db.mailSeen || [])]);
    let added = 0;
    for (const m of (Array.isArray(req.body.messages) ? req.body.messages : []).slice(0, 50)) {
      const externalId = text(m?.id, 100);
      if (!externalId || known.has(externalId)) continue;
      known.add(externalId);
      messages().push({
        id: crypto.randomUUID(), externalId, folder: 'inbox', read: false,
        from: text(m.from, 200), fromName: text(m.fromName, 200), to: [],
        subject: text(m.subject, 200) || '(sans objet)', text: text(m.text, 20000),
        date: isoDate(m.date) || new Date().toISOString()
      });
      db.mailSeen = [...(db.mailSeen || []), externalId].slice(-3000); // un message supprimé ne revient pas
      added++;
    }
    if (added) {
      db.mail = messages().slice(-1500);
      saveDB();
    }
    res.json({ success: true, added });
  });

  app.get('/api/mail', ...admin, (req, res) => res.json({
    success: true, ready: ready(), address: config().address,
    messages: [...messages()].sort((a, b) => b.date.localeCompare(a.date)),
    announcements: [...announcements()].reverse()
  }));

  // Ce que l'administrateur a saisi
  function read(body) {
    const audience = ['emails', 'all', 'members'].includes(body?.audience) ? body.audience : 'emails';
    const active = new Set(db.users.filter(u => u.isActive).map(u => u.id));
    return {
      audience,
      memberIds: audience === 'members' && Array.isArray(body.memberIds) ? [...new Set(body.memberIds)].filter(id => active.has(id)) : [],
      to: audience === 'emails' ? [...new Set(String(body?.to || '').toLowerCase().split(/[\s,;]+/).filter(Boolean))].slice(0, 100) : [],
      subject: text(body?.subject, 150), text: text(body?.text, 10000),
      byEmail: body?.byEmail === true, popup: body?.popup === true && audience !== 'emails',
      showAt: isoDate(body?.showAt), expiresAt: isoDate(body?.expiresAt)
    };
  }

  const draftById = id => messages().find(m => m.id === id && m.folder === 'drafts');
  function keep(id, data, folder) {
    let message = draftById(id);
    if (!message) messages().push(message = { id: crypto.randomUUID() });
    Object.assign(message, data, { folder, read: true, from: config().address, date: new Date().toISOString() });
    return message;
  }

  app.post('/api/mail/drafts', ...admin, (req, res) => {
    const data = read(req.body);
    if (!data.subject && !data.text) return fail(res, 'Le brouillon est vide');
    const draft = keep(req.body.id, data, 'drafts');
    saveDB();
    res.json({ success: true, id: draft.id });
  });

  let sending = false;
  app.post('/api/mail/send', ...admin, async (req, res) => {
    const data = read(req.body);
    if (!data.subject || !data.text) return fail(res, "Écrivez l'objet et le message");
    if (data.audience === 'emails') data.byEmail = true;
    if (!data.byEmail && !data.popup) return fail(res, 'Choisissez « e-mail », « boîte de dialogue » ou les deux');
    if (data.audience === 'members' && !data.memberIds.length) return fail(res, 'Choisissez au moins un membre');
    if (data.popup && data.expiresAt && data.expiresAt <= (data.showAt || new Date().toISOString())) return fail(res, "La fin d'affichage doit être après le début");

    let emails = [];
    if (data.byEmail) {
      const invalid = data.to.filter(e => !EMAIL.test(e));
      if (invalid.length) return fail(res, `Adresse invalide : ${invalid[0]}`);
      emails = data.audience === 'emails' ? data.to.filter(realEmail)
        : db.users.filter(u => u.isActive && u.id !== req.user.id && (data.audience === 'all' || data.memberIds.includes(u.id))).map(u => u.email).filter(realEmail);
      if (!emails.length && !data.popup) return fail(res, "Aucun destinataire n'a d'adresse e-mail");
      if (emails.length > 100) return fail(res, 'Google limite l’envoi à environ 100 destinataires par jour');
      if (emails.length && !ready()) return fail(res, "La messagerie e-mail n'est pas encore reliée (voir docs/MESSAGERIE.md)", 503);
    }
    if (sending) return fail(res, 'Un envoi est déjà en cours', 429);
    sending = true;
    try {
      if (emails.length) {
        const c = config();
        const response = await fetch(c.url, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(120000),
          body: JSON.stringify({ secret: c.secret, to: emails, subject: data.subject, text: data.text })
        });
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Refus du script');
      }
      if (data.popup) {
        announcements().push({
          id: crypto.randomUUID(), title: data.subject, text: data.text,
          to: data.audience === 'all' ? 'all' : data.memberIds,
          showAt: data.showAt || new Date().toISOString(), expiresAt: data.expiresAt, seenBy: [], createdAt: new Date().toISOString()
        });
        db.announcements = announcements().slice(-200);
      }
      const sent = keep(req.body.id, data, 'sent');
      sent.emailCount = emails.length;
      saveDB();
      res.json({ success: true, emails: emails.length, popup: data.popup });
    } catch (e) {
      console.error('Envoi e-mail :', e.message);
      const draft = keep(req.body.id, data, 'drafts');
      saveDB();
      res.status(502).json({ success: false, id: draft.id, message: "L'envoi a échoué. Le message est gardé dans les brouillons. Vérifiez les envoyés de Gmail avant de recommencer." });
    } finally { sending = false; }
  });

  app.put('/api/mail/:id', ...admin, (req, res) => {
    const message = messages().find(m => m.id === req.params.id);
    if (!message) return fail(res, 'Message introuvable', 404);
    if (req.body?.read === true) message.read = true;
    if (req.body?.restore === true && message.folder === 'trash') { message.folder = message.prevFolder || 'inbox'; delete message.prevFolder; }
    saveDB();
    res.json({ success: true });
  });

  // Première suppression : corbeille ; depuis la corbeille : définitive
  app.delete('/api/mail/:id', ...admin, (req, res) => {
    const message = messages().find(m => m.id === req.params.id);
    if (!message) return fail(res, 'Message introuvable', 404);
    if (message.folder === 'trash') db.mail = messages().filter(m => m !== message);
    else Object.assign(message, { prevFolder: message.folder, folder: 'trash' });
    saveDB();
    res.json({ success: true });
  });

  app.delete('/api/announcements/:id', ...admin, (req, res) => {
    db.announcements = announcements().filter(a => a.id !== req.params.id);
    saveDB();
    res.json({ success: true });
  });

  // Boîtes de dialogue à montrer maintenant à ce membre
  const forUser = (a, user) => a.to === 'all' || a.to.includes(user.id);
  app.get('/api/announcements/pending', authenticate, (req, res) => {
    const now = new Date().toISOString();
    res.json({ success: true, announcements: announcements()
      .filter(a => forUser(a, req.user) && a.showAt <= now && (!a.expiresAt || a.expiresAt > now) && !a.seenBy.includes(req.user.id))
      .map(a => ({ id: a.id, title: a.title, text: a.text })) });
  });
  app.post('/api/announcements/:id/seen', authenticate, (req, res) => {
    const a = announcements().find(x => x.id === req.params.id && forUser(x, req.user));
    if (a && !a.seenBy.includes(req.user.id)) { a.seenBy.push(req.user.id); saveDB(); }
    res.json({ success: true });
  });

  // Traduction à la demande ; gardée pour ne demander qu'une fois par langue
  app.post('/api/announcements/:id/translate', authenticate, async (req, res) => {
    const a = announcements().find(x => x.id === req.params.id && forUser(x, req.user) && x.showAt <= new Date().toISOString());
    const lang = req.body?.lang;
    if (!a) return fail(res, 'Message introuvable', 404);
    if (!Object.hasOwn(ai.LANGUAGES, lang)) return fail(res, 'Langue inconnue');
    let translation = a.translations?.[lang];
    if (!translation) {
      if (!ai.enabled()) return fail(res, "La traduction n'est pas disponible", 503);
      if (!ai.allow(req.user.id)) return fail(res, 'Trop de demandes, réessayez plus tard', 429);
      translation = await ai.translate(a, lang);
      if (!translation) return fail(res, 'Traduction impossible pour le moment, réessayez', 502);
      (a.translations = a.translations || {})[lang] = translation;
      saveDB();
    }
    res.json({ success: true, ...translation });
  });

  return { ready };
};
