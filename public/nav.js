// ============================================================
// ↩️ Bouton « retour » du téléphone + connexion gardée après actualisation
// ============================================================
// Fenêtres que « retour » doit fermer : [élément, classe quand il est ouvert, fermeture]
const LAYERS = {
  drawer: ['drawer', 'open', () => toggleMenu(false)],
  card: ['cardPanel', 'active', () => closeEditor()],
  profile: ['profilePanel', 'active', () => closeProfile()],
  admin: ['adminPanel', 'active', () => closeAdmin()],
  tree: ['treePanel', 'active', () => closeTree()],
  chat: ['chatWidget', 'active', () => document.getElementById('chatWidget').classList.remove('active')],
  ai: ['aiWidget', 'active', () => document.getElementById('aiWidget').classList.remove('active')],
  calls: ['callPicker', 'open', () => closeCallPicker()],
  formation: ['acadDrawer', 'open', () => closeFormation()]
};
const layerElement = name => document.getElementById(LAYERS[name][0]);
const openLayers = () => Object.keys(LAYERS).filter(n => layerElement(n).classList.contains(LAYERS[n][1]));
let goingBack = false;

// Une fenêtre s'ouvre : une étape de plus dans l'historique ; on la ferme avec ✕ : on la retire
function syncHistory() {
  const state = history.state;
  if (goingBack || !state?.nav) return;
  const open = openLayers();
  const opened = open.filter(n => !state.layers.includes(n));
  const closed = state.layers.filter(n => !open.includes(n));
  const next = { nav: state.nav, layers: open };
  if (opened.length) history[closed.length ? 'replaceState' : 'pushState'](next, '');
  else if (closed.length) { goingBack = true; history.back(); }
}
const watcher = new MutationObserver(syncHistory);
Object.keys(LAYERS).forEach(n => watcher.observe(layerElement(n), { attributes: true, attributeFilter: ['class'] }));

// Changement de page (appelé par showSection)
function rememberSection(section) {
  const state = history.state;
  if (!state?.nav || state.nav === section) return;
  history[state.layers.length ? 'replaceState' : 'pushState']({ nav: section, layers: [] }, '');
}

window.addEventListener('popstate', event => {
  goingBack = false;
  const state = event.state;
  if (!state?.nav || !currentUser) return;
  openLayers().filter(n => !state.layers.includes(n)).forEach(n => LAYERS[n][2]());
  if (document.getElementById(`section-${state.nav}`).classList.contains('hidden')) showSection(state.nav, null, true);
  // Une étape dont la fenêtre n'existe plus est simplement remise à jour
  if (state.layers.some(n => !openLayers().includes(n))) history.replaceState({ nav: state.nav, layers: openLayers() }, '');
});

// Appelé à l'entrée dans le site ; après une actualisation, on revient à la même page
function startNavigation() {
  const section = history.state?.nav || 'home';
  history.replaceState({ nav: section, layers: [] }, '');
  if (section !== 'home') showSection(section, null, true);
}

// ---------- Connexion gardée sur ce téléphone ----------
const session = {
  get() { try { return localStorage.getItem('session'); } catch { return null; } },
  set(value) { try { value ? localStorage.setItem('session', value) : localStorage.removeItem('session'); } catch {} }
};

async function restoreSession() {
  const saved = session.get();
  if (!saved) return;
  const screen = document.getElementById('authScreen');
  screen.classList.add('restoring');
  try {
    const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${saved}` } });
    if (res.status === 401) return session.set(null); // session expirée : se reconnecter
    const data = await res.json();
    if (!data.success) return;
    token = saved;
    currentUser = withName(data.user);
    users = (await apiCall('GET', '/api/users')).users.map(withName);
    enterSite();
    connectChat();
  } catch (e) {
    console.warn('Reconnexion :', e.message); // pas de réseau : la session est gardée pour la prochaine fois
  } finally { screen.classList.remove('restoring'); }
}

function logout() {
  if (!confirm('Voulez-vous vous déconnecter ?')) return;
  session.set(null);
  history.replaceState(null, '', '/');
  location.reload();
}

restoreSession();
