// ============================================================
// 📰 ACTUALITÉS AUTOMATIQUES + communauté + assistant
// Lit les flux RSS publics : titre, court extrait et lien vers la source.
// ============================================================
const crypto = require('crypto');
const ai = require('./ai');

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

// Adresse d'image utilisable par la page : complète et en https
function imageUrl(raw, base) {
  try {
    const url = new URL(decode(decode(raw)).trim(), base);
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' && url.href.length <= 800 ? url.href : '';
  } catch { return ''; }
}

// Photo de l'article si le flux en fournit une
function imageOf(item, base) {
  const media = [...item.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)].map(m => m[0])
    .find(tag => /type=["']image|medium=["']image|media:thumbnail|\.(?:jpe?g|png|webp|gif)/i.test(tag));
  const raw = (media && /\burl=["']([^"']+)["']/i.exec(media)?.[1])
    || /<img\b[^>]*?\bsrc=["']([^"']+)["']/i.exec(decode(item))?.[1];
  return raw && /^(https?:)?\/|\.(?:jpe?g|png|webp|gif)/i.test(raw) ? imageUrl(raw, base) : '';
}

// Certains flux n'ont pas de photo : on lit celle que la page de l'article propose pour les aperçus
async function pageImage(item) {
  const source = SOURCES.find(s => s.name === item.source);
  const domain = source && new URL(source.url).hostname.replace(/^(www|fr)\./, '');
  const link = new URL(item.link);
  if (!domain || !(link.hostname === domain || link.hostname.endsWith('.' + domain))) return '';
  link.protocol = 'https:';
  const res = await fetch(link.href, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'LeBaBembe/1.0 (+https://le-ba-bembe.onrender.com)' } });
  if (!res.ok) return '';
  const meta = /<meta\b[^>]*?(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i.exec(await res.text())?.[0];
  const raw = meta && /\bcontent=["']([^"']+)["']/i.exec(meta)?.[1];
  return raw ? imageUrl(raw, link) : '';
}

function parseFeed(xml, source) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].slice(0, 40).map(([, item]) => {
    const title = tag(item, 'title'), link = tag(item, 'link'), date = new Date(tag(item, 'pubDate'));
    if (!title || !/^https?:\/\//.test(link)) return null;
    const description = tag(item, 'description');
    const text = `${title} ${description} ${tag(item, 'category')}`;
    return {
      id: crypto.createHash('sha1').update(link).digest('hex').slice(0, 16),
      title: title.slice(0, 200), link, source: source.name, image: imageOf(item, link),
      summary: description.length > 160 ? description.slice(0, 157).replace(/\s+\S*$/, '') + '…' : description,
      region: EAST.test(text) && (source.rdc || CONGO.test(text)) ? 'est' : source.rdc || CONGO.test(text) ? 'national' : 'monde',
      topic: Object.keys(TOPICS).find(t => TOPICS[t].test(text)) || 'autres',
      date: (Number.isNaN(date.getTime()) || date > new Date() ? new Date() : date).toISOString()
    };
  }).filter(Boolean);
}

// Date du jour à Kinshasa (UTC+1)
const localDay = (offset = 0) => new Date(Date.now() + 3600e3 - offset * 86400e3).toISOString().slice(0, 10);

// ---------- Vœux automatiques (textes préparés, personnalisés avec le prénom) ----------
const WISHES = {
  birthday: { icon: '🎂', title: 'Joyeux anniversaire', texts: [
    "Que cette nouvelle année de vie vous apporte la santé, la paix et de belles réussites.",
    "La famille Ba Bembe se réjouit avec vous. Que vos projets portent leurs fruits et que la joie remplisse votre maison.",
    "En ce jour qui est le vôtre, recevez nos vœux de longue vie, de bonheur et de bénédictions."] },
  christmas: { icon: '🎄', title: 'Joyeux Noël', texts: [
    "Que la paix et la lumière de Noël remplissent votre foyer et ceux qui vous sont chers.",
    "Toute la communauté vous souhaite une fête chaleureuse, entourée des vôtres.",
    "Que ce Noël apporte la joie dans votre famille et l'espérance dans notre terre."] },
  yearend: { icon: '✨', title: "Joyeuses fêtes de fin d'année", texts: [
    "Merci d'avoir fait vivre la communauté. Que ces fêtes soient douces pour vous et votre famille.",
    "Que l'année s'achève dans la paix, la santé et la solidarité.",
    "Profitez de ces moments avec les vôtres. La communauté pense à vous."] },
  newyear: { icon: '🎆', title: 'Bonne et heureuse année', texts: [
    "Que l'année qui commence vous apporte santé, prospérité et paix.",
    "Que vos projets réussissent et que notre communauté grandisse dans l'unité.",
    "Meilleurs vœux à vous et à toute votre famille : joie, travail béni et longue vie."] }
};

