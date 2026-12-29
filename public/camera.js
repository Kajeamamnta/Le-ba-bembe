// ============================================================
// 🎥 Filmer une vidéo avec la caméra, puis la publier
// Utilise videoState et $v (videos.js)
// ============================================================
const camera = { stream: null, recorder: null, chunks: [], size: 0, seconds: 0, timer: null, facing: 'user', file: null, url: null };
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

async function openCamera() {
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
    $v('cameraInfo').textContent = 'Appuyez sur le bouton rouge pour filmer';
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
    if (camera.seconds >= videoState.maxSeconds && recorder.state === 'recording') recorder.stop();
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
  $v('videoFile').required = !file;
  $v('videoRecorded').classList.toggle('hidden', !file);
  if (file) {
    $v('videoFile').value = '';
    $v('videoRecordedText').textContent = `✅ Vidéo filmée (${(file.size / 1048576).toFixed(1)} Mo). Appuyez sur « Publier ».`;
  }
}

function useRecording() {
  setRecording(camera.file);
  $v('videoStatus').textContent = '';
  closeCamera();
  $v('videoUploadButton').scrollIntoView({ block: 'center' });
}

function closeCamera(fromHistory) {
  if (!$v('cameraBox').classList.contains('open')) return;
  $v('cameraBox').classList.remove('open');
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
$v('videoFile').addEventListener('change', () => setRecording(null));
