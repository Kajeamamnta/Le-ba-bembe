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
if (!process.env.JWT_SECRET && !fs.existsSync(SECRET_FILE)) fs.writeFileSync(SECRET_FILE, crypto.randomBytes(48).toString('hex'));
const JWT_SECRET = process.env.JWT_SECRET || fs.readFileSync(SECRET_FILE, 'utf8').trim();
const publicUser = u => ({ ...u, password: undefined });
const fullName = u => [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ');
// Les coordonnées ne sont visibles que par le membre lui-même et l'administrateur
const visibleUser = (u, viewer) => (viewer.role === 'admin' || viewer.id === u.id
  ? publicUser(u)
  : { ...publicUser(u), email: undefined, phone: undefined, birthPlace: undefined });
const pick = (obj, keys) => Object.fromEntries(keys.filter(k => typeof obj?.[k] === 'string').map(k => [k, obj[k]]));

// ============================================================
// MIDDLEWARES
// ============================================================
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));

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

// ============================================================
// ROUTES API
// ============================================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '🌍 Le Ba Bembe API', users: db.users.length, posts: db.posts.length, videoStorage: cloudReady, videoStorageProblem: cloudProblem });
});

// INSCRIPTION
app.post('/api/auth/register', (req, res) => {
  if (!db.settings.registrationsOpen) return res.status(403).json({ success: false, message: 'Inscriptions fermées' });
  const f = pick(req.body, ['firstName', 'lastName', 'email', 'password', 'phone', 'village', 'clan', 'location']);
  const email = (f.email || '').trim().toLowerCase();
  if (!f.firstName || !email || !f.password || f.password.length < 6) return res.status(400).json({ success: false, message: 'Champs requis manquants (mot de passe : 6 caractères minimum)' });
  if (db.users.find(u => u.email === email)) return res.status(400).json({ success: false, message: 'Email déjà utilisé' });

  const newUser = {
    id: crypto.randomUUID(),
    firstName: f.firstName, lastName: f.lastName || '', email,
    password: bcrypt.hashSync(f.password, 10),
    phone: f.phone || '', village: f.village || '', clan: f.clan || '',
    location: f.location || '', role: 'member', isActive: true,
    createdAt: new Date()
  };
  db.users.push(newUser);
  saveDB();

  const token = jwt.sign({ id: newUser.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: publicUser(newUser) });
});

// CONNEXION
app.post('/api/auth/login', (req, res) => {
  const f = pick(req.body, ['email', 'password']);
  const user = db.users.find(u => u.email === (f.email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(f.password || '', user.password)) {
    return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });
  }
  if (!user.isActive) return res.status(403).json({ success: false, message: 'Compte désactivé' });

  const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: publicUser(user) });
});

// PROFIL
app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ success: true, user: { ...req.user, password: undefined } });
});

// UTILISATEURS
app.get('/api/users', authenticate, (req, res) => {
  const users = db.users.map(u => visibleUser(u, req.user));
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
  if (req.user.id !== user.id && req.user.role !== 'admin') return res.status(403).json({ success: false, message: 'Non autorisé' });
  
  // Un membre ne peut pas se donner le rôle admin
  const changes = pick(req.body, ['firstName', 'middleName', 'lastName', 'phone', 'village', 'clan', 'location', 'birthPlace']);
  for (const k of Object.keys(changes)) changes[k] = changes[k].trim().slice(0, 100);
  if (changes.firstName === '') return res.status(400).json({ success: false, message: 'Le prénom est obligatoire' });

  // Changer d'email (= identifiant de connexion) demande le mot de passe actuel
  if (typeof req.body.email === 'string') {
    const email = req.body.email.trim().toLowerCase();
    if (email !== user.email) {
      if (req.user.id !== user.id) return res.status(403).json({ success: false, message: 'Seul le membre peut changer son email' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, message: 'Email invalide' });
      if (db.users.some(u => u.email === email)) return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
      if (typeof req.body.password !== 'string' || !bcrypt.compareSync(req.body.password, user.password)) {
        return res.status(400).json({ success: false, message: 'Mot de passe actuel incorrect' });
      }
      changes.email = email;
    }
  }
  Object.assign(user, changes);
  if (req.user.role === 'admin') {
    if (['admin', 'member'].includes(req.body.role)) user.role = req.body.role;
    if (typeof req.body.isActive === 'boolean') user.isActive = req.body.isActive;
  }
  saveDB();
  res.json({ success: true, user: { ...user, password: undefined } });
});

