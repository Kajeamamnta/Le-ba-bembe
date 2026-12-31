// ============================================================
// 👑 ADMINISTRATEURS
// Seul l'administrateur principal nomme ou retire les autres.
// ============================================================
module.exports = ({ db, saveDB }) => {
  // Le principal est le premier administrateur du site ; on le mémorise une fois pour toutes
  function ownerId() {
    if (!db.users.some(u => u.id === db.settings.ownerId)) {
      const first = db.users.find(u => u.role === 'admin' && u.isActive);
      if (!first) return null;
      db.settings.ownerId = first.id;
      saveDB();
    }
    return db.settings.ownerId;
  }
  // Un autre que le principal ne peut pas supprimer ni bloquer un administrateur
  const isProtected = (target, actor) => actor.id !== ownerId() && actor.id !== target.id && (target.role === 'admin' || target.id === ownerId());
  return { ownerId, isProtected };
};
