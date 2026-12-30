// ============================================================
// 💻 Ordinateur et tablette : menu à gauche, colonne de droite, en-tête de profil
// ============================================================
const wideScreen = matchMedia('(min-width: 768px) and (min-height: 500px)');

// Colonne de droite : quelques membres et les dernières actualités
function renderAside() {
  if (!currentUser) return;
  const others = users.filter(u => u.id !== currentUser.id).slice(-4).reverse();
  document.getElementById('asideMembers').innerHTML = others.length
    ? others.map(u => `<div class="aside-person"><div class="user-avatar" data-no-i18n>${avatarHTML(u.photoUrl, u.name)}</div><div data-no-i18n><strong>${esc(u.name)}</strong><small>${esc(u.village || u.location || '')}</small></div></div>`).join('')
    : '<p>Aucun autre membre pour le moment.</p>';
  const news = newsState.items.slice(0, 5);
  document.getElementById('asideNews').innerHTML = news.length
    ? news.map(i => `<a class="aside-news" href="${esc(i.link)}" target="_blank" rel="noopener" data-no-i18n><strong>${esc(i.title)}</strong><small>${esc(i.source)}</small></a>`).join('')
    : '<p>Les actualités seront bientôt disponibles.</p>';
}

function searchFromAside(event) {
  event.preventDefault();
  document.getElementById('memberSearch').value = document.getElementById('asideSearch').value;
  showSection('members');
  filterMembers();
}

// En-tête de profil au-dessus de « Mes Publications »
function renderMyHeader() {
  const box = document.getElementById('myHeader');
  if (!currentUser) return;
  box.classList.toggle('off', videoState.tab !== 'posts');
  document.getElementById('myHeaderPhoto').innerHTML = avatarHTML(currentUser.photoUrl, currentUser.name);
  document.getElementById('myHeaderName').textContent = currentUser.name;
  document.getElementById('myHeaderPlace').textContent = currentUser.village || currentUser.location || '';
  document.getElementById('myHeaderPosts').textContent = pubState.list.filter(p => p.mine).length;
  document.getElementById('myHeaderVideos').textContent = videoState.list.filter(v => v.mine).length;
}

// Sur grand écran, les sous-menus principaux sont déjà ouverts
function openWideMenu() {
  if (wideScreen.matches) document.querySelectorAll('#drawer details').forEach((d, i) => { if (i < 3) d.open = true; });
}
wideScreen.addEventListener('change', () => { toggleMenu(false); openWideMenu(); });
