// ============================================================
// Rubriques modifiables (Histoire, Galerie) : réservé à l'administrateur
// Le texte d'origine reste dans la page ; on ne garde ici que les changements.
// ============================================================
const crypto = require('crypto');
const cloud = require('./cloud');

const KEY = /^(history|gallery)-\d{1,2}$/;
const PREFIX = 'babembe/rubriques/';
const MAX_BYTES = 10 * 1024 * 1024;

module.exports = (app, { db, saveDB, authenticate, requireAdmin, isCloudReady }) => {
  const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const forget = id => id && cloud.destroy('image', id).catch(e => console.error('Ancienne image :', e.message));
  const off = res => res.status(503).json({ success: false, message: "L'envoi de photos n'est pas encore configuré." });

  app.get('/api/content', authenticate, (req, res) => res.json({ success: true, content: db.content || {} }));

  app.post('/api/content/sign', authenticate, requireAdmin, (req, res) => {
    if (!isCloudReady()) return off(res);
    res.json({ success: true, uploadUrl: `${cloud.API}/image/upload`, fields: cloud.signed({ public_id: PREFIX + crypto.randomUUID(), allowed_formats: 'jpg,jpeg,png,webp' }) });
  });

  app.put('/api/content/:key', authenticate, requireAdmin, async (req, res) => {
    const { key } = req.params;
    const title = clean(req.body?.title, 80);
    const text = clean(req.body?.text, 2000);
    if (!KEY.test(key) || !title) return res.status(400).json({ success: false, message: 'Le titre est obligatoire' });
    const old = (db.content || {})[key] || {};
    const card = { title, text };
    if (req.body.imageId) {
      const id = clean(req.body.imageId, 200);
      if (!isCloudReady()) return off(res);
      if (!id.startsWith(PREFIX) || !/^[\w-]+(\/[\w-]+)+$/.test(id)) return res.status(400).json({ success: false, message: 'Photo invalide' });
      try {
        const info = await cloud.resource('image', 'upload', id);
        if (!info || info.bytes > MAX_BYTES) return res.status(400).json({ success: false, message: 'Photo invalide' });
        Object.assign(card, { imageId: id, imageUrl: info.secure_url });
      } catch (e) {
        console.error('Image de rubrique :', e.message);
        return res.status(502).json({ success: false, message: 'Le Cloud ne répond pas. Réessayez.' });
      }
    } else if (!req.body.removeImage && old.imageId) {
      Object.assign(card, { imageId: old.imageId, imageUrl: old.imageUrl });
    }
    db.content = { ...db.content, [key]: card };
    saveDB();
    if (old.imageId && old.imageId !== card.imageId) await forget(old.imageId);
    res.json({ success: true, content: db.content });
  });

  // Revenir au texte et au dessin d'origine
  app.delete('/api/content/:key', authenticate, requireAdmin, async (req, res) => {
    const old = (db.content || {})[req.params.key];
    if (old && KEY.test(req.params.key)) {
      delete db.content[req.params.key];
      saveDB();
      await forget(old.imageId);
    }
    res.json({ success: true, content: db.content || {} });
  });
};