// day au format AAAA-MM-JJ
function greetingsFor(user, day) {
  const year = Number(day.slice(0, 4)), monthDay = day.slice(5);
  const list = [];
  const add = (type, when) => {
    const wish = WISHES[type];
    const pick = crypto.createHash('sha1').update(`${user.id}-${type}-${when}`).digest()[0] % wish.texts.length;
    list.push({ id: `${type}-${when}`, icon: wish.icon, title: `${wish.title}, ${user.firstName} !`, text: wish.texts[pick] });
  };
  // Anniversaire : le jour même, ou à la première visite dans les 3 jours qui suivent
  const birth = (user.birthDate || '').slice(5);
  if (birth) {
    for (const y of [year, year - 1]) {
      const leap = new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
      const since = (Date.parse(day) - Date.parse(`${y}-${birth === '02-29' && !leap ? '02-28' : birth}`)) / 86400e3;
      if (since >= 0 && since <= 3) add('birthday', y);
    }
  }
  if (monthDay >= '12-24' && monthDay <= '12-26') add('christmas', year);
  if (monthDay >= '12-27' && monthDay <= '12-30') add('yearend', year);
  if (monthDay === '12-31') add('newyear', year + 1);
  if (monthDay <= '01-07') add('newyear', year);
  return list;
}

