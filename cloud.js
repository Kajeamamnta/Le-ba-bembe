// ============================================================
// ☁️ CLOUDINARY : vidéos + sauvegarde de la base de données
// Variable d'environnement : CLOUDINARY_URL=cloudinary://CLE:SECRET@NOM_DU_CLOUD
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PATTERN = /cloudinary:\/\/([^:\s<>]+):([^@\s<>]+)@([^/?\s"'<>]+)/;

// La valeur peut être une variable d'environnement ou un « Secret File » Render
function findUrl(dirs = ['/etc/secrets', __dirname]) {
  if (PATTERN.test(process.env.CLOUDINARY_URL || '')) return process.env.CLOUDINARY_URL;
  for (const dir of dirs) {
    try {
      for (const name of fs.readdirSync(dir).filter(n => /^cloud|^\.env$/i.test(n) && !n.endsWith('.js'))) {
        const content = fs.readFileSync(path.join(dir, name), 'utf8');
        if (PATTERN.test(content)) return content;
      }
    } catch { /* dossier ou fichier illisible : on continue */ }
  }
  return '';
}

const match = PATTERN.exec(findUrl());
const [apiKey, apiSecret, cloudName] = match ? match.slice(1) : [];
const enabled = Boolean(match);
const API = `https://api.cloudinary.com/v1_1/${cloudName}`;
const BACKUP_ID = 'babembe/backup/database.json';

// Signature demandée par Cloudinary : paramètres triés + secret, en SHA-1
// Clé stable dérivée du secret Cloudinary : les sessions survivent aux redémarrages du serveur
const deriveKey = label => (enabled ? crypto.createHmac('sha256', apiSecret).update(label).digest('hex') : '');

function signed(params) {
  const all = { ...params, timestamp: Math.floor(Date.now() / 1000) };
  const toSign = Object.keys(all).sort().map(k => `${k}=${all[k]}`).join('&');
  return { ...all, signature: crypto.createHash('sha1').update(toSign + apiSecret).digest('hex'), api_key: apiKey };
}

// Informations sur un fichier (null s'il n'existe pas)
async function resource(resourceType, type, publicId) {
  const res = await fetch(`${API}/resources/${resourceType}/${type}/${publicId}?media_metadata=true`, {
    headers: { Authorization: 'Basic ' + Buffer.from(`${apiKey}:${apiSecret}`).toString('base64') }
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cloudinary ${res.status}`);
  return res.json();
}

const downloadUrl = (resourceType, params) => `${API}/${resourceType}/download?` + new URLSearchParams(signed(params));

const destroyVideo = publicId => destroy('video', publicId);
async function destroy(resourceType, publicId, type) {
  const res = await fetch(`${API}/${resourceType}/destroy`, { method: 'POST', body: new URLSearchParams(signed({ public_id: publicId, invalidate: 'true', ...(type && { type }) })) });
  if (!res.ok) throw new Error(`Cloudinary ${res.status}`);
}

// Adresse signée d'un fichier privé : elle reste sur le serveur, les membres ne la voient jamais
function privateUrl(resourceType, publicId, format) {
  const file = `${publicId}.${format}`;
  const signature = crypto.createHash('sha1').update(file + apiSecret).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').slice(0, 8);
  return `https://res.cloudinary.com/${cloudName}/${resourceType}/authenticated/s--${signature}--/${file}`;
}

// Sauvegarde privée (inaccessible sans signature)
async function restoreBackup() {
  if (!(await resource('raw', 'authenticated', BACKUP_ID))) return null;
  const res = await fetch(downloadUrl('raw', { public_id: BACKUP_ID, type: 'authenticated' }));
  if (!res.ok) throw new Error(`Téléchargement de la sauvegarde impossible (${res.status})`);
  const text = await res.text();
  JSON.parse(text); // refuse une sauvegarde illisible
  return text;
}

async function uploadBackup(text) {
  const form = new FormData();
  Object.entries(signed({ public_id: BACKUP_ID, type: 'authenticated', overwrite: 'true', invalidate: 'true' })).forEach(([k, v]) => form.append(k, v));
  form.append('file', new Blob([text], { type: 'application/json' }), 'database.json');
  const res = await fetch(`${API}/raw/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Cloudinary ${res.status}`);
}

module.exports = { enabled, API, deriveKey, signed, resource, downloadUrl, destroyVideo, destroy, privateUrl, restoreBackup, uploadBackup };
