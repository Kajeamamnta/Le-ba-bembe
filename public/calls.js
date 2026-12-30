// ============================================================
// 📞 Appels audio/vidéo + 🎤 messages vocaux
// Utilise socket, apiCall, users, currentUser, esc (index.html)
// ============================================================
const call = { id: null, video: false, pc: null, stream: null, candidates: [], queue: Promise.resolve(), ringer: null, timer: null, attempt: 0 };
let onlineIds = [];
const $c = id => document.getElementById(id);

// ---------- Choisir qui appeler ----------
async function startCall(type, clan) { // clan : seuls ses membres sont proposés
  if (call.stream || call.id) return;
  try { users = (await apiCall('GET', '/api/users')).users.map(withName); } catch {}
  const online = users.filter(u => onlineIds.includes(u.id) && u.id !== currentUser.id && clanKey(u.clan) === clan);
  $c('callPickerTitle').textContent = type === 'video' ? '📹 Appel vidéo' : '📞 Appel audio';
  $c('callPickerList').innerHTML = online.length
    ? online.map(u => `<button class="call-member" data-id="${esc(u.id)}" data-type="${type}"><span class="user-avatar">${esc(u.name.charAt(0).toUpperCase())}</span>${esc(u.name)}<i></i></button>`).join('')
    : '<p>Aucun autre membre de votre clan en ligne pour le moment. La personne doit avoir le site ouvert et être connectée.</p>';
  $c('callPicker').classList.add('open');
}
const closeCallPicker = () => $c('callPicker').classList.remove('open');

// ---------- Écran d'appel ----------
function showCall(name, status, video, incoming) {
  $c('callName').textContent = name;
  $c('callAvatar').textContent = name.charAt(0).toUpperCase();
  $c('callStatus').textContent = status;
  $c('callScreen').className = `open${video ? ' video' : ''}${incoming ? ' incoming' : ''}`;
}
const setStatus = text => { $c('callStatus').textContent = text; };

// Sonnerie : deux bips répétés + vibration
function ring(on) {
  clearInterval(call.ringer?.interval);
  call.ringer?.audio?.close();
  call.ringer = null;
  navigator.vibrate?.(0);
  if (!on) return;
  let audio = null;
  try { audio = new AudioContext(); } catch {}
  const beep = () => {
    navigator.vibrate?.([300, 200, 300]);
    if (!audio) return;
    [0, 0.45].forEach(delay => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      gain.gain.value = 0.12;
      osc.frequency.value = 520;
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + delay);
      osc.stop(audio.currentTime + delay + 0.3);
    });
  };
  beep();
  call.ringer = { audio, interval: setInterval(beep, 2500) };
}

async function getMedia(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Ce navigateur ne permet pas d'utiliser le micro");
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video: video ? { facingMode: 'user' } : false });
  } catch {
    throw new Error(`Autorisez ${video ? 'la caméra et le micro' : 'le micro'} pour ce site`);
  }
}

async function callMember(id, type) {
  closeCallPicker();
  const member = users.find(u => u.id === id);
  if (!member || call.stream || call.id) return;
  const attempt = ++call.attempt;
  call.video = type === 'video';
  showCall(member.name, 'Appel en cours...', call.video, false);
  try {
    const stream = await getMedia(call.video);
    if (attempt !== call.attempt) return stream.getTracks().forEach(t => t.stop());
    attachLocal(stream);
    socket.emit('call:invite', { to: id, video: call.video }, result => {
      if (attempt !== call.attempt) return result.callId && socket.emit('call:end', { callId: result.callId });
      if (result.error) return finishCall(result.error);
      call.id = result.callId;
      setStatus('Ça sonne...');
      ring(true);
    });
  } catch (e) { finishCall(e.message); }
}

function attachLocal(stream) {
  call.stream = stream;
  $c('localVideo').srcObject = stream;
}

async function acceptCall() {
  const callId = call.id;
  if (!callId || call.stream) return;
  ring(false);
  $c('callScreen').classList.remove('incoming');
  setStatus('Connexion...');
  try {
    const stream = await getMedia(call.video);
    if (call.id !== callId) return stream.getTracks().forEach(t => t.stop());
    attachLocal(stream);
    await createPeer();
    socket.emit('call:accept', { callId }, result => { if (result.error) finishCall(result.error); });
  } catch (e) {
    socket.emit('call:end', { callId });
    finishCall(e.message);
  }
}

async function createPeer() {
  const callId = call.id;
  const { iceServers } = await apiCall('GET', '/api/ice');
  if (call.id !== callId) return;
  const pc = call.pc = new RTCPeerConnection({ iceServers });
  call.stream.getTracks().forEach(t => pc.addTrack(t, call.stream));
  pc.onicecandidate = e => e.candidate && socket.emit('call:signal', { callId, candidate: e.candidate });
  pc.ontrack = e => {
    const remote = $c('remoteVideo');
    remote.srcObject = e.streams[0];
    remote.play().catch(() => {});
  };
  pc.onconnectionstatechange = () => {
    if (pc !== call.pc) return;
    if (pc.connectionState === 'connected') startClock();
    if (pc.connectionState === 'disconnected') setStatus('Connexion faible...');
    if (pc.connectionState === 'failed') {
      socket.emit('call:end', { callId });
      finishCall('Connexion impossible sur ce réseau');
    }
  };
}

