// ============================================================
// 🌍 LE BA BEMBE - BACKEND MONO-BLOC
// Serveur complet : API, Auth, Chat temps réel, Upload, IA
// ============================================================

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cloud = require('./cloud');
const videoRoutes = require('./videos');
const genealogyRoutes = require('./genealogy');
const newsRoutes = require('./news');
const callFeatures = require('./calls');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 3e6 }); // messages vocaux

// ============================================================
// CONFIGURATION
// ============================================================
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// Créer les dossiers nécessaires
[DATA_DIR, UPLOAD_DIR, path.join(UPLOAD_DIR, 'images'), path.join(UPLOAD_DIR, 'videos'), path.join(UPLOAD_DIR, 'documents')].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Clé secrète : variable d'environnement, sinon générée une fois et conservée
const SECRET_FILE = path.join(DATA_DIR, 'secret.key');
const STABLE_SECRET = process.env.JWT_SECRET || cloud.deriveKey('sessions-le-ba-bembe');
if (!STABLE_SECRET && !fs.existsSync(SECRET_FILE)) fs.writeFileSync(SECRET_FILE, crypto.randomBytes(48).toString('hex'));
const JWT_SECRET = STABLE_SECRET || fs.readFileSync(SECRET_FILE, 'utf8').trim();
const { normalizePhone } = require('./phone');
const publicUser = u => ({ ...u, password: undefined });
// En vie / décédé pour le père et la mère ; la date n'est gardée que si décédé
const parentStatus = body => Object.fromEntries(['father', 'mother'].flatMap(p => {
  const life = ['alive', 'deceased'].includes(body?.[p + 'Life']) ? body[p + 'Life'] : '';
  const date = body?.[p + 'DeathDate'];
  const valid = life === 'deceased' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= new Date().toISOString().slice(0, 10);
  return [[p + 'Life', life], [p + 'DeathDate', valid ? date : '']];
}));
const fullName = u => [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ');
// Les coordonnées ne sont visibles que par le membre lui-même et l'administrateur
const visibleUser = (u, viewer) => (viewer.role === 'admin' || viewer.id === u.id
  ? publicUser(u)
  : { ...publicUser(u), email: undefined, phone: undefined, birthPlace: undefined, birthDate: undefined });
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => typeof obj?.[k] === 'string').map(k => [k, obj[k]]));

// ============================================================
// MIDDLEWARES
// ============================================================
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));
// Lien entre le site et l'application Android (les dossiers « .xxx » sont ignorés sinon)
app.use('/.well-known', express.static(path.join(__dirname, 'public', '.well-known')));

// ============================================================
// BASE DE DONNÉES LOCALE (fichiers JSON)
// ============================================================
const db = {
  users: [],
  posts: [],
  messages: [],
  genealogy: [],
  media: [],
  videos: [],
  content: {},
  settings: {
    siteName: 'Le Ba Bembe',
    contactEmail: 'contact@babembe.com',
    language: 'fr',
    registrationsOpen: true
  }
};

function loadDB() {
  const dbFile = path.join(DATA_DIR, 'database.json');
  if (fs.existsSync(dbFile)) {
    const data = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    Object.assign(db, data);
  } else {
    // Données initiales : un seul administrateur, mot de passe non public
    const adminPassword = process.env.ADMIN_PASSWORD || crypto.randomBytes(6).toString('hex');
    db.users = [
      { id: '1', firstName: 'Jean', lastName: 'Mulonda', email: 'admin@babembe.com', password: bcrypt.hashSync(adminPassword, 10), phone: '+243000000001', village: 'Lubumbashi', clan: 'Mulonda', role: 'admin', isActive: true, createdAt: new Date() }
    ];
    console.log(`🔑 Admin : admin@babembe.com / ${adminPassword}  (notez-le, il ne sera plus affiché)`);
    db.posts = [
      { id: '1', title: 'Cérémonie traditionnelle ce weekend', content: 'Les anciens organisent une cérémonie de rappel des ancêtres.', category: 'culture', author: 'Jean Mulonda', type: 'ai-generated', createdAt: new Date() },
      { id: '2', title: 'Rencontre de la diaspora à Paris 2027', content: 'Save the date ! Mars 2027.', category: 'événement', author: 'Marie Kashala', type: 'ai-generated', createdAt: new Date() }
    ];
    saveDB();
  }
}

