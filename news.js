// ============================================================
// 📰 ACTUALITÉS AUTOMATIQUES + communauté + assistant
// Lit les flux RSS publics : titre, court extrait et lien vers la source.
// ============================================================
const crypto = require('crypto');

const SOURCES = [
  { name: 'Radio Okapi', url: 'https://www.radiookapi.net/feed', rdc: true },
  { name: 'Actualite.cd', url: 'https://actualite.cd/rss.xml', rdc: true },
  { name: 'Africanews', url: 'https://fr.africanews.com/feed/rss', rdc: false },
  { name: 'Euronews', url: 'https://fr.euronews.com/rss', rdc: false }
];
const FREQUENCIES = { hourly: 3600e3, thrice: 8 * 3600e3, manual: Infinity };
const EAST = /\b(sud[- ]kivu|nord[- ]kivu|kivu|ituri|tanganyika|maniema|haut[- ]katanga|haut[- ]lomami|lualaba|bukavu|goma|uvira|fizi|baraka|kalemie|butembo|beni|bunia|kindu|lubumbashi|kamituga|mwenga|walungu|kalehe|idjwi|shabunda|minembwe|bembe|est de la (rdc|r[eé]publique))\b/i;
const CONGO = /\b(rdc|rd congo|congo(lais|laise)?|kinshasa|tshisekedi|fardc)\b/i;
const TOPICS = {
  politique: /politi|gouvern|pr[eé]sident|ministre|parlement|assembl[eé]e|s[eé]nat|[eé]lection|diploma|constitution|gouverneur|guerre|paix|s[eé]curit|arm[eé]e|m23|rebel/i,
  education: /[eé]ducation|[eé]cole|[eé]l[eè]ve|enseign|universit|[eé]tudiant|examen|scolaire|bourse d/i,
  economie: /[eé]conom|franc congolais|dollar|march[eé]|commerce|budget|mine|cobalt|cuivre|banque|entreprise|emploi|prix|imp[oô]t|agricul/i,
  religion: /[eé]glise|religi|pape|[eé]v[eê]que|pasteur|catholique|protestant|kimbangu|islam|musulman|cenco|pri[eè]re/i,
  culture: /cultur|musique|artiste|festival|cin[eé]ma|litt[eé]rat|livre|danse|patrimoine|mus[eé]e|tradition|concert/i
};
// Modération : publicité, jeux d'argent et contenus pour adultes
const BLOCKED = /\b(porno?|sexy|casino|paris sportifs|bookmaker|publireportage|sponsoris[eé])\b/i;
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', ccedil: 'ç', ocirc: 'ô' };

const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e) => {
  if (e[0] !== '#') return ENTITIES[e] ?? all;
  const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});