function startClock() {
  clearInterval(call.timer);
  call.since = call.since || Date.now();
  const tick = () => {
    const s = Math.floor((Date.now() - call.since) / 1000);
    setStatus(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  };
  tick();
  call.timer = setInterval(tick, 1000);
}

async function onSignal({ callId, description, candidate }) {
  if (callId !== call.id || !call.pc) return;
  const pc = call.pc;
  if (description) {
    await pc.setRemoteDescription(description);
    if (description.type === 'offer') {
      await pc.setLocalDescription(await pc.createAnswer());
      socket.emit('call:signal', { callId, description: pc.localDescription });
    }
    for (const c of call.candidates.splice(0)) await pc.addIceCandidate(c);
  } else if (candidate) {
    if (pc.remoteDescription) await pc.addIceCandidate(candidate);
    else call.candidates.push(candidate);
  }
}

function hangUp() {
  if (call.id) socket.emit('call:end', { callId: call.id });
  finishCall('Appel terminé');
}

function finishCall(message) {
  call.attempt++;
  ring(false);
  clearInterval(call.timer);
  call.pc?.close();
  call.stream?.getTracks().forEach(t => t.stop());
  Object.assign(call, { id: null, pc: null, stream: null, candidates: [], since: null, queue: Promise.resolve() });
  $c('localVideo').srcObject = null;
  $c('remoteVideo').srcObject = null;
  $c('callMic').classList.remove('off');
  $c('callCam').classList.remove('off');
  setStatus(message);
  $c('callScreen').classList.remove('incoming');
  const attempt = call.attempt;
  setTimeout(() => { if (attempt === call.attempt) $c('callScreen').className = ''; }, 1800);
}

function toggleTrack(kind, button) {
  const track = call.stream?.getTracks().find(t => t.kind === kind);
  if (!track) return;
  track.enabled = !track.enabled;
  button.classList.toggle('off', !track.enabled);
}

// Appelé par connectChat() après la connexion
function bindCalls(s) {
  s.on('users-online', ids => { onlineIds = ids; });
  s.on('call:incoming', data => {
    if (call.id || call.stream) return;
    call.attempt++;
    call.id = data.callId;
    call.video = data.video;
    closeCallPicker();
    showCall(data.name, data.video ? 'Appel vidéo entrant' : 'Appel audio entrant', data.video, true);
    ring(true);
  });
  s.on('call:accepted', ({ callId }) => {
    if (callId !== call.id) return;
    ring(false);
    setStatus('Connexion...');
    call.queue = call.queue.then(async () => {
      await createPeer();
      await call.pc.setLocalDescription(await call.pc.createOffer());
      s.emit('call:signal', { callId, description: call.pc.localDescription });
    }).catch(() => { s.emit('call:end', { callId }); finishCall('Appel impossible'); });
  });
  s.on('call:signal', data => { call.queue = call.queue.then(() => onSignal(data)).catch(e => console.warn('Appel :', e)); });
  s.on('call:ended', ({ callId, reason }) => { if (callId === call.id) finishCall(reason); });
  s.on('disconnect', () => { if (call.id || call.stream) finishCall('Connexion perdue'); });
}

$c('callPickerList').addEventListener('click', e => {
  const button = e.target.closest('.call-member');
  if (button) callMember(button.dataset.id, button.dataset.type);
});

// ---------- Messages vocaux ----------
const voice = { recorder: null, chunks: [], started: 0, timer: null, send: false, starting: false };

async function startVoice() {
  if (voice.recorder || voice.starting || !socket || call.id || call.stream) return;
  voice.starting = true;
  try {
    if (!window.MediaRecorder) throw new Error("Ce navigateur ne permet pas d'enregistrer");
    const stream = await getMedia(false);
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
    const recorder = voice.recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32000 });
    voice.chunks = [];
    voice.send = false;
    recorder.ondataavailable = e => e.data.size && voice.chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      clearInterval(voice.timer);
      voice.recorder = null;
      $c('voiceBar').classList.add('hidden');
      $c('chatInputBar').classList.remove('hidden');
      if (!voice.send) return;
      const duration = (Date.now() - voice.started) / 1000;
      const where = chatTarget();
      const audio = await new Blob(voice.chunks, { type: recorder.mimeType }).arrayBuffer();
      socket.timeout(30000).emit('send-voice', { ...where, audio, type: recorder.mimeType, duration }, (error, result) => {
        if (error || result?.error) alert('❌ ' + (result?.error || "Message vocal non envoyé"));
      });
    };
    recorder.start();
    voice.started = Date.now();
    const tick = () => {
      const s = Math.floor((Date.now() - voice.started) / 1000);
      $c('voiceTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= 120) stopVoice(true); // 2 minutes maximum
    };
    tick();
    voice.timer = setInterval(tick, 500);
    $c('chatInputBar').classList.add('hidden');
    $c('voiceBar').classList.remove('hidden');
  } catch (e) { alert('❌ ' + e.message); }
  finally { voice.starting = false; }
}

function stopVoice(send) {
  if (voice.recorder?.state !== 'recording') return;
  voice.send = send;
  voice.recorder.stop();
}