function saveDB() {
  fs.writeFileSync(path.join(DATA_DIR, 'database.json'), JSON.stringify(db, null, 2));
  scheduleBackup();
}

// ---------- Copie de la base dans le Cloud (survit aux redémarrages) ----------
let cloudReady = false; // vrai seulement si la sauvegarde a pu être relue
// Cause affichée dans /api/health (ne contient aucun secret)
let cloudProblem = cloud.enabled ? null : 'Aucune adresse cloudinary://CLE:SECRET@NOM trouvée';
let backupTimer = null;
let backupQueue = Promise.resolve();

function flushBackup() {
  clearTimeout(backupTimer);
  backupTimer = null;
  backupQueue = backupQueue
    .then(() => cloud.uploadBackup(JSON.stringify(db)))
    .catch(e => { console.error('⚠️ Sauvegarde Cloud échouée :', e.message); scheduleBackup(30000); });
  return backupQueue;
}

function scheduleBackup(delay = 3000) {
  if (cloudReady && !backupTimer) backupTimer = setTimeout(flushBackup, delay);
}

// Render envoie SIGTERM avant d'arrêter le serveur
process.on('SIGTERM', () => {
  (backupTimer ? flushBackup() : backupQueue).finally(() => process.exit(0));
});

async function initDB() {
  if (cloud.enabled) {
    try {
      const dbFile = path.join(DATA_DIR, 'database.json');
      if (!fs.existsSync(dbFile)) {
        const backup = await cloud.restoreBackup();
        if (backup) fs.writeFileSync(dbFile, backup);
      }
      cloudReady = true;
    } catch (e) {
      // On ne sauvegarde rien, pour ne pas écraser la copie existante
      cloudProblem = /^Cloudinary \d+$/.test(e.message) ? e.message : 'Connexion à Cloudinary impossible';
      console.error('⚠️ Cloud indisponible, vidéos et sauvegarde désactivées :', e.message);
    }
  }
  if (cloudProblem) console.error('⚠️ Stockage vidéo inactif :', cloudProblem);
  loadDB();
  scheduleBackup();
}

// ============================================================
// AUTHENTIFICATION
// ============================================================
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: 'Non authentifié' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = db.users.find(u => u.id === decoded.id);
    if (!req.user || !req.user.isActive) return res.status(401).json({ success: false, message: 'Utilisateur non trouvé' });
    next();
  } catch (e) { res.status(401).json({ success: false, message: 'Token invalide' }); }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Accès admin requis' });
  next();
};

const { ownerId, isProtected } = require('./admins')({ db, saveDB });

// ============================================================
// ROUTES API
// ============================================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '🌍 Le Ba Bembe API', users: db.users.length, posts: db.posts.length, assistantIA: require('./ai').enabled(), email: mailFeatures.ready(), videoStorage: cloudReady, videoStorageProblem: cloudProblem, news: (db.news?.status || []).map(s => ({ source: s.name, articles: s.count, error: s.error })) });
});

// Ce numéro sert-il déjà à un autre membre ?
const phoneTaken = (phone, code, except) => db.users.some(u => u.id !== except && normalizePhone(u.phone, code) === phone);

