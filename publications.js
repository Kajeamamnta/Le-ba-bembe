// ============================================================
// 📝 PUBLICATIONS DES MEMBRES : textes et photos
// Les photos partent directement du téléphone vers Cloudinary.
// ============================================================
const crypto = require('crypto');
const cloud = require('./cloud');

const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const VISIBILITIES = ['public', 'private'];

// Présentation du texte : seuls ces choix sont acceptés (dessinés par public/post-style.js)
const STYLES = {
  bg: ['none', 'ocean', 'sunset', 'forest', 'night', 'gold', 'rose', 'royal', 'wax', 'dots', 'fire'],
  font: ['normal', 'elegant', 'manuscrit', 'festif', 'affiche', 'cahier', 'machine'],
  size: ['s', 'm', 'l', 'xl'],
  align: ['left', 'center', 'right']
};
function cleanStyle(value) {
  const style = {};
  for (const [key, allowed] of Object.entries(STYLES)) if (allowed.includes(value?.[key])) style[key] = value[key];
  for (const key of ['bold', 'italic']) if (value?.[key] === true) style[key] = true;
  return style;
}

module.exports = function publicationRoutes(app, { db, saveDB, authenticate, isCloudReady }) {
  // Les sauvegardes plus anciennes n'ont pas encore cette liste
  const all = () => (db.publications = db.publications || []);
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const nameOf = id => {
    const u = db.users.find(x => x.id === id);
    return u ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ') : 'Ancien membre';
  };
  const canSee = (p, u) => p.visibility === 'public' || p.ownerId === u.id || u.role === 'admin';
  const prefix = u => `babembe/photos/${u.id}/`;

  const view = (p, u) => ({
    id: p.id, text: p.text, style: p.style || {}, photos: p.photos.map(x => x.url), visibility: p.visibility, createdAt: p.createdAt,
    author: nameOf(p.ownerId), avatar: db.users.find(x => x.id === p.ownerId)?.photoUrl || '', mine: p.ownerId === u.id, canDelete: p.ownerId === u.id || u.role === 'admin',
    likes: p.likes.length, liked: p.likes.includes(u.id),
    comments: p.comments.map(c => ({
      id: c.id, text: c.text, author: nameOf(c.userId), createdAt: c.createdAt,
      canDelete: c.userId === u.id || p.ownerId === u.id || u.role === 'admin'
    }))
  });

  const load = (req, res, next) => {
    req.publication = all().find(p => p.id === req.params.id);
    if (!req.publication || !canSee(req.publication, req.user)) return res.status(404).json({ success: false, message: 'Publication non trouvée' });
    next();
  };
  const send = (req, res) => { saveDB(); res.json({ success: true, publication: view(req.publication, req.user) }); };

  // ---------- Photo de profil ----------
  const avatarPrefix = u => `babembe/avatars/${u.id}/`;
  const photoOff = res => res.status(503).json({ success: false, message: "L'envoi de photos n'est pas encore configuré." });
  // L'ancienne image est effacée du Cloud ; si cela échoue, le profil est quand même mis à jour
  const forget = publicId => publicId && cloud.destroy('image', publicId).catch(e => console.error('Ancienne photo :', e.message));

  app.post('/api/me/photo/sign', authenticate, (req, res) => {
    if (!isCloudReady()) return photoOff(res);
    const fields = cloud.signed({ public_id: avatarPrefix(req.user) + crypto.randomUUID(), allowed_formats: 'jpg,jpeg,png,webp' });
    res.json({ success: true, uploadUrl: `${cloud.API}/image/upload`, fields });
  });

  app.put('/api/me/photo', authenticate, async (req, res) => {
    if (!isCloudReady()) return photoOff(res);
    const publicId = text(req.body?.publicId, 200);
    if (!publicId.startsWith(avatarPrefix(req.user)) || !/^[\w-]+(\/[\w-]+)+$/.test(publicId)) return res.status(400).json({ success: false, message: 'Photo invalide' });
    try {
      const info = await cloud.resource('image', 'upload', publicId);
      if (!info || info.bytes > MAX_PHOTO_BYTES) return res.status(400).json({ success: false, message: 'Photo invalide' });
      const old = req.user.photoId;
      Object.assign(req.user, { photoId: publicId, photoUrl: info.secure_url });
      saveDB();
      if (old !== publicId) await forget(old);
      res.json({ success: true, photoUrl: info.secure_url });
    } catch (e) {
      console.error('Photo de profil :', e.message);
      res.status(502).json({ success: false, message: 'Le Cloud ne répond pas. Réessayez.' });
    }
  });

  app.delete('/api/me/photo', authenticate, async (req, res) => {
    const old = req.user.photoId;
    delete req.user.photoId;
    delete req.user.photoUrl;
    saveDB();
    await forget(old);
    res.json({ success: true });
  });

  app.get('/api/publications', authenticate, (req, res) => {
    const publications = all().filter(p => canSee(p, req.user)).map(p => view(p, req.user))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({ success: true, publications, photosReady: isCloudReady() });
  });

  app.post('/api/publications/sign', authenticate, (req, res) => {
    if (!isCloudReady()) return res.status(503).json({ success: false, message: "L'envoi de photos n'est pas encore configuré." });
    const fields = cloud.signed({ public_id: prefix(req.user) + crypto.randomUUID(), allowed_formats: 'jpg,jpeg,png,webp,heic,gif' });
    res.json({ success: true, uploadUrl: `${cloud.API}/image/upload`, fields });
  });

  app.post('/api/publications', authenticate, async (req, res) => {
    const content = text(req.body?.text, 5000);
    const ids = Array.isArray(req.body?.photos) ? req.body.photos : [];
    const used = new Set(all().flatMap(p => p.photos.map(x => x.publicId)));
    if (ids.length > MAX_PHOTOS || new Set(ids).size !== ids.length
      || ids.some(id => typeof id !== 'string' || !id.startsWith(prefix(req.user)) || !/^[\w-]+(\/[\w-]+)+$/.test(id) || used.has(id))) {
      return res.status(400).json({ success: false, message: 'Photo invalide' });
    }
    if (!content && !ids.length) return res.status(400).json({ success: false, message: 'Écrivez un texte ou ajoutez une photo' });
    try {
      const photos = [];
      for (const publicId of ids) {
        const info = await cloud.resource('image', 'upload', publicId);
        if (!info || info.bytes > MAX_PHOTO_BYTES) return res.status(400).json({ success: false, message: 'Photo invalide' });
        photos.push({ publicId, url: info.secure_url });
      }
      const publication = {
        id: crypto.randomUUID(), ownerId: req.user.id, text: content, style: cleanStyle(req.body.style), photos,
        visibility: VISIBILITIES.includes(req.body.visibility) ? req.body.visibility : 'public',
        createdAt: new Date().toISOString(), likes: [], comments: []
      };
      all().push(publication);
      saveDB();
      res.json({ success: true, publication: view(publication, req.user) });
    } catch (e) {
      console.error('Publication :', e.message);
      res.status(502).json({ success: false, message: 'Le Cloud ne répond pas. Réessayez.' });
    }
  });

  app.put('/api/publications/:id', authenticate, load, (req, res) => {
    const p = req.publication;
    if (p.ownerId !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
    if (typeof req.body?.text === 'string') {
      const content = text(req.body.text, 5000);
      if (!content && !p.photos.length) return res.status(400).json({ success: false, message: 'Écrivez un texte ou ajoutez une photo' });
      p.text = content;
    }
    if (VISIBILITIES.includes(req.body?.visibility)) p.visibility = req.body.visibility;
    send(req, res);
  });

  app.delete('/api/publications/:id', authenticate, load, async (req, res) => {
    const p = req.publication;
    if (p.ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    try {
      for (const photo of p.photos) await cloud.destroy('image', photo.publicId);
      db.publications = all().filter(x => x !== p);
      saveDB();
      res.json({ success: true });
    } catch (e) {
      res.status(502).json({ success: false, message: 'Suppression impossible. Réessayez.' });
    }
  });

  app.post('/api/publications/:id/like', authenticate, load, (req, res) => {
    const likes = req.publication.likes;
    const i = likes.indexOf(req.user.id);
    if (i >= 0) likes.splice(i, 1); else likes.push(req.user.id);
    send(req, res);
  });

  app.post('/api/publications/:id/comments', authenticate, load, (req, res) => {
    const comment = text(req.body?.text, 500);
    if (!comment) return res.status(400).json({ success: false, message: 'Commentaire vide' });
    req.publication.comments.push({ id: crypto.randomUUID(), userId: req.user.id, text: comment, createdAt: new Date().toISOString() });
    send(req, res);
  });

  app.delete('/api/publications/:id/comments/:commentId', authenticate, load, (req, res) => {
    const p = req.publication;
    const c = p.comments.find(x => x.id === req.params.commentId);
    if (!c) return res.status(404).json({ success: false, message: 'Commentaire non trouvé' });
    if (c.userId !== req.user.id && p.ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    p.comments = p.comments.filter(x => x !== c);
    send(req, res);
  });
};
