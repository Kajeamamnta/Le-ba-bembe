// ============================================================
// 💬 TCHAT : général (tout le monde), clan (même nom de clan), privé (deux membres)
// ============================================================
const crypto = require('crypto');

// Majuscules, accents, tirets et le mot « clan » ne comptent pas
const clanKey = name => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^clan /, '');

module.exports = function chat(io, { db, saveDB }) {
  const room = userId => `user:${userId}`; // salle rejointe dans calls.js
  const clanMembers = key => db.users.filter(u => u.isActive && clanKey(u.clan) === key);

  // Où va le message : { fields } à enregistrer, ou { error }
  function target(me, data) {
    if (data?.scope === 'clan') {
      const key = clanKey(me.clan);
      return key ? { fields: { clan: key } } : { error: 'Indiquez votre clan dans « Mon profil »' };
    }
    if (data?.scope === 'private') {
      const to = db.users.find(u => u.id === data.to && u.isActive && u.id !== me.id);
      return to ? { fields: { to: to.id } } : { error: 'Membre introuvable' };
    }
    return data?.scope === 'general' ? { fields: {} } : { error: 'Discussion inconnue' };
  }

  function history(me, data) {
    const where = target(me, data);
    if (where.error) return where;
    const { clan, to } = where.fields;
    const list = db.messages.filter(m => (to ? (m.userId === me.id && m.to === to) || (m.userId === to && m.to === me.id)
      : clan ? m.clan === clan : !m.to && !m.clan));
    return { messages: list.slice(-50) };
  }

  function publish(me, fields, content) {
    const message = {
      id: crypto.randomUUID(), userId: me.id,
      author: [me.firstName, me.middleName, me.lastName].filter(Boolean).join(' '),
      ...fields, ...content, timestamp: new Date()
    };
    db.messages.push(message);
    if (db.messages.length > 3000) db.messages = db.messages.slice(-3000);
    saveDB();
    if (fields.to) io.to([room(me.id), room(fields.to)]).emit('new-message', message);
    else if (fields.clan) io.to(clanMembers(fields.clan).map(u => room(u.id))).emit('new-message', message);
    else io.emit('new-message', message);
  }

  io.on('connection', socket => {
    const reply = (ack, data) => typeof ack === 'function' && ack(data);
    socket.on('chat:open', (data, ack) => reply(ack, history(socket.user, data)));
    socket.on('send-message', (data, ack) => {
      const text = typeof data?.text === 'string' ? data.text.trim().slice(0, 1000) : '';
      if (!text) return reply(ack, { error: 'Message vide' });
      const where = target(socket.user, data);
      if (where.error) return reply(ack, where);
      publish(socket.user, where.fields, { text });
      reply(ack, {});
    });
  });

  return { target, history, publish };
};
module.exports.clanKey = clanKey;
