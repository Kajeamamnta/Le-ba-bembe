// ============================================================
// 🎥 Filmer une vidéo avec la caméra, puis la publier
// Utilise videoState et $v (videos.js)
// ============================================================
const camera = { stream: null, recorder: null, chunks: [], size: 0, seconds: 0, timer: null, facing: 'user', file: null, url: null, filter: 'none', mode: '60', delay: 0, wait: null };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const MODES = { '600': '10 min', '60': '60 s', '15': '15 s', photo: 'PHOTO' };
const limit = () => Math.min(Number(camera.mode) || 60, videoState.maxSeconds);
function setMode(mode) {
  camera.mode = mode;
  $v('cameraModes').innerHTML = Object.entries(MODES).map(([k, label]) => `<button type="button" class="${k === mode ? 'on' : ''}" onclick="setMode('${k}')">${label}</button>`).join('');
  $v('cameraInfo').textContent = mode === 'photo' ? 'Appuyez sur le bouton pour prendre la photo' : 'Appuyez sur le bouton rouge pour filmer';
}
function setCameraFilter(id) { camera.filter = id; $v('cameraView').style.filter = id === 'none' ? '' : cssFilter(id); }
function toggleDelay() {
  camera.delay = camera.delay === 0 ? 3 : camera.delay === 3 ? 10 : 0;
  $v('cameraDelay').textContent = camera.delay ? `⏱${camera.delay}` : '⏱';
}
async function toggleTorch() {
  const track = camera.stream?.getVideoTracks()[0];
  if (!track?.getCapabilities?.().torch) return alert("Pas de lampe disponible avec cette caméra (essayez la caméra arrière).");
  camera.torch = !camera.torch;
  await track.applyConstraints({ advanced: [{ torch: camera.torch }] }).catch(() => {});
}
function cancelCountdown() { clearInterval(camera.wait); camera.wait = null; $v('cameraCount').textContent = ''; }

// Bouton principal : compte à rebours éventuel, puis photo ou film
function shoot() {
  if (camera.recorder?.state === 'recording') return camera.recorder.stop();
  if (camera.wait) return cancelCountdown();
  const go = () => (camera.mode === 'photo' ? takePhoto() : toggleRecording());
  if (!camera.delay) return go();
  let left = camera.delay;
  $v('cameraCount').textContent = left;
  camera.wait = setInterval(() => {
    $v('cameraCount').textContent = --left || '';
    if (!left) { cancelCountdown(); go(); }
  }, 1000);
}

async function takePhoto() {
  const view = $v('cameraView');
  if (!camera.stream || !view.videoWidth) return;
  if (pubState.photos.length >= MAX_PHOTOS) return alert('4 photos au maximum par publication.');
  const canvas = Object.assign(document.createElement('canvas'), { width: view.videoWidth, height: view.videoHeight });
  const ctx = canvas.getContext('2d');
  if (camera.facing === 'user') { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(view, 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) return alert('❌ Photo impossible sur ce téléphone');
  const file = new File([blob], 'photo.jpg', { type: 'image/jpeg' });
  const filter = camera.filter;
  closeCamera();
  writePublication();
  pubState.photos.push({ file, preview: URL.createObjectURL(file), edit: { filter } });
  renderPhotoPreview();
  editPhoto(pubState.photos.length - 1); // le filtre choisi est déjà appliqué dans la retouche
}

async function openCamera(mode) {
  setMode(typeof mode === 'string' ? mode : camera.mode === 'photo' ? '60' : camera.mode);
  filterChips($v('cameraFilters'), camera.filter, setCameraFilter);
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return alert("❌ Ce navigateur ne permet pas de filmer ici. Filmez avec votre téléphone puis choisissez le fichier.");
  $v('cameraBox').classList.add('open');
  history.pushState({ camera: true }, ''); // le bouton « retour » du téléphone ferme la caméra
  await startPreview();
}

async function startPreview() {
  stopStream();
  camera.file = null;
  cameraButtons('ready');
  $v('cameraTime').textContent = '0:00';
  $v('cameraInfo').textContent = 'Ouverture de la caméra...';
  $v('cameraRecord').disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: camera.facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
    if (!$v('cameraBox').classList.contains('open')) return stream.getTracks().forEach(t => t.stop()); // fermée entre-temps
    stopStream();
    camera.stream = stream;
    const view = $v('cameraView');
    Object.assign(view, { srcObject: stream, src: '', muted: true, controls: false });
    view.classList.toggle('mirror', camera.facing === 'user');
    await view.play().catch(() => {});
    setMode(camera.mode);
    setCameraFilter(camera.filter);
    camera.torch = false;
    $v('cameraRecord').disabled = false;
  } catch (e) {
    $v('cameraInfo').textContent = e.name === 'NotAllowedError'
      ? "❌ Autorisez la caméra et le micro pour ce site (icône à gauche de l'adresse), puis réessayez."
      : "❌ Caméra ou micro indisponible.";
  }
}