app.delete('/api/users/:id', authenticate, requireAdmin, (req, res) => {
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

// GÉNÉALOGIE
app.get('/api/genealogy', authenticate, (req, res) => {
  res.json({ success: true, families: db.genealogy });
});

// Nettoie les champs d'une famille (texte limité, nombres entiers positifs)
const cleanText = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Descendants : 12 niveaux et 500 personnes au maximum
function cleanPeople(list, depth = 0, count = { n: 0 }) {
  if (!Array.isArray(list)) return [];
  return list.map(p => {
    if (depth >= 12 || ++count.n > 500) throw new Error('Arbre trop grand');
    return {
      id: /^[a-z0-9]{2,30}$/i.test(p?.id) ? p.id : 'p' + crypto.randomBytes(6).toString('hex'),
      name: cleanText(p?.name, 100) || 'Sans nom', partner: cleanText(p?.partner, 100), dates: cleanText(p?.dates, 100),
      sex: p?.sex === 'F' ? 'F' : 'M', children: cleanPeople(p?.children, depth + 1, count)
    };
  });
}

const cleanFamily = body => {
  const out = {};
  for (const [k, max] of Object.entries({ name: 100, ancestors: 300, father: 100, mother: 100, notes: 5000 })) {
    if (typeof body?.[k] === 'string') out[k] = cleanText(body[k], max);
  }
  if (body?.generations !== undefined && body.generations !== '') {
    const n = Math.floor(Number(body.generations));
    if (Number.isFinite(n) && n >= 0) out.generations = Math.min(n, 1000);
  }
  return out;
};

app.post('/api/genealogy', authenticate, (req, res) => {
  const data = cleanFamily(req.body);
  if (!data.name) return res.status(400).json({ success: false, message: 'Le nom de la famille est obligatoire' });
  const family = { generations: 1, notes: '', ancestors: '', father: '', mother: '', children: [], ...data, id: crypto.randomUUID(), createdBy: req.user.id, createdAt: new Date() };
  db.genealogy.push(family);
  saveDB();
  res.json({ success: true, family });
});

// Modifiable par l'administrateur ou par le créateur de la famille
app.put('/api/genealogy/:id', authenticate, (req, res) => {
  const family = db.genealogy.find(f => f.id === req.params.id);
  if (!family) return res.status(404).json({ success: false, message: 'Famille non trouvée' });
  if (req.user.role !== 'admin' && family.createdBy !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
  const data = cleanFamily(req.body);
  if (Array.isArray(req.body?.children)) {
    try { data.children = cleanPeople(req.body.children); }
    catch (e) { return res.status(400).json({ success: false, message: e.message }); }
  }
  if ('name' in data && !data.name) return res.status(400).json({ success: false, message: 'Le nom de la famille est obligatoire' });
  Object.assign(family, data, { updatedAt: new Date() });
  saveDB();
  res.json({ success: true, family });
});

app.delete('/api/genealogy/:id', authenticate, requireAdmin, (req, res) => {
  db.genealogy = db.genealogy.filter(f => f.id !== req.params.id);
  saveDB();
  res.json({ success: true, message: 'Famille supprimée' });
});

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

// PARAMÈTRES (Admin)
app.get('/api/settings', authenticate, requireAdmin, (req, res) => {
  res.json({ success: true, settings: db.settings });
});

app.put('/api/settings', authenticate, requireAdmin, (req, res) => {
  Object.assign(db.settings, req.body);
  saveDB();
  res.json({ success: true, settings: db.settings });
});

// IA - Génération d'actualités (simulation)
app.post('/api/ai/generate-news', authenticate, requireAdmin, (req, res) => {
  const topics = ['Culture', 'Famille', 'Événement', 'Histoire', 'Solidarité'];
  const newPost = {
    id: Date.now().toString(),
    title: `Actualité générée par IA - ${topics[Math.floor(Math.random() * topics.length)]}`,
    content: 'Cette actualité a été sélectionnée automatiquement par notre système IA en fonction des tendances régionales et des intérêts de la communauté Ba Bembe.',
    category: 'culture',
    author: '🤖 Assistant IA',
    type: 'ai-generated',
    createdAt: new Date()
  };
  db.posts.unshift(newPost);
  saveDB();
  res.json({ success: true, post: newPost });
});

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
  socket.emit('history', db.messages.slice(-50));

  socket.on('send-message', (data) => {
    const text = typeof data?.text === 'string' ? data.text.trim().slice(0, 1000) : '';
    if (!text) return;
    const message = {
      id: crypto.randomUUID(),
      userId: socket.user.id,
      author: fullName(socket.user),
      text,
      timestamp: new Date()
    };
    db.messages.push(message);
    if (db.messages.length > 1000) db.messages = db.messages.slice(-1000);
    saveDB();
    io.emit('new-message', message);
  });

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

callFeatures(app, io, { db, saveDB, authenticate, isCloudReady: () => cloudReady, uploadDir: UPLOAD_DIR });

// ============================================================
// ROUTE PRINCIPALE (sert le frontend)
// ============================================================
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.htm'));
});

// ============================================================
// DÉMARRAGE DU SERVEUR
// ============================================================
initDB().then(() => server.listen(PORT, () => {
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