// ---------- Langues de l'assistant ----------
const ANSWERS = {
  fr: {
    birthdays: names => `🎂 Aujourd'hui, joyeux anniversaire à ${names} !`, noBirthday: "Aucun anniversaire parmi les membres aujourd'hui.",
    videos: '🎬 Les plus vues cette semaine :', noVideo: 'Pas encore de vidéos vues cette semaine.', views: n => `${n} vues`,
    family: '🌳 Ouvrez « Arbre généalogique » pour voir les arbres. Vos informations familiales se remplissent dans « Mon profil ».',
    thanks: 'Avec plaisir ! 😊', hello: 'Bonjour ! 👋 Demandez-moi par exemple : « actualités du Sud-Kivu », « économie », « anniversaires » ou « vidéos ».',
    nothing: "Je n'ai rien trouvé. Je réponds sur les actualités, les anniversaires, les vidéos et la généalogie.",
    limit: 'Vous avez posé beaucoup de questions. Réessayez dans une heure. 🙏', busy: 'L’IA est momentanément indisponible.',
    found: '📰 Voici ce que j’ai trouvé :'
  },
  sw: {
    birthdays: names => `🎂 Leo ni siku ya kuzaliwa ya ${names}. Heri na baraka!`, noBirthday: 'Leo hakuna mwanachama mwenye siku ya kuzaliwa.',
    videos: '🎬 Video zilizotazamwa zaidi wiki hii:', noVideo: 'Bado hakuna video iliyotazamwa wiki hii.', views: n => `mara ${n}`,
    family: '🌳 Fungua « Mti wa ukoo » kuona familia. Taarifa za familia yako unazijaza katika « Wasifu wangu ».',
    thanks: 'Karibu sana! 😊', hello: 'Jambo! 👋 Niulize kwa mfano: « habari za Sud-Kivu », « uchumi », « siku za kuzaliwa » au « video ».',
    nothing: 'Sikupata kitu. Ninajibu kuhusu habari, siku za kuzaliwa, video na ukoo.',
    limit: 'Umeuliza maswali mengi. Jaribu tena baada ya saa moja. 🙏', busy: 'AI haipatikani kwa sasa.',
    found: '📰 Hizi ndizo nilizopata (habari ziko kwa Kifaransa):'
  },
  en: {
    birthdays: names => `🎂 Today is the birthday of ${names}. Happy birthday!`, noBirthday: 'No member has a birthday today.',
    videos: '🎬 Most viewed this week:', noVideo: 'No video viewed this week yet.', views: n => `${n} views`,
    family: '🌳 Open « Family tree » to see the trees. You fill in your family details in « My profile ».',
    thanks: 'You are welcome! 😊', hello: 'Hello! 👋 Ask me for example: « news from South Kivu », « economy », « birthdays » or « videos ».',
    nothing: 'I found nothing. I answer about news, birthdays, videos and family trees.',
    limit: 'You have asked many questions. Please try again in an hour. 🙏', busy: 'The AI is unavailable for the moment.',
    found: '📰 Here is what I found (articles are in French):'
  }
};
const LANGUAGE_WORDS = {
  sw: /\b(habari|jambo|hujambo|mambo|shikamoo|siku|kuzaliwa|familia|ukoo|siasa|elimu|uchumi|dini|utamaduni|nini|gani|leo|nipe|nataka|kuhusu|mashariki|dunia|asante|za|ya|wa)\b/g,
  en: /\b(hello|hi|hey|news|birthdays?|family|tree|what|the|show|give|me|politics|economy|latest|please|east|eastern|world|today|about|from|thanks?)\b/g,
  fr: /\b(bonjour|bonsoir|salut|actualites?|nouvelles|anniversaires?|famille|arbre|quoi|quelles?|les|des|du|la|de|donne|merci|politique|economie)\b/g
};
// La langue de la question ; si elle n'est pas claire, celle de la conversation (français au départ)
function languageOf(q, chosen) {
  const scores = Object.entries(LANGUAGE_WORDS).map(([lang, words]) => [lang, (q.match(words) || []).length]).sort((a, b) => b[1] - a[1]);
  return scores[0][1] > scores[1][1] ? scores[0][0] : ANSWERS[chosen] ? chosen : 'fr';
}
const TOPIC_WORDS = {
  politique: /politi|siasa/, education: /education|elimu|school|shule/, economie: /econom|uchumi/,
  religion: /religi|dini|church|kanisa/, culture: /cultur|utamaduni/
};
const STOP_WORDS = new Set(['actualite', 'actualites', 'nouvelles', 'infos', 'information', 'informations', 'dernieres', 'quoi', 'donne', 'quelles', 'sont', 'monde', 'national', 'nationales', 'international', 'congo',
  'news', 'latest', 'about', 'what', 'show', 'give', 'tell', 'please', 'from', 'with', 'there', 'have', 'today', 'world', 'east', 'eastern', 'south', 'north',
  'habari', 'nini', 'gani', 'kuhusu', 'nipe', 'nataka', 'mashariki', 'dunia', 'kitaifa', 'kivu']);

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
      results.forEach(r => r.items.forEach(i => {
        const old = all.get(i.id);
        all.set(i.id, { ...i, image: i.image || old?.image || '', imageChecked: old?.imageChecked });
      }));
      const limit = Date.now() - 14 * 86400e3;
      const recent = [...all.values()].filter(i => new Date(i.date) > limit).sort((a, b) => b.date.localeCompare(a.date));
      // Garde de la place pour chaque zone
      data.items = ['est', 'national', 'monde'].flatMap(r => recent.filter(i => i.region === r).slice(0, 80)).sort((a, b) => b.date.localeCompare(a.date));
      // Les articles les plus récents de chaque zone sans photo (les autres attendront)
      const missing = ['est', 'national', 'monde'].flatMap(r => data.items.filter(i => i.region === r).slice(0, 6)).filter(i => !i.image && !i.imageChecked);
      await Promise.all(missing.map(async i => {
        try { i.image = await pageImage(i); i.imageChecked = true; } catch { /* nouvel essai à la prochaine actualisation */ }
      }));
      data.status = results.map(r => ({ name: r.name, count: r.items.length, error: r.error }));
      data.updatedAt = new Date().toISOString();
      saveDB();
    })().finally(() => { running = null; });
    return running;
  }

  // Rafraîchit si le délai choisi est dépassé (Render peut mettre le serveur en veille)
  function refreshIfDue() {
    // Des articles enregistrés avant l'ajout des photos : on les relit tout de suite
    const last = store().items.length && store().items.every(i => i.image === undefined) ? null : store().updatedAt;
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

  // Vœux non encore vus par ce membre
  app.get('/api/greetings', authenticate, (req, res) => {
    const seen = req.user.greetingsSeen || [];
    res.json({ success: true, greetings: greetingsFor(req.user, localDay()).filter(g => !seen.includes(g.id)) });
  });
  app.post('/api/greetings/seen', authenticate, (req, res) => {
    const valid = greetingsFor(req.user, localDay()).map(g => g.id);
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter(id => valid.includes(id)) : [];
    req.user.greetingsSeen = [...new Set([...(req.user.greetingsSeen || []), ...ids])].slice(-20);
    saveDB();
    res.json({ success: true });
  });

  // Assistant : une IA (voir ai.js) répond à toutes les questions. Les anniversaires et les vidéos
  // restent traités par le site. Sans clé d'IA, ou si elle est en panne : recherche par mots-clés.
  app.post('/api/ai/ask', authenticate, async (req, res) => {
    const question = String(req.body?.q || '').trim().slice(0, 2000);
    const q = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const lang = languageOf(q, req.body?.lang);
    const say = ANSWERS[lang];
    const reply = (text, links = [], fromAI = false) => res.json({ success: true, lang, text, links, ai: fromAI });
    if (!question) return reply(say.hello);
    // Avec l'IA, seules les demandes courtes sur les données du site sont traitées ici
    const local = !ai.enabled() || q.split(/\s+/).length <= 6;
    if (local && (ai.enabled() ? /^(les )?(anniversaires?|birthdays?)\b|anniversaires? (du jour|aujourd)|birthdays? today|kuzaliwa leo/ : /anniversaire|birthday|kuzaliwa/).test(q)) {
      const names = birthdays();
      return reply(names.length ? say.birthdays(names.join(', ')) : say.noBirthday);
    }
    if (local && (ai.enabled() ? /^(les )?videos?( (les )?plus vues)?\W*$|videos? (les )?plus vues|most viewed videos/ : /video/).test(q)) {
      const top = topVideos().week;
      return reply(top.length ? say.videos : say.noVideo, top.map(v => ({ title: `${v.title} (${say.views(v.views)})`, url: `/?video=${v.id}` })));
    }
    let notice = '';
    if (ai.enabled()) {
      if (!ai.allow(req.user.id)) return reply(say.limit);
      const history = (Array.isArray(req.body?.history) ? req.body.history : []).slice(-6)
        .filter(t => ['user', 'ai'].includes(t?.role) && typeof t.text === 'string' && t.text.trim())
        .map(t => ({ role: t.role, text: t.text.slice(0, 2000) }));
      while (history[0]?.role === 'ai') history.shift();
      const headlines = ['est', 'national', 'monde'].flatMap(r => visible().filter(i => i.region === r).slice(0, 5))
        .map(i => `- ${i.date.slice(0, 10)} ${i.title} (${i.source})`).join('\n');
      const answer = await ai.ask({ today: localDay(), headlines, turns: [...history, { role: 'user', text: question }] });
      if (answer) return reply(answer, [], true);
      notice = say.busy + '\n';
    }

    if (/genealog|famille|ancetre|arbre|family|ancestor|tree|familia|ukoo|\bbabu\b/.test(q)) return reply(notice + say.family);
    if (/^\s*(asante|merci|thanks?|thank you)\b/.test(q)) return reply(notice + say.thanks);
    if (/^\s*(bonjour|bonsoir|salut|mbote|hello|hi|hey|good (morning|evening)|jambo|hujambo|shikamoo|mambo|habari (yako|za (asubuhi|mchana|jioni)))\b/.test(q)) return reply(notice + say.hello);

    const region = /kivu|katanga|tanganyika|maniema|ituri|uvira|fizi|bukavu|goma|mashariki|\beast(ern)?\b|\bl['’]est\b|\best de la\b/.test(q) ? 'est'
      : /monde|international|world|dunia/.test(q) ? 'monde' : /national|rdc|drc|congo|kinshasa|kitaifa/.test(q) ? 'national' : null;
    const topic = Object.keys(TOPIC_WORDS).find(t => TOPIC_WORDS[t].test(q));
    const terms = q.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !STOP_WORDS.has(w) && !Object.values(TOPIC_WORDS).some(p => p.test(w)));
    const wantsNews = region || topic || /actu|nouvelle|info|news|habari/.test(q);
    const plainText = i => `${i.title} ${i.summary}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let found = visible().filter(i => (!region || i.region === region) && (!topic || i.topic === topic));
    const matching = terms.length ? found.filter(i => terms.some(t => plainText(i).includes(t))) : [];
    if (matching.length) found = matching;
    else if (!wantsNews) found = [];
    if (!found.length) return reply(notice + say.nothing);
    reply(notice + say.found, found.slice(0, 4).map(i => ({ title: `${i.title} — ${i.source}`, url: i.link })));
  });

  return { start };
};
module.exports.parseFeed = parseFeed;
module.exports.pageImage = pageImage;
module.exports.greetingsFor = greetingsFor;
