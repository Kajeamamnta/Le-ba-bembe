// ============================================================
// 🌳 Familles et arbre généalogique
// Utilise apiCall, esc, token, currentUser (index.html)
// ============================================================
let families = [];
const tree = { family: null, selected: null, saving: false };
const $g = id => document.getElementById(id);
const FAMILY_FIELDS = { familyName: 'name', familyAncestors: 'ancestors', familyFather: 'father', familyMother: 'mother', familyGenerations: 'generations', familyNotes: 'notes' };
const canEditFamily = f => currentUser && (currentUser.role === 'admin' || f.createdBy === currentUser.id);

async function fetchFamilies() {
  families = (await apiCall('GET', '/api/genealogy')).families;
}

// Page Généalogie
async function loadPublicFamilies() {
  const box = $g('familiesList');
  if (!box || !token) return;
  try {
    await fetchFamilies();
    $g('exampleTree').classList.toggle('hidden', families.length > 0);
    box.innerHTML = families.length ? families.map(f => `
      <div class="card" data-family="${esc(f.id)}">
        <div class="card-content">
          <h3>🌳 Famille ${esc(f.name)}</h3>
          ${f.ancestors ? `<p><strong>Ancêtres du clan :</strong> ${esc(f.ancestors)}</p>` : ''}
          ${f.father ? `<p><strong>Père :</strong> ${esc(f.father)}</p>` : ''}
          ${f.mother ? `<p><strong>Mère :</strong> ${esc(f.mother)}</p>` : ''}
          <p class="family-history">${esc(f.notes || '')}</p>
          <div class="card-meta"><span>📜 ${esc(f.generations ?? 0)} générations</span><span>Voir l'arbre →</span></div>
        </div>
      </div>`).join('') : '<p style="color:#5b6b8c;">Aucune famille enregistrée pour le moment.</p>';
  } catch (e) { box.innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

// Panneau d'administration
async function loadFamilies() {
  try {
    await fetchFamilies();
    $g('genealogyTable').innerHTML = families.length ? families.map(f => `
      <tr>
        <td>${esc(f.name)}</td><td>${esc(f.generations ?? 0)}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-secondary" style="padding:6px 12px;" onclick="openTree('${esc(f.id)}')" aria-label="Arbre">🌳</button>
          <button class="btn btn-secondary" style="padding:6px 12px;" onclick="openFamilyForm('${esc(f.id)}')" aria-label="Modifier">✏️</button>
          <button class="btn btn-danger" style="padding:6px 12px;" onclick="deleteFamily('${esc(f.id)}')" aria-label="Supprimer">🗑️</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="3">Aucune famille enregistrée. Appuyez sur « Ajouter une famille ».</td></tr>';
  } catch (e) { $g('genealogyTable').innerHTML = `<tr><td colspan="3">❌ ${esc(e.message)}</td></tr>`; }
}

function openFamilyForm(id) {
  const f = id ? families.find(x => x.id === id) : null;
  $g('familyFormTitle').textContent = f ? 'Modifier la famille' : 'Nouvelle famille';
  $g('familyId').value = f ? f.id : '';
  for (const [field, key] of Object.entries(FAMILY_FIELDS)) $g(field).value = f?.[key] ?? '';
  const form = $g('familyForm');
  form.classList.remove('hidden');
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  $g('familyName').focus();
}
function closeFamilyForm() { $g('familyForm').classList.add('hidden'); }

async function saveFamily() {
  const id = $g('familyId').value;
  const body = {};
  for (const [field, key] of Object.entries(FAMILY_FIELDS)) body[key] = $g(field).value.trim();
  if (!body.name) { alert('❌ Le nom de la famille est obligatoire'); return; }
  try {
    await apiCall(id ? 'PUT' : 'POST', id ? `/api/genealogy/${encodeURIComponent(id)}` : '/api/genealogy', body);
    closeFamilyForm();
    await loadFamilies();
  } catch (e) { alert('❌ ' + e.message); }
}

async function deleteFamily(id) {
  const f = families.find(x => x.id === id);
  if (!f || !confirm(`Supprimer la famille « ${f.name} » et son arbre ? Cette action est définitive.`)) return;
  try {
    await apiCall('DELETE', `/api/genealogy/${encodeURIComponent(id)}`);
    await loadFamilies();
    await loadPublicFamilies();
  } catch (e) { alert('❌ ' + e.message); }
}

// ---------- Arbre ----------
async function openTree(id) {
  try { await fetchFamilies(); } catch (e) { alert('❌ ' + e.message); return; }
  tree.family = families.find(f => f.id === id);
  if (!tree.family) return;
  tree.selected = null;
  $g('treeTitle').textContent = `🌳 Famille ${tree.family.name}`;
  $g('treeHistory').textContent = tree.family.notes || '';
  $g('treeHint').classList.toggle('hidden', !canEditFamily(tree.family));
  renderTree();
  $g('treePanel').classList.add('active');
}
function closeTree() {
  $g('treePanel').classList.remove('active');
  if (!$g('section-genealogy').classList.contains('hidden')) loadPublicFamilies();
  if ($g('adminPanel').classList.contains('active')) loadFamilies();
}

// Retrouve une personne (et la liste qui la contient) dans les descendants
function findPerson(list, id) {
  for (const person of list) {
    if (person.id === id) return { person, list };
    const found = findPerson(person.children, id);
    if (found) return found;
  }
  return null;
}

function renderTree() {
  const f = tree.family;
  const node = (key, title, sub, kind = '') => `<button class="person ${kind}${tree.selected === key ? ' selected' : ''}" data-node="${esc(key)}"><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ''}</button>${tree.selected === key ? editor(key) : ''}`;
  const branch = list => (list.length ? `<ul>${list.map(p => `<li>${node(p.id, p.partner ? `${p.name} & ${p.partner}` : p.name, p.dates, p.sex === 'F' ? 'female' : '')}${branch(p.children)}</li>`).join('')}</ul>` : '');
  $g('treeView').innerHTML = `<ul class="root"><li>${node('ancestors', f.ancestors || 'Ancêtres du clan (à compléter)', 'Ancêtres du clan', 'ancestor')}
    <ul><li>${node('parents', `${f.father || 'Nom du père'} & ${f.mother || 'Nom de la mère'}`, 'Père et mère')}${branch(f.children || [])}</li></ul></li></ul>`;
}

function editor(key) {
  if (!canEditFamily(tree.family)) return '';
  const f = tree.family;
  const input = (name, label, value) => `<label>${label}<input name="${name}" maxlength="${name === 'ancestors' ? 300 : 100}" value="${esc(value || '')}"></label>`;
  let fields, extra = '';
  if (key === 'ancestors') fields = input('ancestors', 'Ancêtres du clan', f.ancestors);
  else if (key === 'parents') {
    fields = input('father', 'Nom du père', f.father) + input('mother', 'Nom de la mère', f.mother);
    extra = '<button type="button" class="btn btn-accent" data-tree="add">➕ Ajouter un enfant</button>';
  } else {
    const p = findPerson(f.children || [], key).person;
    fields = input('name', 'Nom', p.name) + input('partner', 'Conjoint(e)', p.partner) + input('dates', 'Dates (ex : 1970 - 2020)', p.dates)
      + `<label>Sexe<select name="sex"><option value="M">Homme</option><option value="F"${p.sex === 'F' ? ' selected' : ''}>Femme</option></select></label>`;
    extra = '<button type="button" class="btn btn-accent" data-tree="add">➕ Ajouter un enfant</button><button type="button" class="btn btn-danger" data-tree="remove">🗑️ Retirer</button>';
  }
  return `<form class="person-editor">${fields}<div><button type="submit" class="btn btn-primary">💾 Enregistrer</button>${extra}<button type="button" class="btn btn-secondary" data-tree="cancel">Fermer</button></div></form>`;
}

// Enregistre, puis réaffiche ; en cas d'erreur l'arbre reste inchangé
async function saveTree(change, selectAfter = null) {
  if (tree.saving) return;
  tree.saving = true;
  try {
    const result = await apiCall('PUT', `/api/genealogy/${encodeURIComponent(tree.family.id)}`, change);
    tree.family = result.family;
    tree.selected = selectAfter;
    renderTree();
  } catch (e) { alert('❌ ' + e.message); }
  finally { tree.saving = false; }
}

$g('treeView').addEventListener('click', event => {
  const nodeButton = event.target.closest('[data-node]');
  if (nodeButton) {
    if (!canEditFamily(tree.family)) return;
    tree.selected = tree.selected === nodeButton.dataset.node ? null : nodeButton.dataset.node;
    return renderTree();
  }
  const action = event.target.closest('[data-tree]')?.dataset.tree;
  if (!action) return;
  if (action === 'cancel') { tree.selected = null; return renderTree(); }
  const children = structuredClone(tree.family.children || []);
  const found = findPerson(children, tree.selected);
  if (action === 'add') {
    const person = { id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: 'Nouvel enfant', partner: '', dates: '', sex: 'M', children: [] };
    (tree.selected === 'parents' ? children : found.person.children).push(person);
    return saveTree({ children }, person.id);
  }
  if (action === 'remove' && confirm(`Retirer « ${found.person.name} » et tous ses descendants ?`)) {
    found.list.splice(found.list.indexOf(found.person), 1);
    saveTree({ children });
  }
});

$g('treeView').addEventListener('submit', event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  if (tree.selected === 'ancestors' || tree.selected === 'parents') return saveTree(values);
  if (!values.name.trim()) return alert('❌ Le nom est obligatoire');
  const children = structuredClone(tree.family.children || []);
  Object.assign(findPerson(children, tree.selected).person, values);
  saveTree({ children });
});

$g('familiesList').addEventListener('click', event => {
  const card = event.target.closest('[data-family]');
  if (card) openTree(card.dataset.family);
});