const plain = s => decode(decode((s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => plain(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(xml)?.[1]);

function parseFeed(xml, source) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].slice(0, 40).map(([, item]) => {
    const title = tag(item, 'title'), link = tag(item, 'link'), date = new Date(tag(item, 'pubDate'));
    if (!title || !/^https?:\/\//.test(link)) return null;
    const description = tag(item, 'description');
    const text = `${title} ${description} ${tag(item, 'category')}`;
    return {
      id: crypto.createHash('sha1').update(link).digest('hex').slice(0, 16),
      title: title.slice(0, 200), link, source: source.name,
      summary: description.length > 160 ? description.slice(0, 157).replace(/\s+\S*$/, '') + '…' : description,
      region: EAST.test(text) && (source.rdc || CONGO.test(text)) ? 'est' : source.rdc || CONGO.test(text) ? 'national' : 'monde',
      topic: Object.keys(TOPICS).find(t => TOPICS[t].test(text)) || 'autres',
      date: (Number.isNaN(date.getTime()) || date > new Date() ? new Date() : date).toISOString()
    };
  }).filter(Boolean);
}

// Date du jour à Kinshasa (UTC+1)
const localDay = (offset = 0) => new Date(Date.now() + 3600e3 - offset * 86400e3).toISOString().slice(0, 10);

module.exports = function news(app, { db, saveDB, authenticate, requireAdmin }) {
  const config = () => (db.settings.ai = { frequency: 'hourly', sources: 'all', moderation: true, ...db.settings.ai });
  const store = () => (db.news = db.news || { items: [], hidden: [], updatedAt: null, status: [] });
  let running = null;

  function refresh() {
    if (running) return running;
    running = (async () => {
      const { sources } = config();
      const chosen = SOURCES.filter(s => sources === 'all' || (sources === 'rdc') === s.rdc);
      const results = await Promise.all(chosen.map(async source => {
        try {
          const res = await fetch(source.url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'LeBaBembe/1.0 (+https://le-ba-bembe.onrender.com)' } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const items = parseFeed(await res.text(), source);
          return { name: source.name, items, error: items.length ? null : 'Aucun article lu' };
        } catch (e) { return { name: source.name, items: [], error: e.message }; }
      }));
      const data = store();
      const all = new Map(data.items.map(i => [i.id, i]));
      results.forEach(r => r.items.forEach(i => all.set(i.id, i)));
      const limit = Date.now() - 14 * 86400e3;
      const recent = [...all.values()].filter(i => new Date(i.date) > limit).sort((a, b) => b.date.localeCompare(a.date));
      // Garde de la place pour chaque zone
      data.items = ['est', 'national', 'monde'].flatMap(r => recent.filter(i => i.region === r).slice(0, 80)).sort((a, b) => b.date.localeCompare(a.date));
      data.status = results.map(r => ({ name: r.name, count: r.items.length, error: r.error }));
      data.updatedAt = new Date().toISOString();
      saveDB();
    })().finally(() => { running = null; });
    return running;
  }

  // Rafraîchit si le délai choisi est dépassé (Render peut mettre le serveur en veille)
  function refreshIfDue() {
    const last = store().updatedAt;
    const every = FREQUENCIES[config().frequency];
    if (every !== Infinity && (!last || Date.now() - new Date(last) > every)) return refresh().catch(e => console.error('Actualités :', e.message));
  }
  const start = () => { refreshIfDue(); setInterval(refreshIfDue, 5 * 60e3).unref(); };

  const visible = () => {
    const { sources, moderation } = config();
    const names = new Set(SOURCES.filter(s => sources === 'all' || (sources === 'rdc') === s.rdc).map(s => s.name));
    return store().items.filter(i => names.has(i.source) && !store().hidden.includes(i.id) && !(moderation && BLOCKED.test(`${i.title} ${i.summary}`)));
  };

  // Anniversaires du jour : le nom seulement, jamais la date ni l'âge
  function birthdays() {
    const today = localDay().slice(5);
    const year = Number(localDay().slice(0, 4));
    const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    return db.users.filter(u => {
      const day = (u.birthDate || '').slice(5);
      return u.isActive && day && (day === today || (!leap && day === '02-29' && today === '02-28'));
    }).map(u => [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' '));
  }

  // Vidéos publiques les plus vues : aujourd'hui, 7 jours, 30 jours
  function topVideos() {
    const top = days => {
      const since = localDay(days - 1);
      return (db.videos || []).filter(v => v.visibility === 'public').map(v => ({
        id: v.id, title: v.title,
        author: db.users.filter(u => u.id === v.ownerId).map(u => [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' '))[0] || 'Ancien membre',
        views: Object.entries(v.viewLog || {}).reduce((n, [day, ids]) => n + (day >= since ? ids.length : 0), 0)
      })).filter(v => v.views > 0).sort((a, b) => b.views - a.views).slice(0, 3);
    };
    return { day: top(1), week: top(7), month: top(30) };
  }

  app.get('/api/news', authenticate, async (req, res) => {
    const pending = refreshIfDue();
    if (pending && !store().items.length) await pending; // premier chargement
    const admin = req.user.role === 'admin';
    res.json({ success: true, items: visible(), updatedAt: store().updatedAt, config: admin ? config() : undefined, status: admin ? store().status : undefined });
  });
  app.get('/api/community', authenticate, (req, res) => res.json({ success: true, birthdays: birthdays(), top: topVideos() }));

  app.post('/api/news/refresh', authenticate, requireAdmin, async (req, res) => {
    try { await refresh(); res.json({ success: true, status: store().status }); }
    catch (e) { res.status(502).json({ success: false, message: 'Actualisation impossible' }); }
  });
  app.put('/api/news/settings', authenticate, requireAdmin, (req, res) => {
    const { frequency, sources, moderation } = req.body || {};
    const next = config();
    if (Object.hasOwn(FREQUENCIES, frequency)) next.frequency = frequency;
    if (['all', 'rdc', 'monde'].includes(sources)) next.sources = sources;
    if (typeof moderation === 'boolean') next.moderation = moderation;
    saveDB();
    res.json({ success: true, config: next });
  });
  app.delete('/api/news/:id', authenticate, requireAdmin, (req, res) => {
    const data = store();
    data.hidden = [...data.hidden, req.params.id].slice(-500);
    saveDB();
    res.json({ success: true });
  });

  // Assistant : répond à partir des données du site (ce n'est pas un modèle de langage)
  app.post('/api/ai/ask', authenticate, (req, res) => {
    const q = String(req.body?.q || '').slice(0, 300).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const reply = (text, links = []) => res.json({ success: true, text, links });
    if (/anniversaire/.test(q)) {
      const names = birthdays();
      return reply(names.length ? `🎂 Aujourd'hui, joyeux anniversaire à ${names.join(', ')} !` : "Aucun anniversaire parmi les membres aujourd'hui.");
    }
    if (/video/.test(q)) {
      const top = topVideos().week;
      return reply(top.length ? '🎬 Les plus vues cette semaine :' : 'Pas encore de vidéos vues cette semaine.', top.map(v => ({ title: `${v.title} (${v.views} vues)`, url: `/?video=${v.id}` })));
    }
    if (/genealog|famille|ancetre|arbre/.test(q)) return reply('🌳 Ouvrez « Généalogie » pour voir les arbres. Vos informations familiales se remplissent dans « Mon profil ».');
    if (/^\s*(bonjour|bonsoir|salut|mbote)\b/.test(q)) return reply('Mbote ! 👋 Demandez-moi par exemple : « actualités du Sud-Kivu », « économie », « anniversaires » ou « vidéos ».');

    const region = /kivu|katanga|tanganyika|maniema|ituri|uvira|fizi|bukavu|goma|\best\b/.test(q) ? 'est' : /monde|international/.test(q) ? 'monde' : /national|rdc|congo|kinshasa/.test(q) ? 'national' : null;
    const topic = Object.keys(TOPICS).find(t => q.includes(t));
    const terms = q.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !['actualite', 'actualites', 'nouvelles', 'infos', 'information', 'informations', 'dernieres', 'quoi', 'donne', 'quelles', 'sont', 'monde', 'national', 'nationales', 'international', 'congo', ...Object.keys(TOPICS)].includes(w));
    const wantsNews = region || topic || /actu|nouvelle|info/.test(q);
    const plainText = i => `${i.title} ${i.summary}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let found = visible().filter(i => (!region || i.region === region) && (!topic || i.topic === topic));
    const matching = terms.length ? found.filter(i => terms.some(t => plainText(i).includes(t))) : [];
    if (matching.length) found = matching;
    else if (!wantsNews) found = [];
    if (!found.length) return reply("Je n'ai rien trouvé. Je réponds sur les actualités, les anniversaires, les vidéos et la généalogie.");
    reply('📰 Voici ce que j’ai trouvé :', found.slice(0, 4).map(i => ({ title: `${i.title} — ${i.source}`, url: i.link })));
  });

  return { start };
};
module.exports.parseFeed = parseFeed;
