// ============================================================
// 🎓 FORMATIONS : les membres regardent, l'administrateur crée, modifie et supprime.
// Les images et vidéos sont envoyées directement à Cloudinary.
// ============================================================
const crypto = require('crypto');
const cloud = require('./cloud');
const ai = require('./ai');

const PREFIX = 'babembe/formations/';
const MEDIA = { image: { formats: 'jpg,jpeg,png,webp', mb: 10 }, video: { formats: 'mp4,webm', mb: 100 } };
const ANIMS = ['rise', 'zoom', 'slide', 'words', 'type'];
const BGS = ['auto', 'bars', 'rings', 'net', 'stars', 'waves'];
const SIZES = ['Petit', 'Moyen', 'Grand', 'Très grand'];
const ICONS = ['aucune', 'ampoule', 'cible', 'croissance', 'équipe', 'fusée', 'bouclier', 'validé'];

const EXAMPLE = {
  id: 'exemple', title: 'Bienvenue à la formation (exemple)', category: 'Découverte', description: 'Une présentation animée à modifier ou supprimer.',
  scenes: [
    { title: 'Bienvenue', body: 'Un espace pour apprendre ensemble, entre membres.', size: 'Très grand', color: '#ffffff', accent: '#ffc23d', anim: 'zoom', bg: 'net', icon: 'équipe', seconds: 6 },
    { title: 'À votre rythme', body: "Mettez en pause, revenez en arrière et choisissez d'autres formations dans la bibliothèque.", size: 'Moyen', color: '#ffffff', accent: '#7ee0c3', anim: 'words', bg: 'waves', icon: 'cible', seconds: 8 },
    { title: 'Partagez votre savoir', body: 'Chaque expérience transmise renforce toute la communauté.', size: 'Grand', color: '#ffffff', accent: '#ffc23d', anim: 'rise', bg: 'stars', icon: 'ampoule', seconds: 7 }
  ]
};

module.exports = (app, { db, saveDB, authenticate, requireAdmin, isCloudReady }) => {
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
  const color = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
  // La base est restaurée après le démarrage : l'exemple n'est ajouté qu'au premier usage
  const all = () => (Array.isArray(db.formations) ? db.formations : (db.formations = [structuredClone(EXAMPLE)]));
  const mediaOf = f => (f?.scenes || []).flatMap(s => [s.imageId && ['image', s.imageId], s.videoId && ['video', s.videoId]].filter(Boolean));

  // Supprime du Cloud les fichiers qu'aucune formation n'utilise plus
  async function forget(media) {
    const used = new Set(all().flatMap(mediaOf).map(m => m[1]));
    for (const [kind, id] of media) {
      if (used.has(id)) continue;
      await cloud.destroy(kind, id).catch(e => console.error('Fichier de formation :', e.message));
    }
  }

  async function scene(s, known) {
    const clean = {
      title: text(s?.title, 120), body: text(s?.body, 1500), subs: text(s?.subs, 50000),
      size: oneOf(s?.size, SIZES, 'Moyen'), anim: oneOf(s?.anim, ANIMS, 'rise'), bg: oneOf(s?.bg, BGS, 'auto'), icon: oneOf(s?.icon, ICONS, 'aucune'),
      color: color(s?.color, '#ffffff'), accent: color(s?.accent, '#ffc23d'),
      seconds: Math.min(60, Math.max(3, Number(s?.seconds) || 6))
    };
    const kind = s?.videoId ? 'video' : s?.imageId ? 'image' : null;
    if (!kind) return clean;
    const id = text(s[kind + 'Id'], 200);
    const bad = Object.assign(new Error('Fichier invalide'), { status: 400 });
    if (!id.startsWith(PREFIX) || !/^[\w-]+(\/[\w-]+)+$/.test(id)) throw bad;
    let url = known.get(id);
    if (!url) {
      const info = await cloud.resource(kind, 'upload', id);
      if (!info || info.bytes > MEDIA[kind].mb * 1024 * 1024) throw bad;
      url = info.secure_url;
    }
    return { ...clean, [kind + 'Id']: id, [kind + 'Url']: url };
  }

  const save = async (req, res) => {
    try {
      const old = all().find(f => f.id === req.params.id);
      if (req.params.id && !old) return res.status(404).json({ success: false, message: 'Formation introuvable' });
      const title = text(req.body?.title, 120);
      const scenes = Array.isArray(req.body?.scenes) ? req.body.scenes.slice(0, 30) : [];
      if (!title || !scenes.length) return res.status(400).json({ success: false, message: 'Un titre et au moins une séquence sont obligatoires' });
      const known = new Map(all().flatMap(f => f.scenes).flatMap(s => [[s.imageId, s.imageUrl], [s.videoId, s.videoUrl]]).filter(m => m[0]));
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
      res.json({ success: true, formations: all() });
    } catch (e) {
      console.error('Formation :', e.message);
      res.status(e.status || 502).json({ success: false, message: e.status ? e.message : 'Le Cloud ne répond pas. Réessayez.' });
    }
  };

  app.get('/api/formations', authenticate, (req, res) => res.json({ success: true, formations: all() }));
  app.post('/api/formations', authenticate, requireAdmin, save);
  app.put('/api/formations/:id', authenticate, requireAdmin, save);
  app.delete('/api/formations/:id', authenticate, requireAdmin, async (req, res) => {
    const old = all().find(f => f.id === req.params.id);
    db.formations = all().filter(f => f !== old);
    saveDB();
    await forget(mediaOf(old));
    res.json({ success: true, formations: all() });
  });

  app.post('/api/formations-sign', authenticate, requireAdmin, (req, res) => {
    const kind = req.body?.kind;
    if (!MEDIA[kind]) return res.status(400).json({ success: false, message: 'Type de fichier invalide' });
    if (!isCloudReady()) return res.status(503).json({ success: false, message: "L'envoi de fichiers n'est pas encore configuré." });
    res.json({ success: true, maxMb: MEDIA[kind].mb, uploadUrl: `${cloud.API}/${kind}/upload`, fields: cloud.signed({ public_id: PREFIX + crypto.randomUUID(), allowed_formats: MEDIA[kind].formats }) });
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
