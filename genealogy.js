// ============================================================
// 🌳 GÉNÉALOGIE
// Chaque case de l'arbre est une « personne » reliée à son père, sa mère
// et ses conjoints. Les inscriptions créent et complètent les cases.
// ============================================================
const crypto = require('crypto');

// Champs d'une case (longueur maximale)
const FIELDS = { lastName: 100, middleName: 100, firstName: 100, birthDate: 10, birthPlace: 100, deathDate: 10, village: 100, residence: 100, contact: 100 };
// Champ de la case -> champ du compte membre
const FROM_USER = { lastName: 'lastName', middleName: 'middleName', firstName: 'firstName', birthDate: 'birthDate', birthPlace: 'birthPlace', village: 'village', residence: 'location', contact: 'phone', sex: 'sex' };
const PRIVATE = ['birthDate', 'birthPlace', 'residence', 'contact'];

const clean = (v, max = 100) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const fullName = p => [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
// Ordre des mots, accents et majuscules sans importance
const words = name => clean(name, 300).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort();
const key = name => words(name).join(' ');
const known = name => (['', 'inconnu', 'inconnue', 'neant'].includes(key(name)) ? '' : clean(name, 200));
const newId = () => crypto.randomUUID();

function newPerson(data = {}) {
  const p = { id: newId(), sex: 'M', life: '', fatherId: '', motherId: '', spouseIds: [], userId: '', auto: false };
  for (const k of Object.keys(FIELDS)) p[k] = '';
  return Object.assign(p, data);
}

// Même nom, ou au moins deux mots communs qui ne désignent qu'une seule personne
function findByName(people, name, accept = () => true) {
  const wanted = words(name);
  if (!wanted.length) return null;
  const list = people.filter(accept);
  const exact = list.find(p => key(fullName(p)) === wanted.join(' '));
  if (exact) return exact;
  const close = list.filter(p => {
    const have = words(fullName(p));
    const [small, big] = have.length < wanted.length ? [have, wanted] : [wanted, have];
    return small.length >= 2 && small.every(w => big.includes(w));
  });
  return close.length === 1 ? close[0] : null;
}

const marry = (a, b) => {
  if (!a || !b || a === b) return;
  if (!a.spouseIds.includes(b.id)) a.spouseIds.push(b.id);
  if (!b.spouseIds.includes(a.id)) b.spouseIds.push(a.id);
};

// Convertit les familles enregistrées avec l'ancien format
function migrate(f) {
  if (Array.isArray(f.people) && 'ancestorId' in f) return;
  f.people = [];
  const add = (name, sex) => {
    if (!known(name)) return null;
    const p = findByName(f.people, name) || newPerson({ lastName: clean(name), sex });
    if (!f.people.includes(p)) f.people.push(p);
    return p;
  };
  const ancestor = add(f.ancestors, 'M');
  const father = add(f.father, 'M');
  const mother = add(f.mother, 'F');
  marry(father, mother);
  const walk = (list, dad, mum) => (list || []).forEach(c => {
    const child = newPerson({ lastName: clean(c.name) || 'Sans nom', sex: c.sex === 'F' ? 'F' : 'M', fatherId: dad?.id || '', motherId: mum?.id || '' });
    f.people.push(child);
    const spouse = add(c.partner, child.sex === 'F' ? 'M' : 'F');
    marry(child, spouse);
    walk(c.children, child.sex === 'F' ? spouse : child, child.sex === 'F' ? child : spouse);
  });
  walk(f.children, father, mother);
  f.ancestorId = ancestor?.id || '';
  f.province = f.province || '';
  f.provenance = f.provenance || '';
  for (const k of ['ancestors', 'father', 'mother', 'children', 'members', 'generations']) delete f[k];
}

module.exports = function genealogy(app, { db, saveDB, authenticate, requireAdmin }) {
  const newFamily = data => ({ id: newId(), name: '', notes: '', province: '', provenance: '', ancestorId: '', people: [], createdBy: null, createdAt: new Date(), ...data });
  const families = () => { db.genealogy.forEach(migrate); return db.genealogy; };

  // ---------- Système automatique : appelé à l'inscription et à chaque modification d'un profil ----------
  // changed = champs modifiés (absent à l'inscription)
  function syncUser(user, changed) {
    const all = families();
    let family = all.find(f => f.people.some(p => p.userId === user.id));
    const ancestorName = known(user.ancestor);
    if (!family) {
      if (!ancestorName) return;
      family = all.find(f => { const a = f.people.find(p => p.id === f.ancestorId); return a && findByName([a], ancestorName); })
        || all.find(f => key(f.name) === key(ancestorName));
      if (!family) { family = newFamily({ name: ancestorName }); db.genealogy.push(family); }
    }
    const people = family.people;
    const add = data => { const p = newPerson(data); people.push(p); return p; };

    if (!family.ancestorId && ancestorName) {
      family.ancestorId = (findByName(people, ancestorName) || add({ lastName: ancestorName, auto: true })).id;
    }

    let self = people.find(p => p.userId === user.id);
    const relink = !self || !changed || changed.includes('father') || changed.includes('mother');
    const own = () => Object.fromEntries(Object.entries(FROM_USER).map(([k, u]) => [k, user[u] || '']));
    if (!self) {
      // Case déjà créée pour ce membre (citée par un enfant ou ajoutée par l'administrateur)
      self = findByName(people, fullName(user), p => !p.userId && (!user.sex || p.sex === user.sex));
      const father = self && people.find(p => p.id === self.fatherId);
      if (father && known(user.father) && !findByName([father], user.father)) self = null; // homonyme
      if (!self) self = add({ sex: user.sex || 'M' });
      else if (self.auto) Object.assign(self, { lastName: '', middleName: '', firstName: '' });
      self.userId = user.id;
      self.auto = false;
    }
    for (const [k, v] of Object.entries(own())) {
      if (v && (!self[k] || !changed || changed.includes(FROM_USER[k]))) self[k] = v;
    }

    // Ce que le membre déclare sur ses parents (en vie / décédé)
    const declare = () => {
      for (const field of ['father', 'mother']) {
        if (changed && ![field, field + 'Life', field + 'DeathDate'].some(k => changed.includes(k))) continue;
        const p = people.find(x => x.id === self[field + 'Id']);
        // Un membre inscrit ne peut pas être déclaré décédé par un autre membre
        if (!p || p.userId) continue;
        const dead = p.life === 'deceased' || Boolean(p.deathDate);
        if (user[field + 'Life'] === 'deceased') {
          p.life = 'deceased';
          const date = user[field + 'DeathDate'];
          if (date && !p.deathDate && !(p.birthDate && date < p.birthDate)) p.deathDate = date;
        } else if (user[field + 'Life'] === 'alive' && !dead) p.life = 'alive';
      }
    };

    if (!relink) return declare();
    const previous = [self.fatherId, self.motherId];
    const parent = (name, sex, field) => {
      if (!known(name)) { if (changed?.includes(field)) self[field + 'Id'] = ''; return; }
      const found = findByName(people, name, p => p !== self && p.sex === sex && !descends(people, p, self.id));
      // Un lien corrigé par l'administrateur n'est pas remplacé à l'inscription
      if (!changed && self[field + 'Id']) return;
      self[field + 'Id'] = (found || add({ lastName: known(name), sex, auto: true })).id;
    };
    parent(user.father, 'M', 'father');
    parent(user.mother, 'F', 'mother');
    marry(people.find(p => p.id === self.fatherId), people.find(p => p.id === self.motherId));
    // Retire les cases créées automatiquement qui ne servent plus
    for (const id of previous) {
      const p = people.find(x => x.id === id);
      if (p?.auto && !p.userId && p.id !== family.ancestorId && !people.some(c => c.fatherId === id || c.motherId === id)) removePerson(family, id);
    }
    declare();
  }

  function descends(people, person, ancestorId, seen = new Set()) {
    if (!person || seen.has(person.id)) return false;
    seen.add(person.id);
    return [person.fatherId, person.motherId].some(id => id && (id === ancestorId || descends(people, people.find(p => p.id === id), ancestorId, seen)));
  }

  function removePerson(family, id) {
    family.people = family.people.filter(p => p.id !== id);
    for (const p of family.people) {
      if (p.fatherId === id) p.fatherId = '';
      if (p.motherId === id) p.motherId = '';
      p.spouseIds = p.spouseIds.filter(x => x !== id);
    }
    if (family.ancestorId === id) family.ancestorId = '';
  }

  // ---------- Routes ----------
  const view = (f, viewer) => ({
    id: f.id, name: f.name, notes: f.notes, province: f.province, provenance: f.provenance, ancestorId: f.ancestorId,
    people: f.people.map(p => {
      const out = { ...p, userId: undefined, auto: undefined, member: db.users.some(u => u.id === p.userId) };
      if (viewer.role !== 'admin' && p.userId !== viewer.id) PRIVATE.forEach(k => delete out[k]);
      return out;
    })
  });
  const fail = (res, message, code = 400) => res.status(code).json({ success: false, message });
  const done = (req, res, family, extra) => { saveDB(); res.json({ success: true, family: view(family, req.user), ...extra }); };
  const load = (req, res, next) => {
    req.family = families().find(f => f.id === req.params.id);
    if (!req.family) return fail(res, 'Famille non trouvée', 404);
    next();
  };
  const admin = [authenticate, requireAdmin];
  const badDates = p => Boolean(p.birthDate && p.deathDate && p.deathDate < p.birthDate);
  const readFields = (body, person) => {
    for (const [k, max] of Object.entries(FIELDS)) if (typeof body?.[k] === 'string') person[k] = clean(body[k], max);
    for (const k of ['birthDate', 'deathDate']) if (person[k] && !/^\d{4}-\d{2}-\d{2}$/.test(person[k])) person[k] = '';
    if (['M', 'F'].includes(body?.sex)) person.sex = body.sex;
    if (['', 'alive', 'deceased'].includes(body?.life)) person.life = body.life;
    if (body?.life === 'alive') person.deathDate = '';
    else if (person.deathDate) person.life = 'deceased';
    return person;
  };
  const familyFields = (body, family) => {
    for (const k of ['name', 'province', 'provenance']) if (typeof body?.[k] === 'string') family[k] = clean(body[k]);
    if (typeof body?.notes === 'string') family.notes = body.notes.trim().slice(0, 5000);
  };
  const taken = (name, id) => families().some(f => f.id !== id && key(f.name) === key(name));

  app.get('/api/genealogy', authenticate, (req, res) => res.json({ success: true, families: families().map(f => view(f, req.user)) }));

  app.post('/api/genealogy', ...admin, (req, res) => {
    const family = newFamily({ createdBy: req.user.id });
    familyFields(req.body, family);
    if (!key(family.name)) return fail(res, 'Le nom de la famille est obligatoire');
    if (taken(family.name, family.id)) return fail(res, 'Cette famille existe déjà');
    const ancestor = readFields(req.body?.ancestor, newPerson());
    if (fullName(ancestor)) { family.people.push(ancestor); family.ancestorId = ancestor.id; }
    db.genealogy.push(family);
    done(req, res, family);
  });

  app.put('/api/genealogy/:id', ...admin, load, (req, res) => {
    const name = req.body?.name;
    if (name !== undefined && (!key(name) || taken(name, req.family.id))) return fail(res, 'Nom de famille vide ou déjà utilisé');
    familyFields(req.body, req.family);
    done(req, res, req.family);
  });

  // Vérifie et applique le père et la mère choisis
  function setParents(family, person, body) {
    for (const field of ['fatherId', 'motherId']) {
      if (typeof body?.[field] !== 'string') continue;
      const parent = family.people.find(p => p.id === body[field]);
      if (body[field] && (!parent || parent === person || descends(family.people, parent, person.id))) throw new Error('Lien impossible : cette personne est déjà un descendant');
      person[field] = body[field];
    }
    marry(family.people.find(p => p.id === person.fatherId), family.people.find(p => p.id === person.motherId));
  }

  // Ajouter : un enfant, un(e) conjoint(e), l'ancêtre ou une personne seule
  app.post('/api/genealogy/:id/people', ...admin, load, (req, res) => {
    const family = req.family;
    const person = readFields(req.body, newPerson());
    if (!fullName(person)) return fail(res, 'Indiquez au moins le nom ou le prénom');
    if (badDates(person)) return fail(res, 'La date de décès précède la date de naissance');
    if (family.people.length >= 3000) return fail(res, 'Arbre trop grand');
    const spouseOf = family.people.find(p => p.id === req.body.spouseOf);
    try {
      family.people.push(person);
      setParents(family, person, req.body);
    } catch (e) {
      removePerson(family, person.id);
      return fail(res, e.message);
    }
    if (spouseOf) marry(spouseOf, person);
    if (req.body.isAncestor === true && !family.ancestorId) family.ancestorId = person.id;
    done(req, res, family, { personId: person.id });
  });

  app.put('/api/genealogy/:id/people/:personId', ...admin, load, (req, res) => {
    const family = req.family;
    const person = family.people.find(p => p.id === req.params.personId);
    if (!person) return fail(res, 'Personne non trouvée', 404);
    const next = readFields(req.body, { ...person });
    if (!fullName(next)) return fail(res, 'Indiquez au moins le nom ou le prénom');
    if (badDates(next)) return fail(res, 'La date de décès précède la date de naissance');
    try { setParents(family, person, req.body); } catch (e) { return fail(res, e.message); }
    Object.assign(person, next, { fatherId: person.fatherId, motherId: person.motherId, auto: false });
    if (person.id === family.ancestorId) familyFields({ province: req.body.province, provenance: req.body.provenance }, family);
    // La correction de l'administrateur apparaît aussi dans le profil des enfants inscrits
    if (typeof req.body.life === 'string') {
      for (const field of ['father', 'mother']) {
        for (const child of family.people.filter(c => c[field + 'Id'] === person.id && c.userId)) {
          const account = db.users.find(u => u.id === child.userId);
          if (account) Object.assign(account, { [field + 'Life']: person.life, [field + 'DeathDate']: person.deathDate });
        }
      }
    }
    // Le compte du membre reste identique à sa case
    const user = db.users.find(u => u.id === person.userId);
    if (user) {
      for (const [k, u] of Object.entries(FROM_USER)) user[u] = person[k];
      for (const field of ['father', 'mother']) {
        const p = family.people.find(x => x.id === person[field + 'Id']);
        user[field] = p ? fullName(p) : '';
      }
    }
    done(req, res, family);
  });

  app.delete('/api/genealogy/:id/people/:personId', ...admin, load, (req, res) => {
    const person = req.family.people.find(p => p.id === req.params.personId);
    if (!person) return fail(res, 'Personne non trouvée', 404);
    if (db.users.some(u => u.id === person.userId)) return fail(res, "Cette case appartient à un membre inscrit : corrigez ses liens au lieu de la retirer");
    removePerson(req.family, person.id);
    done(req, res, req.family);
  });

  app.delete('/api/genealogy/:id', ...admin, (req, res) => {
    db.genealogy = db.genealogy.filter(f => f.id !== req.params.id);
    saveDB();
    res.json({ success: true, message: 'Famille supprimée' });
  });

  return { syncUser };
};