// INSCRIPTION
app.post('/api/auth/register', (req, res) => {
  if (!db.settings.registrationsOpen) return res.status(403).json({ success: false, message: 'Inscriptions fermées' });
  const f = pick(req.body, ['firstName', 'lastName', 'email', 'password', 'phone', 'phoneCode', 'village', 'clan', 'location', 'middleName', 'birthDate', 'birthPlace', 'ancestor', 'father', 'mother', 'sex', 'fatherLife', 'fatherDeathDate', 'motherLife', 'motherDeathDate']);
  const email = (f.email || '').trim().toLowerCase();
  const phone = normalizePhone(f.phone, f.phoneCode);
  if (!f.firstName || !f.password || f.password.length < 6) return res.status(400).json({ success: false, message: 'Champs requis manquants (mot de passe : 6 caractères minimum)' });
  if (f.phone?.trim() && !phone) return res.status(400).json({ success: false, message: 'Numéro de téléphone invalide : vérifiez le pays et le numéro' });
  if (!email && !phone) return res.status(400).json({ success: false, message: 'Indiquez un numéro de téléphone ou un email' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Email invalide' });
  if (email && db.users.some(u => u.email === email)) return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
  if (phone && phoneTaken(phone, f.phoneCode)) return res.status(400).json({ success: false, message: 'Numéro de téléphone déjà utilisé' });

  const newUser = {
    id: crypto.randomUUID(),
    firstName: f.firstName, lastName: f.lastName || '', email,
    password: bcrypt.hashSync(f.password, 10),
    phone, village: f.village || '', clan: f.clan || '',
    location: f.location || '', role: 'member',
    ...Object.fromEntries(['middleName', 'birthDate', 'birthPlace', 'ancestor', 'father', 'mother'].map(k => [k, (f[k] || '').trim().slice(0, 100)])),
    sex: f.sex === 'F' ? 'F' : 'M', ...parentStatus(f), isActive: true,
    createdAt: new Date()
  };
  db.users.push(newUser);
  syncUser(newUser);
  saveDB();

  const token = jwt.sign({ id: newUser.id }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ success: true, token, user: publicUser(newUser) });
});

// CONNEXION
app.post('/api/auth/login', (req, res) => {
  // « email » contient l'identifiant saisi : une adresse email ou un numéro de téléphone
  const f = pick(req.body, ['email', 'password', 'phoneCode']);
  const login = (f.email || '').trim().toLowerCase();
  const phone = login.includes('@') ? '' : normalizePhone(login, f.phoneCode);
  const matches = db.users.filter(u => (login.includes('@') ? u.email === login : phone && normalizePhone(u.phone, f.phoneCode) === phone));
  const user = matches.find(u => bcrypt.compareSync(f.password || '', u.password));
  if (!user) return res.status(401).json({ success: false, message: 'Identifiant ou mot de passe incorrect' });
  if (!user.isActive) return res.status(403).json({ success: false, message: 'Compte désactivé' });

  const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ success: true, token, user: publicUser(user) });
});

// PROFIL
app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ success: true, user: { ...req.user, password: undefined } });
});

// UTILISATEURS
app.get('/api/users', authenticate, (req, res) => {
  const owner = ownerId();
  const users = db.users.map(u => ({ ...visibleUser(u, req.user), owner: u.id === owner || undefined }));
  res.json({ success: true, users });
});

app.get('/api/users/:id', authenticate, (req, res) => {
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
  res.json({ success: true, user: visibleUser(user, req.user) });
});

