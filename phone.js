// Numéros de téléphone au format international (+243…), pour s'en servir comme identifiant.
// Dans ces pays le 0 du début fait partie du numéro : on le garde.
const KEEP_ZERO = ['225', '229', '242', '39'];

function normalizePhone(value, code = '+243') {
  let n = String(value || '').replace(/[\s().\-\/]/g, '');
  if (n.startsWith('00')) n = '+' + n.slice(2);
  if (!n.startsWith('+')) {
    const prefix = String(code || '').replace(/\D/g, '');
    if (!prefix || !/^\d+$/.test(n)) return '';
    n = '+' + prefix + (KEEP_ZERO.includes(prefix) ? n : n.replace(/^0+/, ''));
  }
  return /^\+\d{8,15}$/.test(n) ? n : '';
}

module.exports = { normalizePhone };