function stopStream() {
  camera.stream?.getTracks().forEach(t => t.stop());
  camera.stream = null;
}

function switchCamera() {
  camera.facing = camera.facing === 'user' ? 'environment' : 'user';
  startPreview();
}

function cameraButtons(state) {
  $v('cameraBox').dataset.state = state; // ready | recording | done
}

function toggleRecording() {
  if (camera.recorder?.state === 'recording') return camera.recorder.stop();
  if (!camera.stream) return;
  const type = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  // Qualité modérée : la vidéo reste légère à envoyer
  const recorder = new MediaRecorder(camera.stream, { ...(type && { mimeType: type }), videoBitsPerSecond: 1000000, audioBitsPerSecond: 96000 });
  Object.assign(camera, { recorder, chunks: [], size: 0, seconds: 0 });
  recorder.ondataavailable = e => {
    camera.chunks.push(e.data);
    camera.size += e.data.size;
    if (camera.size > videoState.maxMb * 1048576 * 0.95 && recorder.state === 'recording') recorder.stop();
  };
  recorder.onstop = finishRecording;
  recorder.start(1000);
  camera.timer = setInterval(() => {
    camera.seconds++;
    $v('cameraTime').textContent = `⏺ ${clock(camera.seconds)}`;
    if (camera.seconds >= limit() && recorder.state === 'recording') recorder.stop();
  }, 1000);
  cameraButtons('recording');
  $v('cameraInfo').textContent = 'Appuyez de nouveau pour arrêter';
}

function finishRecording() {
  clearInterval(camera.timer);
  stopStream();
  if (!$v('cameraBox').classList.contains('open')) return;
  const type = (camera.recorder.mimeType || 'video/webm').split(';')[0];
  camera.file = new File(camera.chunks, `video-${Date.now()}.${type === 'video/mp4' ? 'mp4' : 'webm'}`, { type });
  URL.revokeObjectURL(camera.url);
  camera.url = URL.createObjectURL(camera.file);
  const view = $v('cameraView');
  view.srcObject = null;
  view.classList.remove('mirror');
  Object.assign(view, { src: camera.url, muted: false, controls: true });
  cameraButtons('done');
  $v('cameraInfo').textContent = `${clock(camera.seconds)} • ${(camera.file.size / 1048576).toFixed(1)} Mo`;
}

function saveRecording() {
  const link = Object.assign(document.createElement('a'), { href: camera.url, download: camera.file.name });
  link.click();
}

// La vidéo filmée remplace le fichier à choisir
function setRecording(file) {
  videoState.recording = file;
  showVideoPreview(file);
  $v('videoFile').required = !file;
  $v('videoRecorded').classList.toggle('hidden', !file);
  if (file) {
    $v('videoFile').value = '';
    $v('videoRecordedText').textContent = `✅ Vidéo filmée (${(file.size / 1048576).toFixed(1)} Mo). Appuyez sur « Publier ».`;
  }
}

function useRecording() {
  setRecording(camera.file);
  chooseVideoFilter(camera.filter);
  $v('videoStatus').textContent = '';
  closeCamera();
  $v('videoUploadButton').scrollIntoView({ block: 'center' });
}

function closeCamera(fromHistory) {
  if (!$v('cameraBox').classList.contains('open')) return;
  $v('cameraBox').classList.remove('open');
  cancelCountdown();
  if (camera.recorder?.state === 'recording') camera.recorder.stop();
  clearInterval(camera.timer);
  stopStream();
  $v('cameraView').removeAttribute('src');
  $v('cameraView').srcObject = null;
  if (!fromHistory && history.state?.camera) history.back();
}

window.addEventListener('popstate', () => closeCamera(true));
// Si on quitte l'écran pendant l'enregistrement, on garde ce qui est déjà filmé
document.addEventListener('visibilitychange', () => { if (document.hidden && camera.recorder?.state === 'recording') camera.recorder.stop(); });
// Aperçu de la vidéo à publier, avec le choix du filtre
let previewUrl = null;
function showVideoPreview(file) {
  URL.revokeObjectURL(previewUrl);
  previewUrl = file ? URL.createObjectURL(file) : null;
  $v('videoFx').classList.toggle('hidden', !file);
  $v('videoCancel').classList.toggle('hidden', !file);
  if (file) $v('videoFxView').src = previewUrl;
  else $v('videoFxView').removeAttribute('src');
  chooseVideoFilter('none');
}
function chooseVideoFilter(id) {
  videoState.filter = id;
  $v('videoFxView').dataset.filter = id;
  filterChips($v('videoFilters'), id, chooseVideoFilter);
}
$v('videoFile').addEventListener('change', () => { setRecording(null); showVideoPreview($v('videoFile').files[0]); });