app.put('/api/users/:id', authenticate, (req, res) => {
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
  if (req.user.id !== user.id && (req.user.role !== 'admin' || isProtected(user, req.user))) return res.status(403).json({ success: false, message: 'Non autorisé' });
  
  // Un membre ne peut pas se donner le rôle admin
  const changes = pick(req.body, ['firstName', 'middleName', 'lastName', 'village', 'clan', 'location', 'birthPlace', 'birthDate']);
  if (req.user.role !== 'admin' && user.clan) delete changes.clan;
  for (const k of Object.keys(changes)) changes[k] = changes[k].trim().slice(0, 100);
  if (changes.firstName === '') return res.status(400).json({ success: false, message: 'Le prénom est obligatoire' });

  // Email et téléphone servent à se connecter : les changer demande le mot de passe actuel
  const ids = {};
  if (typeof req.body.email === 'string') {
    const email = req.body.email.trim().toLowerCase();
    if (email !== (user.email || '')) {
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Email invalide' });
      if (email && db.users.some(u => u.email === email)) return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
      ids.email = email;
    }
  }
  if (typeof req.body.phone === 'string' && req.body.phone.trim() !== (user.phone || '')) {
    const typed = req.body.phone.trim();
    const phone = normalizePhone(typed, req.body.phoneCode);
    if (typed && !phone) return res.status(400).json({ success: false, message: 'Numéro de téléphone invalide : vérifiez le pays et le numéro' });
    if (phone && phoneTaken(phone, req.body.phoneCode, user.id)) return res.status(400).json({ success: false, message: 'Numéro de téléphone déjà utilisé' });
    if (phone !== (user.phone || '')) ids.phone = phone;
  }
  if (Object.keys(ids).length) {
    if (req.user.id !== user.id) return res.status(403).json({ success: false, message: 'Seul le membre peut changer son email ou son numéro' });
    if (typeof req.body.password !== 'string' || !bcrypt.compareSync(req.body.password, user.password)) {
      return res.status(400).json({ success: false, message: 'Mot de passe actuel incorrect' });
    }
    if (!(ids.email ?? user.email) && !(ids.phone ?? user.phone)) return res.status(400).json({ success: false, message: 'Gardez au moins un email ou un numéro de téléphone' });
    Object.assign(changes, ids);
  }
  // Filiation : un membre remplit un champ vide, seul l'administrateur le modifie ensuite
  const family = pick(req.body, ['ancestor', 'father', 'mother', 'sex']);
  for (const [k, v] of Object.entries(family)) {
    const value = v.trim().slice(0, 100);
    if (k === 'sex' && !['M', 'F'].includes(value)) continue;
    if ((req.user.role === 'admin' || !user[k]) && value !== (user[k] || '')) changes[k] = value;
  }
  // Un membre peut signaler un décès ; ensuite seul l'administrateur corrige
  const status = parentStatus(req.body);
  for (const p of ['father', 'mother']) {
    if (!status[p + 'Life']) continue;
    if (req.user.role !== 'admin' && user[p + 'Life'] === 'deceased' && user[p + 'DeathDate']) continue;
    if (req.user.role !== 'admin' && user[p + 'Life'] === 'deceased' && status[p + 'Life'] !== 'deceased') continue;
    changes[p + 'Life'] = status[p + 'Life'];
    changes[p + 'DeathDate'] = status[p + 'DeathDate'];
  }
  const changed = Object.keys(changes).filter(k => changes[k] !== (user[k] || ''));
  Object.assign(user, changes);
  syncUser(user, changed);
  if (req.user.role === 'admin') {
    // Le rôle se change uniquement par /api/users/:id/role ; le principal reste toujours actif
    if (typeof req.body.isActive === 'boolean' && user.id !== ownerId()) user.isActive = req.body.isActive;
  }
  saveDB();
  res.json({ success: true, user: { ...user, password: undefined } });
});

// Nommer ou retirer un administrateur
app.put('/api/users/:id/role', authenticate, requireAdmin, (req, res) => {
  if (req.user.id !== ownerId()) return res.status(403).json({ success: false, message: "Seul l'administrateur principal peut faire cela" });
  const user = db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
  if (user.id === req.user.id) return res.status(400).json({ success: false, message: "L'administrateur principal ne peut pas être retiré" });
  if (!['admin', 'member'].includes(req.body.role)) return res.status(400).json({ success: false, message: 'Rôle inconnu' });
  user.role = req.body.role;
  saveDB();
  res.json({ success: true });
});

app.delete('/api/users/:id', authenticate, requireAdmin, (req, res) => {
  const user = db.users.find(u => u.id === req.params.id);
  if (user && (user.id === ownerId() || isProtected(user, req.user))) return res.status(403).json({ success: false, message: 'Cet administrateur ne peut pas être supprimé' });
  db.users = db.users.filter(u => u.id !== req.params.id);
  saveDB();
  res.json({ success: true, message: 'Utilisateur supprimé' });
});

// POSTS / ACTUALITÉS
app.get('/api/posts', (req, res) => {
  const { category, type } = req.query;
  let posts = db.posts;
  if (category) posts = posts.filter(p => p.category === category);
  if (type) posts = posts.filter(p => p.type === type);
  res.json({ success: true, posts: posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) });
});

