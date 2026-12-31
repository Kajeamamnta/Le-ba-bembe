// ============================================================
// 🎬 VIDÉOS DES MEMBRES (30 minutes maximum)
// Le téléphone envoie la vidéo directement à Cloudinary.
// ============================================================
const crypto = require('crypto');
const cloud = require('./cloud');

const MAX_SECONDS = 30 * 60;
// Offre gratuite Cloudinary : 100 Mo par vidéo
const MAX_MB = Number(process.env.VIDEO_MAX_MB) || 100;
// Filtres proposés par public/effects.js
const FILTERS = ['none', 'eclat', 'doux', 'chaud', 'froid', 'vif', 'nb', 'vintage', 'cinema', 'nuit'];
const VISIBILITIES = ['public', 'private'];

module.exports = function videoRoutes(app, { db, saveDB, authenticate, isCloudReady }) {
  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const nameOf = id => {
    const u = db.users.find(x => x.id === id);
    return u ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ') : 'Ancien membre';
  };
  const defaultVisibility = u => u.videoSettings?.defaultVisibility || 'public';
  const canSee = (v, u) => v.visibility === 'public' || v.ownerId === u.id || u.role === 'admin';
  const prefix = u => `babembe/videos/${u.id}/`;

  const view = (v, u) => ({
    id: v.id, title: v.title, url: v.url, duration: v.duration, visibility: v.visibility, createdAt: v.createdAt,
    author: nameOf(v.ownerId),
    avatar: db.users.find(x => x.id === v.ownerId)?.photoUrl || '',
    mine: v.ownerId === u.id,
    canDelete: v.ownerId === u.id || u.role === 'admin',
    views: v.views || 0,
    likes: v.likes.length, liked: v.likes.includes(u.id),
    saved: v.savedBy.includes(u.id),
    filter: v.filter || 'none',
    reposts: v.reposts.length, reposted: v.reposts.some(r => r.userId === u.id),
    repostedBy: v.reposts.length ? nameOf(v.reposts[v.reposts.length - 1].userId) : null,
    lastActivity: v.reposts.length ? v.reposts[v.reposts.length - 1].date : v.createdAt,
    comments: v.comments.map(c => ({
      id: c.id, text: c.text, author: nameOf(c.userId), createdAt: c.createdAt,
      canDelete: c.userId === u.id || v.ownerId === u.id || u.role === 'admin'
    }))
  });

  const ready = (req, res, next) => isCloudReady()
    ? next()
    : res.status(503).json({ success: false, message: "Le stockage vidéo n'est pas encore configuré." });

  // Retrouve la vidéo et vérifie que le membre a le droit de la voir
  const load = (req, res, next) => {
    req.video = db.videos.find(v => v.id === req.params.id);
    if (!req.video || !canSee(req.video, req.user)) return res.status(404).json({ success: false, message: 'Vidéo non trouvée' });
    next();
  };
  const send = (req, res) => { saveDB(); res.json({ success: true, video: view(req.video, req.user) }); };

  app.get('/api/videos', authenticate, (req, res) => {
    const videos = db.videos.filter(v => canSee(v, req.user)).map(v => view(v, req.user))
      .sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity));
    res.json({ success: true, videos, ready: isCloudReady(), maxMb: MAX_MB, maxSeconds: MAX_SECONDS, settings: { defaultVisibility: defaultVisibility(req.user) } });
  });

  app.put('/api/videos-settings', authenticate, (req, res) => {
    if (!VISIBILITIES.includes(req.body?.defaultVisibility)) return res.status(400).json({ success: false, message: 'Visibilité invalide' });
    req.user.videoSettings = { defaultVisibility: req.body.defaultVisibility };
    // Appliquer aussi aux vidéos déjà publiées, si demandé
    if (req.body.applyToAll === true) db.videos.filter(v => v.ownerId === req.user.id).forEach(v => { v.visibility = req.body.defaultVisibility; });
    saveDB();
    res.json({ success: true });
  });

  // 1) Autorisation d'envoi signée
  app.post('/api/videos/sign', authenticate, ready, (req, res) => {
    const fields = cloud.signed({ public_id: prefix(req.user) + crypto.randomUUID(), allowed_formats: 'mp4,mov,webm' });
    res.json({ success: true, uploadUrl: `${cloud.API}/video/upload`, fields });
  });

  // 2) Publication après l'envoi : on vérifie la durée et la taille auprès de Cloudinary
  app.post('/api/videos', authenticate, ready, async (req, res) => {
    try {
      const publicId = text(req.body?.publicId, 200);
      if (!publicId.startsWith(prefix(req.user)) || !/^[\w-]+(\/[\w-]+)+$/.test(publicId) || db.videos.some(v => v.publicId === publicId)) {
        return res.status(400).json({ success: false, message: 'Vidéo invalide' });
      }
      const info = await cloud.resource('video', 'upload', publicId);
      if (!info) return res.status(400).json({ success: false, message: 'Vidéo introuvable' });
      const duration = Number(info.duration);
      if (!(duration > 0) || duration > MAX_SECONDS + 1 || info.bytes > MAX_MB * 1024 * 1024) {
        await cloud.destroyVideo(publicId);
        return res.status(400).json({ success: false, message: `Vidéo refusée : 30 minutes et ${MAX_MB} Mo maximum.` });
      }
      const video = {
        id: crypto.randomUUID(), publicId, format: info.format, url: info.secure_url,
        title: text(req.body.title, 120) || 'Sans titre',
        visibility: VISIBILITIES.includes(req.body.visibility) ? req.body.visibility : defaultVisibility(req.user),
        duration, filter: FILTERS.includes(req.body.filter) ? req.body.filter : 'none', ownerId: req.user.id, createdAt: new Date().toISOString(),
        likes: [], savedBy: [], reposts: [], comments: []
      };
      db.videos.push(video);
      saveDB();
      res.json({ success: true, video: view(video, req.user) });
    } catch (e) {
      console.error('Publication vidéo :', e.message);
      res.status(502).json({ success: false, message: 'Le Cloud ne répond pas. Réessayez.' });
    }
  });

  app.put('/api/videos/:id', authenticate, load, (req, res) => {
    if (req.video.ownerId !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
    const title = text(req.body?.title, 120);
    if (title) req.video.title = title;
    if (VISIBILITIES.includes(req.body?.visibility)) req.video.visibility = req.body.visibility;
    send(req, res);
  });

  app.delete('/api/videos/:id', authenticate, ready, load, async (req, res) => {
    if (req.video.ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    try {
      await cloud.destroyVideo(req.video.publicId);
      db.videos = db.videos.filter(v => v.id !== req.video.id);
      saveDB();
      res.json({ success: true });
    } catch (e) {
      res.status(502).json({ success: false, message: 'Suppression impossible. Réessayez.' });
    }
  });

  // J'aime et Enregistrer (on / off)
  const toggle = key => (req, res) => {
    const list = req.video[key];
    const i = list.indexOf(req.user.id);
    if (i >= 0) list.splice(i, 1); else list.push(req.user.id);
    send(req, res);
  };
  // Une vue par membre, par vidéo et par jour (sert au classement)
  app.post('/api/videos/:id/view', authenticate, load, (req, res) => {
    const day = offset => new Date(Date.now() + 3600e3 - offset * 86400e3).toISOString().slice(0, 10);
    const log = (req.video.viewLog = req.video.viewLog || {});
    const today = (log[day(0)] = log[day(0)] || []);
    if (!today.includes(req.user.id)) {
      today.push(req.user.id);
      req.video.views = (req.video.views || 0) + 1;
      Object.keys(log).filter(d => d < day(30)).forEach(d => delete log[d]);
      saveDB();
    }
    res.json({ success: true, views: req.video.views || 0 });
  });

  app.post('/api/videos/:id/like', authenticate, load, toggle('likes'));
  app.post('/api/videos/:id/save', authenticate, load, toggle('savedBy'));

  app.post('/api/videos/:id/repost', authenticate, load, (req, res) => {
    if (req.video.visibility !== 'public') return res.status(400).json({ success: false, message: 'Une vidéo privée ne peut pas être republiée' });
    const i = req.video.reposts.findIndex(r => r.userId === req.user.id);
    if (i >= 0) req.video.reposts.splice(i, 1); else req.video.reposts.push({ userId: req.user.id, date: new Date().toISOString() });
    send(req, res);
  });

  app.post('/api/videos/:id/comments', authenticate, load, (req, res) => {
    const comment = text(req.body?.text, 500);
    if (!comment) return res.status(400).json({ success: false, message: 'Commentaire vide' });
    req.video.comments.push({ id: crypto.randomUUID(), userId: req.user.id, text: comment, createdAt: new Date().toISOString() });
    send(req, res);
  });

  app.delete('/api/videos/:id/comments/:commentId', authenticate, load, (req, res) => {
    const c = req.video.comments.find(x => x.id === req.params.commentId);
    if (!c) return res.status(404).json({ success: false, message: 'Commentaire non trouvé' });
    if (c.userId !== req.user.id && req.video.ownerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
    req.video.comments = req.video.comments.filter(x => x !== c);
    send(req, res);
  });

  app.get('/api/videos/:id/download', authenticate, ready, load, (req, res) => {
    res.json({ success: true, url: cloud.downloadUrl('video', { public_id: req.video.publicId, format: req.video.format, type: 'upload', attachment: 'true' }) });
  });
};
