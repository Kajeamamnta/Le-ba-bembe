// ============================================================
// 🎓 FORMATIONS : l'administrateur crée les formations et remet à chaque membre un code personnel.
// Sans code valide, un membre ne reçoit aucune formation.
// Les images et vidéos sont envoyées à Cloudinary en accès privé ; le serveur vérifie
// le droit du membre à chaque lecture.
// ============================================================
const crypto = require('crypto');
const { Readable, pipeline } = require('stream');
const cloud = require('./cloud');
const ai = require('./ai');

const PREFIX = 'babembe/formations/';
const MEDIA = { image: { formats: 'jpg,jpeg,png,webp', mb: 10 }, video: { formats: 'mp4,webm', mb: 100 } };
const ANIMS = ['rise', 'zoom', 'slide', 'words', 'type'];
const BGS = ['auto', 'bars', 'rings', 'net', 'stars', 'waves'];
const SIZES = ['Petit', 'Moyen', 'Grand', 'Très grand'];
const ICONS = ['aucune', 'ampoule', 'cible', 'croissance', 'équipe', 'fusée', 'bouclier', 'validé'];

const EXAMPLE = {
  id: 'exemple', title: 'Bienvenue à la formation', category: 'Découverte', description: 'Une présentation animée de l’Académie.',
  scenes: [
    { title: 'Bienvenue', body: 'Un espace pour apprendre ensemble, entre membres.', size: 'Très grand', color: '#ffffff', accent: '#ffc23d', anim: 'zoom', bg: 'net', icon: 'équipe', seconds: 6 },
    { title: 'À votre rythme', body: "Mettez en pause, revenez en arrière et choisissez d'autres formations dans la bibliothèque.", size: 'Moyen', color: '#ffffff', accent: '#7ee0c3', anim: 'words', bg: 'waves', icon: 'cible', seconds: 8 },
    { title: 'Partagez votre savoir', body: 'Chaque expérience transmise renforce toute la communauté.', size: 'Grand', color: '#ffffff', accent: '#ffc23d', anim: 'rise', bg: 'stars', icon: 'ampoule', seconds: 7 }
  ]
};

// Durée d'un code, en jours
const DURATIONS = { jour: 1, semaine: 7, mois: 30 };
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0/O ni 1/I/L
const newCode = () => Array.from({ length: 8 }, (_, i) => (i === 4 ? '-' : '') + LETTERS[crypto.randomInt(LETTERS.length)]).join('');
const normalize = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

