// ============================================================
// 📞 APPELS (WebRTC entre deux membres) + 🎤 MESSAGES VOCAUX
// Le serveur ne fait que mettre les deux téléphones en relation.
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const cloud = require('./cloud');

const AUDIO_TYPES = { 'audio/webm': '.webm', 'audio/mp4': '.m4a', 'audio/ogg': '.ogg' };
const MAX_AUDIO_BYTES = 2.5 * 1024 * 1024;
const RING_MS = 35000;

module.exports = function calls(app, io, { db, saveDB, authenticate, isCloudReady, uploadDir }) {
  const room = userId => `user:${userId}`;
  const active = new Map(); // callId -> { from, to, fromSocket, toSocket, timer }
  const audioDir = path.join(uploadDir, 'audio');
  if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });

  // Serveurs de mise en relation. TURN (relais) est facultatif.
  app.get('/api/ice', authenticate, (req, res) => {
    const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
    const { TURN_URL, TURN_USERNAME, TURN_PASSWORD } = process.env;
    if (TURN_URL) iceServers.push({ urls: TURN_URL.split(',').map(u => u.trim()), username: TURN_USERNAME, credential: TURN_PASSWORD });
    res.json({ success: true, iceServers });
  });

  const busy = userId => [...active.values()].some(c => c.from === userId || c.to === userId);

  function end(callId, reason, exceptSocket) {
    const call = active.get(callId);
    if (!call) return;
    active.delete(callId);
    clearTimeout(call.timer);
    for (const target of [call.fromSocket, call.toSocket || room(call.to)]) {
      if (target !== exceptSocket) io.to(target).emit('call:ended', { callId, reason });
    }
  }

  async function storeAudio(buffer, type) {
    if (isCloudReady()) {
      try {
        const form = new FormData();
        Object.entries(cloud.signed({ public_id: `babembe/audio/${crypto.randomUUID()}` })).forEach(([k, v]) => form.append(k, v));
        form.append('file', new Blob([buffer], { type }), 'vocal' + AUDIO_TYPES[type]);
        const res = await fetch(`${cloud.API}/video/upload`, { method: 'POST', body: form });
        if (res.ok) return (await res.json()).secure_url;
      } catch (e) { console.error('Message vocal (Cloud) :', e.message); }
    }
    // Sans Cloud : fichier local (effacé au redémarrage, comme le reste du chat)
    const name = crypto.randomUUID() + AUDIO_TYPES[type];
    await fs.promises.writeFile(path.join(audioDir, name), buffer);
    return '/uploads/audio/' + name;
  }

  io.on('connection', socket => {
    const me = socket.user;
    const fullName = () => [me.firstName, me.middleName, me.lastName].filter(Boolean).join(' ');
    socket.join(room(me.id));
    const reply = (ack, data) => typeof ack === 'function' && ack(data);

    socket.on('call:invite', (data, ack) => {
      const to = db.users.find(u => u.id === data?.to && u.isActive);
      if (!to || to.id === me.id) return reply(ack, { error: 'Membre introuvable' });
      if (!io.sockets.adapter.rooms.get(room(to.id))?.size) return reply(ack, { error: "Ce membre n'est pas en ligne" });
      if (busy(me.id) || busy(to.id)) return reply(ack, { error: 'Ligne occupée' });
      const callId = crypto.randomUUID();
      active.set(callId, { from: me.id, to: to.id, fromSocket: socket.id, toSocket: null, timer: setTimeout(() => end(callId, 'Pas de réponse'), RING_MS) });
      reply(ack, { callId });
      io.to(room(to.id)).emit('call:incoming', { callId, name: fullName(), video: data.video === true });
    });

    socket.on('call:accept', (data, ack) => {
      const call = active.get(data?.callId);
      if (!call || call.to !== me.id || call.toSocket) return reply(ack, { error: "L'appel est terminé" });
      call.toSocket = socket.id;
      clearTimeout(call.timer);
      reply(ack, {});
      // Arrête la sonnerie sur les autres appareils de ce membre
      socket.to(room(me.id)).emit('call:ended', { callId: data.callId, reason: 'Répondu sur un autre appareil' });
      io.to(call.fromSocket).emit('call:accepted', { callId: data.callId });
    });

    socket.on('call:signal', data => {
      const call = active.get(data?.callId);
      if (!call || !call.toSocket) return;
      const target = socket.id === call.fromSocket ? call.toSocket : socket.id === call.toSocket ? call.fromSocket : null;
      if (target) io.to(target).emit('call:signal', { callId: data.callId, description: data.description, candidate: data.candidate });
    });

    socket.on('call:end', data => {
      const call = active.get(data?.callId);
      if (!call) return;
      const caller = socket.id === call.fromSocket;
      const callee = call.to === me.id && (!call.toSocket || call.toSocket === socket.id);
      if (caller || callee) end(data.callId, callee && !call.toSocket ? 'Appel refusé' : 'Appel terminé', socket.id);
    });

    let lastVoice = 0;
    socket.on('send-voice', async (data, ack) => {
      const buffer = data?.audio;
      const type = String(data?.type || '').split(';')[0];
      if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > MAX_AUDIO_BYTES || !Object.hasOwn(AUDIO_TYPES, type)) {
        return reply(ack, { error: 'Message vocal invalide ou trop long' });
      }
      if (Date.now() - lastVoice < 2000) return reply(ack, { error: 'Patientez un instant' });
      lastVoice = Date.now();
      try {
        const message = {
          id: crypto.randomUUID(), userId: me.id, author: fullName(), text: '',
          audio: await storeAudio(buffer, type),
          duration: Math.min(Math.max(Math.round(Number(data.duration)) || 0, 0), 120),
          timestamp: new Date()
        };
        db.messages.push(message);
        if (db.messages.length > 1000) db.messages = db.messages.slice(-1000);
        saveDB();
        io.emit('new-message', message);
        reply(ack, {});
      } catch (e) {
        console.error('Message vocal :', e.message);
        reply(ack, { error: "Envoi impossible" });
      }
    });

    socket.on('disconnect', () => {
      for (const [callId, call] of active) {
        if (call.fromSocket === socket.id || call.toSocket === socket.id) end(callId, 'Connexion perdue', socket.id);
        else if (call.to === me.id && !call.toSocket && !io.sockets.adapter.rooms.get(room(me.id))?.size) end(callId, 'Connexion perdue');
      }
    });
  });
};
