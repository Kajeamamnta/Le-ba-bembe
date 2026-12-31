// Pont Gmail <-> site Le Ba Bembe (à coller dans https://script.google.com, avec le compte Gmail DU SITE)
// Paramètres du projet > Propriétés du script : SECRET = le même mot que MAIL_BRIDGE_SECRET sur Render
const SITE_URL = 'https://le-ba-bembe.onrender.com';

const secret = () => PropertiesService.getScriptProperties().getProperty('SECRET');
const answer = data => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);

// Le site demande un envoi : chaque destinataire reçoit son propre message
function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  if (!secret() || data.secret !== secret()) return answer({ success: false, message: 'Refusé' });
  if (data.to.length > MailApp.getRemainingDailyQuota()) return answer({ success: false, message: 'Quota Gmail du jour atteint' });
  data.to.forEach(to => GmailApp.sendEmail(to, data.subject, data.text, { name: 'Le Ba Bembe' }));
  return answer({ success: true });
}

// Toutes les 5 minutes : transmet au site les messages reçus
function checkInbox() {
  const properties = PropertiesService.getScriptProperties();
  const since = Number(properties.getProperty('SINCE')) || Date.now() - 86400000;
  const started = Date.now();
  const me = Session.getEffectiveUser().getEmail().toLowerCase();
  const found = [];
  GmailApp.search('in:inbox after:' + Math.floor(since / 1000 - 600)).forEach(thread => {
    thread.getMessages().forEach(m => {
      const raw = m.getFrom();
      const address = ((raw.match(/<([^>]+)>/) || [])[1] || raw).trim();
      if (m.getDate().getTime() < since - 600000 || address.toLowerCase() === me) return;
      found.push({ id: m.getId(), from: address, fromName: raw.replace(/<[^>]*>/, '').replace(/"/g, '').trim(),
        subject: m.getSubject(), text: m.getPlainBody().slice(0, 20000), date: m.getDate().toISOString() });
    });
  });
  for (let i = 0; i < found.length; i += 20) {
    const response = UrlFetchApp.fetch(SITE_URL + '/api/mail/inbound', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ secret: secret(), messages: found.slice(i, i + 20) })
    });
    if (response.getResponseCode() !== 200) return; // nouvel essai au prochain passage
  }
  properties.setProperty('SINCE', String(started));
}

// À exécuter une seule fois : autorise le script et lance la vérification automatique
function installer() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('checkInbox').timeBased().everyMinutes(5).create();
  checkInbox();
}