app.post('/api/posts', authenticate, (req, res) => {
  const post = { ...pick(req.body, ['title', 'content', 'category']), id: crypto.randomUUID(), type: 'member', author: fullName(req.user), createdAt: new Date() };
  db.posts.push(post);
  saveDB();
  res.json({ success: true, post });
});

app.put('/api/posts/:id', authenticate, requireAdmin, (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ success: false, message: 'Post non trouvé' });
  Object.assign(post, pick(req.body, ['title', 'content', 'category']));
  saveDB();
  res.json({ success: true, post });
});

app.delete('/api/posts/:id', authenticate, requireAdmin, (req, res) => {
  db.posts = db.posts.filter(p => p.id !== req.params.id);
  saveDB();
  res.json({ success: true, message: 'Post supprimé' });
});

// GÉNÉALOGIE (recalculée à partir des inscriptions)
const { syncUser } = genealogyRoutes(app, { db, saveDB, authenticate, requireAdmin });

// MÉDIAS (Upload)
const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'video/mp4': '.mp4', 'application/pdf': '.pdf' };
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const type = file.mimetype.startsWith('image/') ? 'images' : file.mimetype.startsWith('video/') ? 'videos' : 'documents';
    cb(null, path.join(UPLOAD_DIR, type));
  },
  filename: (req, file, cb) => cb(null, crypto.randomUUID() + ALLOWED[file.mimetype])
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 }, fileFilter: (req, file, cb) => cb(null, Object.hasOwn(ALLOWED, file.mimetype)) });

app.post('/api/media/upload', authenticate, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'Aucun fichier ou type non autorisé' });
  const media = {
    id: Date.now().toString(),
    filename: req.file.filename,
    originalName: req.file.originalname,
    url: '/uploads/' + (req.file.mimetype.startsWith('image/') ? 'images' : req.file.mimetype.startsWith('video/') ? 'videos' : 'documents') + '/' + req.file.filename,
    type: req.file.mimetype,
    size: req.file.size,
    uploadedBy: req.user.id,
    createdAt: new Date()
  };
  db.media.push(media);
  saveDB();
  res.json({ success: true, media });
});

app.get('/api/media', authenticate, (req, res) => {
  res.json({ success: true, media: db.media });
});

// VIDÉOS DES MEMBRES
videoRoutes(app, { db, saveDB, authenticate, isCloudReady: () => cloudReady });
require('./publications')(app, { db, saveDB, authenticate, isCloudReady: () => cloudReady });
require('./content')(app, { db, saveDB, authenticate, requireAdmin, isCloudReady: () => cloudReady });
require('./formations')(app, { db, saveDB, authenticate, requireAdmin, isCloudReady: () => cloudReady });

// PARAMÈTRES (Admin)
app.get('/api/settings', authenticate, requireAdmin, (req, res) => {
  res.json({ success: true, settings: db.settings });
});

app.put('/api/settings', authenticate, requireAdmin, (req, res) => {
  const { ownerId: ignored, ...settings } = req.body; // le principal ne se change pas d'ici
  Object.assign(db.settings, settings);
  saveDB();
  res.json({ success: true, settings: db.settings });
});

// MESSAGERIE DE L'ADMINISTRATEUR ET BOÎTES DE DIALOGUE
const mailFeatures = require('./mail')(app, { db, saveDB, authenticate, requireAdmin });

// ACTUALITÉS, ANNIVERSAIRES, ASSISTANT
const newsFeatures = newsRoutes(app, { db, saveDB, authenticate, requireAdmin });

// ============================================================
// SOCKET.IO - CHAT TEMPS RÉEL
// ============================================================
const onlineUsers = new Map();

// Seuls les membres connectés accèdent au chat
io.use((socket, next) => {
  try {
    const { id } = jwt.verify(socket.handshake.auth?.token, JWT_SECRET);
    socket.user = db.users.find(u => u.id === id && u.isActive);
    next(socket.user ? undefined : new Error('Non autorisé'));
  } catch (e) { next(new Error('Non autorisé')); }
});

