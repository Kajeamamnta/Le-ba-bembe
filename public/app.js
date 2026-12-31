// ============================================================
// 📲 Application : installation depuis le navigateur et APK Android
// ============================================================
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/service-worker.js').catch(() => {});

let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; });

async function installApp() {
  if (!installPrompt) return alert("Ouvrez le site dans Chrome, touchez ⋮ en haut à droite, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ».");
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
}

// Déjà ouvert comme application : rien à installer
if (window.matchMedia('(display-mode: standalone)').matches) document.getElementById('installButton').classList.add('hidden');

// Le lien n'apparaît que lorsque le fichier APK a été publié
fetch('/ba-bembe.apk', { method: 'HEAD', cache: 'no-store' }).then(res => {
  const ready = res.ok && (res.headers.get('content-type') || '').includes('android');
  document.getElementById('apkLink').classList.toggle('hidden', !ready);
  document.getElementById('apkSoon').classList.toggle('hidden', ready);
}).catch(() => {});