module.exports = (app, { db, saveDB, authenticate, requireAdmin, isCloudReady }) => {
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
  const color = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  // La base est restaurée après le démarrage : l'exemple n'est ajouté qu'au premier usage
  const all = () => tidy(Array.isArray(db.formations) ? db.formations : (db.formations = [structuredClone(EXAMPLE)]));
  // La présentation déjà enregistrée perd sa mention « (exemple) » ; un titre modifié est conservé
  function tidy(list) {
    const f = list.find(x => x.id === 'exemple' && x.title === 'Bienvenue à la formation (exemple)');
    if (f) {
      f.title = EXAMPLE.title;
      if (f.description === 'Une présentation animée à modifier ou supprimer.') f.description = EXAMPLE.description;
      saveDB();
    }
    return list;
  }
  const mediaOf = f => (f?.scenes || []).flatMap(s => [s.imageId && ['image', s.imageId], s.videoId && ['video', s.videoId]].filter(Boolean));

  // Supprime du Cloud les fichiers qu'aucune formation n'utilise plus
  async function forget(media) {
    const used = new Set(all().flatMap(mediaOf).map(m => m[1]));
    for (const [kind, id] of media) {
      if (used.has(id)) continue;
      await cloud.destroy(kind, id, 'authenticated').catch(e => console.error('Fichier de formation :', e.message));
    }
  }

  async function scene(s, known) {
    const clean = {
      title: text(s?.title, 120), body: text(s?.body, 1500), subs: text(s?.subs, 50000),
      size: oneOf(s?.size, SIZES, 'Moyen'), anim: oneOf(s?.anim, ANIMS, 'rise'), bg: oneOf(s?.bg, BGS, 'auto'), icon: oneOf(s?.icon, ICONS, 'aucune'),
      model: /^[a-z]{2,20}$/.test(s?.model) ? s.model : '', modelBody: s?.modelBody === true,
      color: color(s?.color, '#ffffff'), accent: color(s?.accent, '#ffc23d'),
      seconds: Math.min(60, Math.max(3, Number(s?.seconds) || 6))
    };
    const kind = s?.videoId ? 'video' : s?.imageId ? 'image' : null;
    if (!kind) return clean;
    const id = text(s[kind + 'Id'], 200);
    const bad = Object.assign(new Error('Fichier invalide'), { status: 400 });
    if (!id.startsWith(PREFIX) || !/^[\w-]+(\/[\w-]+)+$/.test(id)) throw bad;
    let file = known.get(id);
    if (!file) {
      const info = await cloud.resource(kind, 'authenticated', id);
      if (!info || info.bytes > MEDIA[kind].mb * 1024 * 1024 || !/^[a-z0-9]{2,5}$/.test(info.format)) throw bad;
      file = { format: info.format };
    }
    return { ...clean, [kind + 'Id']: id, ...(file.format ? { [kind + 'Format']: file.format } : { [kind + 'Url']: file.url }) };
  }

  const save = async (req, res) => {
    try {
      const old = all().find(f => f.id === req.params.id);
      if (req.params.id && !old) return res.status(404).json({ success: false, message: 'Formation introuvable' });
      const title = text(req.body?.title, 120);
      const scenes = Array.isArray(req.body?.scenes) ? req.body.scenes.slice(0, 30) : [];
      if (!title || !scenes.length) return res.status(400).json({ success: false, message: 'Un titre et au moins une séquence sont obligatoires' });
      const known = new Map(all().flatMap(f => f.scenes).flatMap(s => Object.keys(MEDIA).filter(k => s[k + 'Id']).map(k => [s[k + 'Id'], { format: s[k + 'Format'], url: s[k + 'Url'] }])));
      const formation = {
        id: old?.id || crypto.randomUUID(), title, category: text(req.body.category, 60), description: text(req.body.description, 500),
        scenes: await Promise.all(scenes.map(s => scene(s, known)))
      };
      // On relit la liste après les appels au Cloud, pour ne pas effacer un autre enregistrement
      const list = all();
      const i = list.findIndex(f => f.id === formation.id);
      const removed = mediaOf(list[i]);
      if (i >= 0) list[i] = formation; else list.push(formation);
      saveDB();
      await forget(removed);
      res.json({ success: true, formations: shown(all()) });
    } catch (e) {
      console.error('Formation :', e.message);
      res.status(e.status || 502).json({ success: false, message: e.status ? e.message : 'Le Cloud ne répond pas. Réessayez.' });
    }
  };

  // ---------- Fichiers protégés ----------
  const key = cloud.deriveKey('fichiers-formation') || crypto.randomBytes(32).toString('hex');
  const mac = v => crypto.createHmac('sha256', key).update(v).digest('base64url');
  // Les membres reçoivent l'adresse de notre serveur, jamais celle du Cloud
  const shown = list => list.map(f => ({
    ...f,
    scenes: f.scenes.map(s => {
      const copy = { ...s };
      for (const kind of Object.keys(MEDIA)) {
        if (!s[kind + 'Id']) continue;
        copy[kind + 'Url'] = `/api/formations-media/${kind}?id=${encodeURIComponent(s[kind + 'Id'])}`;
        delete copy[kind + 'Format'];
      }
      return copy;
    })
  }));
  // Laissez-passer gardé par le navigateur : un lien copié ne s'ouvre pas sur un autre appareil
  function pass(req, res) {
    const value = `${req.user.id}.${Date.now() + 12 * 3600e3}`;
    const secure = req.headers?.['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `formation=${value}.${mac(value)}; Path=/api/formations-media; Max-Age=43200; HttpOnly; SameSite=Strict${secure}`);
    return res;
  }
  function holder(req) {
    const [, id, ends, sign] = /(?:^|;\s*)formation=([\w-]+)\.(\d+)\.([\w-]+)/.exec(req.headers.cookie || '') || [];
    if (!id || Number(ends) < Date.now()) return null;
    const expected = mac(`${id}.${ends}`);
    if (sign.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sign), Buffer.from(expected))) return null;
    return db.users.find(u => u.id === id && u.isActive) || null;
  }

  app.get('/api/formations-media/:kind', async (req, res) => {
    const { kind } = req.params;
    const user = holder(req);
    const scene = user && Object.hasOwn(MEDIA, kind) && visible(user).flatMap(f => f.scenes).find(s => s[kind + 'Id'] === req.query.id);
    if (!scene) return res.status(403).end();
    try {
      const id = scene[kind + 'Id'], format = scene[kind + 'Format'];
      const headers = req.headers.range ? { Range: req.headers.range } : {};
      let file = await fetch(format ? cloud.privateUrl(kind, id, format) : scene[kind + 'Url'], { headers });
      // Secours si le Cloud refuse l'adresse signée
      if (format && [401, 403, 404].includes(file.status)) file = await fetch(cloud.downloadUrl(kind, { public_id: id, format, type: 'authenticated' }), { headers });
      if (!file.ok) {
        console.error('Fichier de formation : Cloudinary', file.status);
        return res.status(502).end();
      }
      res.status(file.status);
      for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        if (file.headers.get(name)) res.setHeader(name, file.headers.get(name));
      }
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', 'inline');
      // pipeline ferme la lecture chez Cloudinary si le membre quitte la page
      pipeline(Readable.fromWeb(file.body), res, () => {});
    } catch (e) {
      console.error('Fichier de formation :', e.message);
      if (!res.headersSent) res.status(502).end();
    }
  });

  // ---------- Codes d'accès ----------
  const codes = () => (Array.isArray(db.formationCodes) ? db.formationCodes : (db.formationCodes = []));
  const valid = (c, now = Date.now()) => c.expiresAt > now;
  // Ce qu'un membre a le droit de voir : ses codes saisis et non expirés
  function visible(user) {
    if (user.role === 'admin') return all();
    const mine = codes().filter(c => c.userId === user.id && c.usedAt && valid(c));
    return all().flatMap(f => {
      const ends = mine.filter(c => c.formationId === 'all' || c.formationId === f.id).map(c => c.expiresAt);
      return ends.length ? [{ ...f, expiresAt: Math.max(...ends) }] : [];
    });
  }
  const codeList = () => codes().map(c => {
    const u = db.users.find(x => x.id === c.userId);
    return {
      ...c,
      member: u ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ') : 'Ancien membre',
      phone: u?.phone || '',
      formation: c.formationId === 'all' ? 'Toutes les formations' : all().find(f => f.id === c.formationId)?.title || 'Formation supprimée',
      expired: !valid(c)
    };
  }).reverse();

  app.get('/api/formations-codes', authenticate, requireAdmin, (req, res) => res.json({
    success: true, codes: codeList(),
    members: db.users.filter(u => u.isActive && u.role !== 'admin').map(u => ({ id: u.id, name: [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ') }))
  }));

  // Un code unique par membre ; un nouveau code remplace l'ancien pour la même formation
  app.post('/api/formations-codes', authenticate, requireAdmin, (req, res) => {
    const { formationId, duration, memberId } = req.body || {};
    if (!Object.hasOwn(DURATIONS, duration)) return res.status(400).json({ success: false, message: 'Choisissez une durée.' });
    if (formationId !== 'all' && !all().some(f => f.id === formationId)) return res.status(400).json({ success: false, message: 'Choisissez une formation enregistrée.' });
    const members = db.users.filter(u => u.isActive && u.role !== 'admin' && (memberId === 'all' || u.id === memberId));
    if (!members.length) return res.status(400).json({ success: false, message: 'Aucun membre à qui donner un code.' });
    const ids = new Set(members.map(u => u.id));
    // Les codes expirés depuis plus de 30 jours sont effacés
    db.formationCodes = codes().filter(c => c.expiresAt > Date.now() - 30 * 86400e3 && !(c.formationId === formationId && ids.has(c.userId)));
    const taken = new Set(db.formationCodes.map(c => c.code));
    const now = Date.now();
    for (const u of members) {
      let code;
      do code = newCode(); while (taken.has(code));
      taken.add(code);
      db.formationCodes.push({ id: crypto.randomUUID(), code, userId: u.id, formationId, createdAt: now, expiresAt: now + DURATIONS[duration] * 86400e3, usedAt: null });
    }
    saveDB();
    res.json({ success: true, created: members.length, codes: codeList() });
  });

  app.delete('/api/formations-codes/:id', authenticate, requireAdmin, (req, res) => {
    db.formationCodes = codes().filter(c => c.id !== req.params.id);
    saveDB();
    res.json({ success: true, codes: codeList() });
  });

  // Le membre saisit son code : 5 essais ratés par quart d'heure
  const misses = new Map();
  app.post('/api/formations-code', authenticate, (req, res) => {
    const recent = (misses.get(req.user.id) || []).filter(t => Date.now() - t < 900e3);
    if (recent.length >= 5) return res.status(429).json({ success: false, message: 'Trop d’essais. Réessayez dans 15 minutes.' });
    const typed = normalize(req.body?.code);
    // Le code d'un autre membre est refusé comme un code inexistant
    const found = codes().find(c => c.userId === req.user.id && normalize(c.code) === typed);
    if (!found) {
      misses.set(req.user.id, [...recent, Date.now()]);
      return res.status(400).json({ success: false, message: 'Code incorrect. Vérifiez le code reçu de l’administrateur.' });
    }
    if (!valid(found)) return res.status(400).json({ success: false, message: 'Ce code a expiré. Demandez un nouveau code.' });
    found.usedAt = found.usedAt || Date.now();
    saveDB();
    pass(req, res).json({ success: true, expiresAt: found.expiresAt, formations: shown(visible(req.user)) });
  });

  app.get('/api/formations', authenticate, (req, res) => pass(req, res).json({ success: true, formations: visible(req.user) }));
  app.post('/api/formations', authenticate, requireAdmin, save);
  app.put('/api/formations/:id', authenticate, requireAdmin, save);
  app.delete('/api/formations/:id', authenticate, requireAdmin, async (req, res) => {
    const old = all().find(f => f.id === req.params.id);
    db.formations = all().filter(f => f !== old);
    saveDB();
    await forget(mediaOf(old));
    res.json({ success: true, formations: shown(all()) });
  });

  app.post('/api/formations-sign', authenticate, requireAdmin, (req, res) => {
    const kind = req.body?.kind;
    if (!MEDIA[kind]) return res.status(400).json({ success: false, message: 'Type de fichier invalide' });
    if (!isCloudReady()) return res.status(503).json({ success: false, message: "L'envoi de fichiers n'est pas encore configuré." });
    res.json({ success: true, maxMb: MEDIA[kind].mb, uploadUrl: `${cloud.API}/${kind}/upload`, fields: cloud.signed({ public_id: PREFIX + crypto.randomUUID(), allowed_formats: MEDIA[kind].formats, type: 'authenticated' }) });
  });

  // L'IA rédige les séquences ; l'administrateur les relit avant d'enregistrer
  app.post('/api/formations-ai', authenticate, requireAdmin, async (req, res) => {
    const idea = text(req.body?.idea, 1000);
    if (!idea) return res.status(400).json({ success: false, message: "Décrivez d'abord votre idée." });
    if (!ai.enabled()) return res.status(503).json({ success: false, message: "L'IA n'est pas configurée." });
    const system = `Tu es réalisateur de vidéos de formation. Le message reçu est le sujet à traiter. Réponds uniquement en JSON : {"title":"","category":"","description":"","scenes":[{"title":"court","body":"1 à 2 phrases","anim":"${ANIMS.join('|')}","bg":"bars|rings|net|stars|waves","icon":"${ICONS.join('|')}","accent":"#rrggbb","size":"Moyen|Grand","seconds":7}]} Écris 5 à 7 séquences en français : accroche, explications concrètes avec un exemple réaliste, résumé, appel à l'action. N'invente pas de faits.`;
    const answer = await ai.generate(system, [{ role: 'user', text: idea }]);
    try {
      const r = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1));
      if (!Array.isArray(r.scenes) || !r.scenes.length) throw new Error('vide');
      const scenes = await Promise.all(r.scenes.slice(0, 10).map(s => scene({ ...s, videoId: '', imageId: '', color: '#ffffff' }, new Map())));
      res.json({ success: true, formation: { title: text(r.title, 120) || idea.slice(0, 120), category: text(r.category, 60), description: text(r.description, 500), scenes } });
    } catch {
      res.status(502).json({ success: false, message: "L'IA n'a pas pu répondre. Réessayez dans un instant." });
    }
  });
};