io.on('connection', (socket) => {
  console.log('✅ Utilisateur connecté:', socket.user.email);
  onlineUsers.set(socket.user.id, socket.id);
  io.emit('users-online', Array.from(onlineUsers.keys()));
  socket.on('typing', (data) => {
    socket.broadcast.emit('user-typing', data);
  });
  
  socket.on('disconnect', () => {
    for (let [userId, sockId] of onlineUsers) {
      // Le membre reste en ligne s'il a encore un autre appareil connecté
      if (userId === socket.user.id && !io.sockets.adapter.rooms.get(`user:${userId}`)?.size) { onlineUsers.delete(userId); break; }
    }
    io.emit('users-online', Array.from(onlineUsers.keys()));
  });
});

const chat = require('./chat')(io, { db, saveDB });
callFeatures(app, io, { db, authenticate, chat, isCloudReady: () => cloudReady, uploadDir: UPLOAD_DIR });

// ============================================================
// ROUTE PRINCIPALE (sert le frontend)
// ============================================================
// Thème du site : choisi par un administrateur, pour ceux qui n'en ont pas choisi un eux-mêmes
const SITE_THEMES = ['terre_ancestrale', 'or_royal', 'savane_moderne', 'nuit_etoilee', 'soleil_levant'];
app.get('/api/settings/theme', (req, res) => res.json({ success: true, theme: db.settings.theme || null }));
app.post('/api/settings/theme', authenticate, requireAdmin, (req, res) => {
  if (!SITE_THEMES.includes(req.body.theme)) return res.status(400).json({ success: false, message: 'Thème inconnu' });
  db.settings.theme = req.body.theme;
  saveDB();
  res.json({ success: true, theme: db.settings.theme });
});

app.get('/admin/theme-selector', (req, res) => res.redirect('/theme-selector'));

// Pages du clan (views/*.ejs)
app.get(['/histoire', '/galerie', '/theme-selector'], (req, res) => {
  const name = req.path.split('/')[1].toLowerCase();
  const theme = SITE_THEMES.includes(db.settings.theme) ? db.settings.theme : 'terre_ancestrale';
  // Sur les pages à lire, le choix personnel passe avant ; la page de sélection montre le thème du site
  const script = name === 'theme-selector'
    ? `// Joint la session de l'administrateur à l'enregistrement
  const send = window.fetch.bind(window);
  window.fetch = (url, options = {}) => {
    let token = null;
    try { token = localStorage.getItem('session'); } catch {}
    return send(url, { ...options, headers: { ...options.headers, Authorization: 'Bearer ' + token } });
  };`
    : `try {
    let t = localStorage.getItem('theme');
    if (t === 'dark') t = 'nuit_etoilee';
    if (${JSON.stringify(SITE_THEMES)}.includes(t)) {
      document.documentElement.dataset.theme = t;
      document.querySelector('link[href^="/css/themes/"]').href = '/css/themes/' + t + '.css';
    }
  } catch {}`;
  const page = fs.readFileSync(path.join(__dirname, 'views', `${name}.ejs`), 'utf8')
    .replaceAll('<%= currentTheme %>', theme)
    .replace('<html lang="fr">', `<html lang="fr" data-theme="${theme}">`)
    .replace('</head>', `<script>
  ${script}
</script>
</head>`);
  res.type('html').send(page);
});
// Bouton « Partager vos témoignages »
app.get('/contact', (req, res) => {
  const address = process.env.MAIL_ADDRESS;
  res.redirect(address ? `mailto:${address}?subject=${encodeURIComponent('Témoignage sur le clan')}` : '/');
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.htm'));
});

// ============================================================
// DÉMARRAGE DU SERVEUR
// ============================================================
initDB().then(() => server.listen(PORT, () => {
  newsFeatures.start();
  console.log(`
╔══════════════════════════════════════════╗
║   🌍 LE BA BEMBE - SERVEUR DÉMARRÉ      ║
║   📡 Port: ${PORT}                        ║
║   🔗 URL: http://localhost:${PORT}        ║
║   📊 API: http://localhost:${PORT}/api    ║
║   💬 Socket.IO: Actif                    ║
║   👥 Utilisateurs: ${db.users.length}              ║
║   📰 Posts: ${db.posts.length}                    ║
╚══════════════════════════════════════════╝
  `);
}));