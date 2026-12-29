// ============================================================
// 🌳 Familles et arbre généalogique
// Utilise apiCall, esc, token, currentUser (index.html)
// ============================================================
let families = [];
const tree = { family: null, selected: null, saving: false };
const $g = id => document.getElementById(id);
const isAdmin = () => currentUser?.role === 'admin';
const personName = p => [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') || 'Sans nom';
const familyUrl = id => `/api/genealogy/${encodeURIComponent(id)}`;

async function fetchFamilies() {
  families = (await apiCall('GET', '/api/genealogy')).families;
}

// ---------- Organisation de l'arbre ----------
function arrange(family) {
  const byId = new Map(family.people.map(p => [p.id, p]));
  const isBlood = p => p && (p.id === family.ancestorId || byId.has(p.fatherId) || byId.has(p.motherId));
  // Un enfant est placé sous celui de ses parents qui descend de la lignée
  const lineage = p => {
    if (p.id === family.ancestorId) return null;
    const father = byId.get(p.fatherId), mother = byId.get(p.motherId);
    return (isBlood(father) ? father : isBlood(mother) ? mother : father || mother) || null;
  };
  const childrenOf = new Map();
  for (const p of family.people) {
    const parent = lineage(p);
    if (parent) childrenOf.set(parent.id, [...(childrenOf.get(parent.id) || []), p]);
  }
  const placed = new Set();
  let depth = 0;
  const node = (person, level, unlinked) => {
    placed.add(person.id);
    depth = Math.max(depth, level);
    const kids = (childrenOf.get(person.id) || []).slice().sort((a, b) => (a.birthDate || '9999').localeCompare(b.birthDate || '9999'));
    const other = c => (c.fatherId === person.id ? c.motherId : c.fatherId);
    const spouseIds = [...new Set([...person.spouseIds, ...kids.map(other)])].filter(id => byId.has(id) && id !== person.id);
    const spouses = spouseIds.map(id => byId.get(id)).filter(s => !lineage(s));
    spouses.forEach(s => placed.add(s.id));
    const linked = spouseIds.map(id => byId.get(id));
    const children = kids.filter(c => !placed.has(c.id)).map(c => ({ ...node(c, level + 1), otherId: other(c) }));
    return { person, spouses, linked, children, unlinked };
  };
  const ancestor = byId.get(family.ancestorId);
  const root = ancestor ? node(ancestor, 1) : null;
  // Parents inconnus : affichés sous l'ancêtre avec la mention « lien à confirmer »
  const loose = family.people.filter(p => !lineage(p) && p.id !== family.ancestorId)
    .sort((a, b) => (childrenOf.has(b.id) - childrenOf.has(a.id)) || ((b.sex === 'M') - (a.sex === 'M')));
  const others = [];
  for (const p of loose) if (!placed.has(p.id)) others.push(node(p, ancestor ? 2 : 1, Boolean(ancestor)));
  for (const p of family.people) if (!placed.has(p.id)) others.push(node(p, 2, true)); // liens circulaires
  if (root) root.children.push(...others);
  return { root, others: root ? [] : others, depth };
}

// ---------- Listes ----------
async function loadPublicFamilies() {
  const box = $g('familiesList');
  if (!box || !token) return;
  try {
    await fetchFamilies();
    $g('exampleTree').classList.toggle('hidden', families.length > 0);
    box.innerHTML = families.length ? families.map(f => {
      const ancestor = f.people.find(p => p.id === f.ancestorId);
      return `
      <div class="card" data-family="${esc(f.id)}">
        <div class="card-content">
          <h3>🌳 Famille ${esc(f.name)}</h3>
          ${ancestor ? `<p><strong>Ancêtre :</strong> ${esc(personName(ancestor))}</p>` : ''}
          ${f.province ? `<p><strong>Province d'origine :</strong> ${esc(f.province)}</p>` : ''}
          <p class="family-history">${esc(f.notes || '')}</p>
          <div class="card-meta"><span>👥 ${f.people.length} personne(s)</span><span>📜 ${arrange(f).depth} génération(s)</span><span>Voir l'arbre →</span></div>
        </div>
      </div>`;
    }).join('') : '<p style="color:#5b6b8c;">Aucune famille enregistrée pour le moment.</p>';
  } catch (e) { box.innerHTML = `<p>❌ ${esc(e.message)}</p>`; }
}

async function loadFamilies() {
  try {
    await fetchFamilies();
    $g('genealogyTable').innerHTML = families.length ? families.map(f => `
      <tr>
        <td>${esc(f.name)}</td><td>${arrange(f).depth}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-secondary" style="padding:6px 12px;" onclick="openTree('${esc(f.id)}')" aria-label="Arbre">🌳</button>
          <button class="btn btn-secondary" style="padding:6px 12px;" onclick="openFamilyForm('${esc(f.id)}')" aria-label="Modifier">✏️</button>
          <button class="btn btn-danger" style="padding:6px 12px;" onclick="deleteFamily('${esc(f.id)}')" aria-label="Supprimer">🗑️</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="3">Aucune famille enregistrée. Appuyez sur « Ajouter une famille ».</td></tr>';
  } catch (e) { $g('genealogyTable').innerHTML = `<tr><td colspan="3">❌ ${esc(e.message)}</td></tr>`; }
}

// ---------- Formulaire famille ----------
function openFamilyForm(id) {
  const f = id ? families.find(x => x.id === id) : null;
  $g('familyFormTitle').textContent = f ? 'Modifier la famille' : 'Nouvelle famille';
  $g('familyId').value = f ? f.id : '';
  for (const [field, key] of Object.entries({ familyName: 'name', familyProvince: 'province', familyProvenance: 'provenance', familyNotes: 'notes' })) $g(field).value = f?.[key] || '';
  $g('familyAncestorFields').classList.toggle('hidden', Boolean(f)); // l'ancêtre se modifie ensuite dans l'arbre
  $g('familyAncestorLast').value = $g('familyAncestorFirst').value = '';
  $g('familyAncestorSex').value = 'M';
  $g('familyForm').classList.remove('hidden');
  $g('familyForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function closeFamilyForm() { $g('familyForm').classList.add('hidden'); }

async function saveFamily() {
  const id = $g('familyId').value;
  const body = { name: $g('familyName').value.trim(), province: $g('familyProvince').value, provenance: $g('familyProvenance').value, notes: $g('familyNotes').value };
  if (!body.name) return alert('❌ Le nom de la famille est obligatoire');
  if (!id) body.ancestor = { lastName: $g('familyAncestorLast').value, firstName: $g('familyAncestorFirst').value, sex: $g('familyAncestorSex').value };
  try {
    await apiCall(id ? 'PUT' : 'POST', id ? familyUrl(id) : '/api/genealogy', body);
    closeFamilyForm();
    await loadFamilies();
  } catch (e) { alert('❌ ' + e.message); }
}

async function deleteFamily(id) {
  const f = families.find(x => x.id === id);
  if (!f || !confirm(`Supprimer la famille « ${f.name} » et son arbre ? Cette action est définitive.`)) return;
  try {
    await apiCall('DELETE', familyUrl(id));
    await loadFamilies();
    await loadPublicFamilies();
  } catch (e) { alert('❌ ' + e.message); }
}

// ---------- Arbre ----------
async function openTree(id) {
  try { await fetchFamilies(); } catch (e) { return alert('❌ ' + e.message); }
  tree.family = families.find(f => f.id === id);
  if (!tree.family) return;
  tree.selected = null;
  $g('treeTitle').textContent = `🌳 Famille ${tree.family.name}`;
  $g('treeHistory').textContent = tree.family.notes || '';
  $g('treeHint').classList.toggle('hidden', !isAdmin());
  renderTree();
  $g('treePanel').classList.add('active');
}
function closeTree() {
  $g('treePanel').classList.remove('active');
  if (!$g('section-genealogy').classList.contains('hidden')) loadPublicFamilies();
  if ($g('adminPanel').classList.contains('active')) loadFamilies();
}

const isSelected = id => tree.selected?.id === id;

function box(p, role, unlinked) {
  const f = tree.family;
  const kind = p.id === f.ancestorId ? 'ancestor' : p.sex === 'F' ? 'female' : '';
  const date = d => d.split('-').reverse().join('/');
  const info = [role, p.member ? '✔ Membre inscrit' : '', p.birthDate ? `né(e) le ${date(p.birthDate)}` : '', p.deathDate ? `✝ décédé(e) le ${date(p.deathDate)}` : p.life === 'deceased' ? '✝ décédé(e)' : '', unlinked ? '⚠️ lien à confirmer' : ''].filter(Boolean).join(' • ');
  return `<button class="person ${kind}${unlinked ? ' unlinked' : ''}${isSelected(p.id) ? ' selected' : ''}" data-person="${esc(p.id)}"><strong>${esc(personName(p))}</strong>${info ? `<small>${esc(info)}</small>` : ''}</button>`;
}

function renderNode(n) {
  const p = n.person;
  const wife = p.sex === 'F' ? 'Mari' : 'Femme';
  const spouses = n.spouses.map((s, i) => `<div class="spouse">💍 ${box(s, n.spouses.length > 1 ? `${wife} ${i + 1}` : wife)}${isSelected(s.id) ? editor(s) : ''}</div>`).join('');
  // Polygamie : les enfants sont regroupés par mère (ou par père)
  let children = '';
  if (n.children.length) {
    const groups = new Map();
    for (const c of n.children) {
      const k = n.linked.length > 1 && !c.unlinked ? c.otherId || '' : '';
      groups.set(k, [...(groups.get(k) || []), c]);
    }
    children = [...groups].map(([otherId, list]) => {
      const other = n.linked.find(s => s.id === otherId);
      return `${other ? `<p class="group">Enfants avec ${esc(personName(other))}</p>` : ''}<ul>${list.map(renderNode).join('')}</ul>`;
    }).join('');
  }
  return `<li>${box(p, p.id === tree.family.ancestorId ? 'Ancêtre' : '', n.unlinked)}${isSelected(p.id) ? editor(p) : ''}${spouses}${children}</li>`;
}

function renderTree() {
  const f = tree.family;
  const { root, others } = arrange(f);
  const origin = [f.province && `Province d'origine : ${f.province}`, f.provenance && `Provenance : ${f.provenance}`].filter(Boolean).join(' — ');
  $g('treeView').innerHTML = `${origin ? `<p class="group">📍 ${esc(origin)}</p>` : ''}
    ${!root && isAdmin() ? `<button class="person ancestor" data-tree="ancestor"><strong>➕ Définir l'ancêtre</strong></button>${tree.selected?.mode === 'ancestor' ? editor() : ''}` : ''}
    <ul class="root">${root ? renderNode(root) : others.map(renderNode).join('')}</ul>`;
  const form = $g('treeView').querySelector('.person-editor');
  if (form) form.scrollIntoView({ block: 'nearest' });
}

// Formulaire d'une case (modification ou ajout)
function editor(person) {
  if (!isAdmin()) return '';
  const f = tree.family;
  const mode = tree.selected?.mode || 'edit';
  const current = person ? f.people.find(p => p.id === person.id) : null;
  const p = mode === 'edit' ? current : { sex: 'M' };
  if (mode === 'child') {
    p.fatherId = current.sex === 'M' ? current.id : current.spouseIds[0] || '';
    p.motherId = current.sex === 'F' ? current.id : current.spouseIds[0] || '';
  }
  if (mode === 'spouse') p.sex = current.sex === 'F' ? 'M' : 'F';
  const isAncestor = mode === 'ancestor' || (mode === 'edit' && p.id === f.ancestorId);
  const input = (name, label, value, type = 'text') => `<label>${label}<input type="${type}" name="${name}" maxlength="100" value="${esc(value || '')}"></label>`;
  const parents = (name, label, sex) => `<label>${label}<select name="${name}"><option value="">Inconnu</option>${f.people.filter(x => x.sex === sex && x.id !== p.id).map(x => `<option value="${esc(x.id)}"${p[name] === x.id ? ' selected' : ''}>${esc(personName(x))}</option>`).join('')}</select></label>`;
  const title = { edit: 'Informations', child: `Nouvel enfant de ${current && personName(current)}`, spouse: `Nouveau mari ou nouvelle femme de ${current && personName(current)}`, ancestor: 'Ancêtre' }[mode];
  const buttons = mode !== 'edit' ? '' : `<button type="button" class="btn btn-accent" data-tree="child">➕ Enfant</button>
    <button type="button" class="btn btn-accent" data-tree="spouse">💍 ${p.sex === 'F' ? 'Mari' : 'Femme'}</button>
    ${p.member ? '' : '<button type="button" class="btn btn-danger" data-tree="remove">🗑️ Retirer</button>'}`;
  return `<form class="person-editor" data-mode="${mode}"><h4>${esc(title)}</h4>
    ${input('lastName', 'Nom', p.lastName)}${input('middleName', 'Postnom', p.middleName)}${input('firstName', 'Prénom', p.firstName)}
    <label>Sexe<select name="sex"><option value="M">Masculin</option><option value="F"${p.sex === 'F' ? ' selected' : ''}>Féminin</option></select></label>
    ${input('birthDate', 'Date de naissance', p.birthDate, 'date')}${input('birthPlace', 'Lieu de naissance', p.birthPlace)}
    <label>État<select name="life">${[['', 'Non précisé'], ['alive', 'En vie'], ['deceased', 'Décédé(e)']].map(([v, t]) => `<option value="${v}"${(p.deathDate ? 'deceased' : p.life || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    ${input('deathDate', 'Date de décès (si décédé)', p.deathDate, 'date')}
    ${isAncestor && mode === 'edit' ? input('province', "Province d'origine (héritée par la descendance)", f.province) + input('provenance', 'Lieu de provenance (hérité par la descendance)', f.provenance) : ''}
    ${input('village', 'Village', p.village)}${input('residence', 'Lieu de résidence', p.residence)}${input('contact', 'Contact', p.contact, 'tel')}
    ${mode === 'spouse' || mode === 'ancestor' ? '' : parents('fatherId', 'Père', 'M') + parents('motherId', 'Mère', 'F')}
    <div><button type="submit" class="btn btn-primary">💾 Enregistrer</button>${buttons}<button type="button" class="btn btn-secondary" data-tree="cancel">Fermer</button></div></form>`;
}

async function saveTree(request) {
  if (tree.saving) return;
  tree.saving = true;
  try {
    const result = await request();
    tree.family = result.family;
    families = families.map(f => (f.id === result.family.id ? result.family : f));
    tree.selected = null;
    renderTree();
  } catch (e) { alert('❌ ' + e.message); }
  finally { tree.saving = false; }
}

$g('treeView').addEventListener('click', event => {
  const button = event.target.closest('[data-person]');
  if (button) {
    if (!isAdmin()) return;
    tree.selected = isSelected(button.dataset.person) ? null : { id: button.dataset.person, mode: 'edit' };
    return renderTree();
  }
  const action = event.target.closest('[data-tree]')?.dataset.tree;
  if (!action) return;
  if (action === 'cancel') tree.selected = null;
  else if (action === 'ancestor') tree.selected = { mode: 'ancestor' };
  else if (action === 'child' || action === 'spouse') tree.selected = { id: tree.selected.id, mode: action };
  else if (action === 'remove') {
    const p = tree.family.people.find(x => x.id === tree.selected.id);
    if (confirm(`Retirer « ${personName(p)} » de l'arbre ? Ses enfants resteront, sans ce lien.`)) {
      saveTree(() => apiCall('DELETE', `${familyUrl(tree.family.id)}/people/${encodeURIComponent(p.id)}`));
    }
    return;
  }
  renderTree();
});

$g('treeView').addEventListener('submit', event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.target));
  const mode = event.target.dataset.mode;
  const url = `${familyUrl(tree.family.id)}/people`;
  if (mode === 'edit') return saveTree(() => apiCall('PUT', `${url}/${encodeURIComponent(tree.selected.id)}`, values));
  if (mode === 'spouse') values.spouseOf = tree.selected.id;
  if (mode === 'ancestor') values.isAncestor = true;
  saveTree(() => apiCall('POST', url, values));
});

$g('familiesList').addEventListener('click', event => {
  const card = event.target.closest('[data-family]');
  if (card) openTree(card.dataset.family);
});
