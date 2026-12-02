// Tatap — 8-bit video meetings. https://tatap.schoolprojects.my.id
{
// Refuse to run inside someone else's page (stops tricks that overlay fake buttons on Tatap).
if (window.top !== window.self){ document.body.textContent = 'For your safety, Tatap only works when opened in its own tab.'; throw new Error('framed'); }
// Meeting rooms meet on Supabase Realtime (the "vanoofiahkahi's Project" project). This key is the public,
// browser-safe one; video and sound still go directly between browsers.
const SB_URL = 'https://bacszzkyyomjqsybvxho.supabase.co';
const SB_KEY = 'sb_publishable_Jkl6mf8QzjpsCJ2GYxifJA_fekNmG-j';
const ICE = [
  {urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']},
  {urls: 'stun:stun.cloudflare.com:3478'},
  {urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp'}
];
const $ = s => document.querySelector(s);

// ---------- pixel icons (12×12 grids) ----------
const GRIDS = {
  mic:   ['....####....','...######...','...######...','...######...','...######...','.#.######.#.','.#..####..#.','..#......#..','...######...','.....##.....','.....##.....','...######...'],
  cam:   ['............','............','########....','########..##','########.###','############','############','########.###','########..##','########....','............','............'],
  share: ['############','#..........#','#....##....#','#...####...#','#..######..#','#....##....#','#....##....#','#..........#','############','............','....####....','...######...'],
  mail:  ['............','............','############','##........##','#.#......#.#','#..#....#..#','#...#..#...#','#....##....#','#..........#','############','............','............'],
  phone: ['............','............','............','............','..########..','.##########.','####....####','###......###','###......###','............','............','............'],
  pin:   ['###......###','#..........#','#..........#','............','............','............','............','............','............','#..........#','#..........#','###......###'],
  gear:  ['.....##.....','.##.####.##.','.##########.','..###..###..','.###....###.','####....####','####....####','.###....###.','..###..###..','.##########.','.##.####.##.','.....##.....'],
  chat:  ['............','############','############','##........##','##.######.##','##........##','##.#####..##','##........##','############','############','..###.......','..##........'],
  more:  ['............','............','............','............','............','##...##...##','##...##...##','............','............','............','............','............'],
  flip:  ['............','...#........','..##########','.###########','..##########','...#........','........#...','##########..','###########.','##########..','........#...','............'],
  hand:  ['....#.#.#...','....#.#.#.#.','..#.#.#.#.#.','..#.#.#.#.#.','..#########.','..#########.','#.#########.','##.########.','.##########.','..########..','...######...','...######...'],
  heart: ['............','.###....###.','#####..#####','############','############','############','.##########.','..########..','...######...','....####....','.....##.....','............'],
  star:  ['.....##.....','.....##.....','....####....','....####....','############','.##########.','..########..','...######...','...######...','..###..###..','..##....##..','.#........#.'],
  laugh: ['...######...','..########..','.##########.','###..##..###','###..##..###','############','##........##','###......###','.###....###.','..########..','...######...','............'],
  thumb: ['.....##.....','....###.....','....###.....','...####.....','########....','##########..','##.#######..','##.########.','##.#######..','##.########.','##.#######..','....######..']
};
function svg(rows, slash){
  let r = '';
  rows.forEach((row, y) => { for (let x = 0; x < 12; x++) if (row[x] === '#') r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; });
  if (slash) for (let i = 0; i < 12; i++) r += `<rect x="${i}" y="${i}" width="1" height="1"/><rect x="${Math.min(11, i + 1)}" y="${i}" width="1" height="1"/>`;
  return `<svg class="ico" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">${r}</svg>`;
}
const ICON = { mic: svg(GRIDS.mic), micOff: svg(GRIDS.mic, true), cam: svg(GRIDS.cam), camOff: svg(GRIDS.cam, true),
  share: svg(GRIDS.share), link: svg(GRIDS.mail), leave: svg(GRIDS.phone), pin: svg(GRIDS.pin), gear: svg(GRIDS.gear),
  chat: svg(GRIDS.chat), more: svg(GRIDS.more), flip: svg(GRIDS.flip), hand: svg(GRIDS.hand), react: svg(GRIDS.laugh) };
const REACTS = { heart: '#ff4d6d', star: '#ffc23a', laugh: '#4ce05a', thumb: '#45b8ff' };
const REACT_NAMES = { heart: 'Love', star: 'Star', laugh: 'Haha', thumb: 'Thumbs up' };

// ---------- state ----------
let camTrack = null, micTrack = null, camOn = true, micOn = true;
let screenStream = null, avatarTrack = null, avatarCanvas = null, audioTrack = null, ac = null;
let sb = null, ch = null, myId = '', room = '', myName = '', leaving = false, inCall = false;
let admitted = false, gotSync = false, settled = false, knockT = 0, healT = 0;
const known = new Set();
let sfxOn = true;
try { sfxOn = localStorage.getItem('tatap-sfx') !== 'off'; } catch(e){}
const peers = new Map();     // peerId -> {call, name, tile, stream}
const meters = new Map();
const dcs = new Map();       // peerId -> data connection (chat, reactions, status)
const peerState = new Map(); // peerId -> last status they sent
let isHost = false, roomPass = '', joinPass = '', roomLocked = false, waitingGate = false, checkCustom = false;
let hand = false, recording = false, autoPinId = null, unread = 0, chatOpen = false, lastState = '';
let facing = 'user', camCount = 0;

const toastEl = $('#toast'); let toastT;
function toast(msg){ toastEl.textContent = msg; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2600); }
function safeName(s){ return String(s || '').replace(/\s+/g,' ').trim().slice(0,40) || 'Guest'; }
function cleanCode(s){ const m = String(s).toLowerCase().match(/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])\s*$/); return m ? m[1] : ''; }
function newCode(){
  const a = 'abcdefghjkmnpqrstuvwxyz', out = [];
  while (out.length < 10) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 230 && out.length < 10) out.push(a[b % 23]);   // no bias toward early letters
  const s = out.join(''); return s.slice(0, 3) + '-' + s.slice(3, 7) + '-' + s.slice(7);
}
function link(){ return location.origin + location.pathname + '#' + room; }

// ---------- 8-bit sound effects ----------
function blip(notes){
  if (!sfxOn || !ac) return;
  let t = ac.currentTime + 0.01;
  for (const [f, d] of notes){
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = f;
    g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); t += d * 0.9;
  }
}
const SFX = { join: () => blip([[523,.08],[659,.08],[784,.14]]), leave: () => blip([[659,.08],[523,.08],[392,.16]]), tap: () => blip([[880,.05]]) };

// ---------- pixel sky ----------
const sky = $('#sky'), sx = sky.getContext('2d'); let stars = [];
function sizeSky(){
  sky.width = Math.ceil(innerWidth / 4); sky.height = Math.ceil(innerHeight / 4);
  stars = Array.from({length: Math.round(sky.width * sky.height / 260)}, () => ({x: Math.random() * sky.width | 0, y: Math.random() * sky.height | 0, p: Math.random() * 6, c: ['#fff7e0','#45b8ff','#ffc23a','#a3acdf'][Math.random() * 4 | 0]}));
  drawSky(0);
}
function drawSky(t){
  sx.fillStyle = '#0e1033'; sx.fillRect(0, 0, sky.width, sky.height);
  for (const s of stars){ if (Math.sin(t / 700 + s.p) > -0.3){ sx.fillStyle = s.c; sx.fillRect(s.x, s.y, 1, 1); } }
}
sizeSky(); addEventListener('resize', sizeSky);
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => drawSky(performance.now()), 250);

// ---------- media ----------
const store = { get(k){ try { return localStorage.getItem(k) || ''; } catch(e){ return ''; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };
const VIDEO_C = id => ({width:{ideal:1280}, height:{ideal:720}, ...(id ? {deviceId:{ideal:id}} : {})});
const AUDIO_C = id => ({echoCancellation:true, noiseSuppression:true, ...(id ? {deviceId:{ideal:id}} : {})});
let sinkId = store.get('tatap-spk');
async function getDevices(){
  const v = VIDEO_C(store.get('tatap-cam')), a = AUDIO_C(store.get('tatap-mic'));
  const tries = [{video:v, audio:a}, {audio:a}, {video:v}];
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
  for (const c of tries){ try { return await navigator.mediaDevices.getUserMedia(c); } catch(e){} }
  return null;
}
async function initMedia(){
  const msg = $('#pvMsg');
  if (!window.isSecureContext){ msg.innerHTML = '<span class="warn">CAMERA NEEDS AN HTTPS:// ADDRESS.<br>Open this page from your website, not as a file.</span>'; }
  const s = await getDevices();
  camTrack = s && s.getVideoTracks()[0] || null;
  micTrack = s && s.getAudioTracks()[0] || null;
  if (!camTrack && window.isSecureContext) msg.textContent = micTrack ? 'NO CAMERA FOUND. You can still join with audio.' : 'CAMERA AND MIC BLOCKED. Allow them in your browser settings, or join to watch and listen.';
  else if (camTrack) msg.hidden = true;
  camOn = !!camTrack; micOn = !!micTrack;
  drawAvatar(); refreshVideo(); refreshButtons(); listDevices();
}

// ---------- device pickers ----------
const camSel = $('#camSel'), micSel = $('#micSel'), spkSel = $('#spkSel');
const canSink = 'setSinkId' in HTMLMediaElement.prototype;
function trackId(t){ try { return t ? (t.getSettings().deviceId || '') : ''; } catch(e){ return ''; } }
async function listDevices(){
  let list = [];
  try { list = await navigator.mediaDevices.enumerateDevices(); } catch(e){}
  const fill = (sel, kind, current, fallback) => {
    const devs = list.filter(d => d.kind === kind && d.deviceId);
    sel.innerHTML = '';
    if (!devs.length){ const o = document.createElement('option'); o.textContent = fallback; sel.append(o); sel.disabled = true; return; }
    devs.forEach((d, i) => { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || `${kind === 'videoinput' ? 'Camera' : kind === 'audioinput' ? 'Mic' : 'Speaker'} ${i + 1}`; sel.append(o); });
    sel.disabled = false;
    if (current && devs.some(d => d.deviceId === current)) sel.value = current;
  };
  camCount = list.filter(d => d.kind === 'videoinput').length;
  fill(camSel, 'videoinput', trackId(camTrack), 'No camera found');
  fill(micSel, 'audioinput', trackId(micTrack), 'No mic found');
  $('#spkRow').hidden = !canSink;
  if (canSink) fill(spkSel, 'audiooutput', sinkId || 'default', 'System default');
  refreshButtons();
}
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', listDevices);

function sendersOf(kind){
  const out = [];
  for (const {pc} of peers.values()){
    const tr = pc.getTransceivers().find(x => x.receiver.track && x.receiver.track.kind === kind);
    if (tr && tr.sender) out.push(tr.sender);
  }
  return out;
}
function setCamTrack(t){
  const old = camTrack, had = !!camTrack;
  camTrack = t;
  if (!had) camOn = true;
  camTrack.enabled = camOn;
  $('#pvMsg').hidden = true;
  if (old && old !== t) old.stop();
  refreshVideo(); refreshButtons(); listDevices();
}
function isFront(t){ try { return t.getSettings().facingMode !== 'environment'; } catch(e){ return true; } }
async function switchCam(id){
  let s; try { s = await navigator.mediaDevices.getUserMedia({video: {...VIDEO_C(), deviceId: {exact: id}}}); }
  catch(e){ toast('Couldn’t open that camera'); listDevices(); return; }
  store.set('tatap-cam', id);
  setCamTrack(s.getVideoTracks()[0]); toast('Camera switched');
}
// Phones can usually open only one camera at a time, so stop the current one first.
async function flipCam(){
  const prevId = trackId(camTrack), next = facing === 'environment' ? 'user' : 'environment';
  if (camTrack) camTrack.stop();
  try {
    const s = await navigator.mediaDevices.getUserMedia({video: {...VIDEO_C(), facingMode: {exact: next}}});
    facing = next; setCamTrack(s.getVideoTracks()[0]); SFX.tap(); return;
  } catch(e){}
  try {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const i = cams.findIndex(d => d.deviceId === prevId), nx = cams[(i + 1) % cams.length];
    const s = await navigator.mediaDevices.getUserMedia({video: {...VIDEO_C(), deviceId: {exact: nx.deviceId}}});
    const t = s.getVideoTracks()[0]; facing = isFront(t) ? 'user' : 'environment'; setCamTrack(t); SFX.tap();
  } catch(e){
    toast('Couldn’t switch camera');
    try { const s = await navigator.mediaDevices.getUserMedia({video: VIDEO_C(prevId)}); setCamTrack(s.getVideoTracks()[0]); } catch(_){}
  }
}
async function switchMic(id){
  let s; try { s = await navigator.mediaDevices.getUserMedia({audio: {...AUDIO_C(), deviceId: {exact: id}}}); }
  catch(e){ toast('Couldn’t open that mic'); listDevices(); return; }
  const old = micTrack, had = !!micTrack;
  micTrack = s.getAudioTracks()[0];
  if (!had) micOn = true;
  micTrack.enabled = micOn;
  if (inCall){
    audioTrack = micTrack;
    for (const sd of sendersOf('audio')) sd.replaceTrack(micTrack).catch(() => {});
    const self = $('#self'); if (self) meter(new MediaStream([micTrack]), self);
    if (recording) recAddAudio('self', new MediaStream([micTrack]), true);
  }
  if (old) old.stop();
  store.set('tatap-mic', id);
  refreshButtons(); toast('Mic switched');
}
function applySink(v){ if (canSink && sinkId) v.setSinkId(sinkId).catch(() => {}); }
function switchSpeaker(id){
  sinkId = id; store.set('tatap-spk', id);
  document.querySelectorAll('.tile:not(#self) video').forEach(applySink);
  toast('Speaker switched');
}
camSel.onchange = () => switchCam(camSel.value);
micSel.onchange = () => switchMic(micSel.value);
spkSel.onchange = () => switchSpeaker(spkSel.value);

function openSettings(){ $('#devSlot').append($('#devs')); listDevices(); $('#devModal').hidden = false; SFX.tap(); $('#devDone').focus(); }
function closeSettings(){ $('#devModal').hidden = true; }
function initials(n){ return safeName(n).split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase(); }
const FACE = ['...####...','.##oooo##.','.#oooooo#.','#oo#oo#oo#','#oooooooo#','#o#oooo#o#','#oo####oo#','.#oooooo#.','.##oooo##.','...####...'];
function drawAvatar(){
  if (!avatarCanvas){
    avatarCanvas = document.createElement('canvas'); avatarCanvas.width = 640; avatarCanvas.height = 360;
    avatarTrack = avatarCanvas.captureStream(5).getVideoTracks()[0];
    setInterval(drawAvatar, 1000);  // keep frames flowing
  }
  const x = avatarCanvas.getContext('2d'), n = safeName($('#name').value || myName);
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 4;
  const col = ['#4ce05a','#45b8ff','#ffc23a','#ff6fae'][h];
  x.fillStyle = '#203278'; x.fillRect(0, 0, 640, 360);
  x.fillStyle = '#2a3f94'; x.fillRect(0, 0, 640, 16);
  const S = 16, ox = 320 - 5 * S, oy = 60;
  FACE.forEach((row, y) => [...row].forEach((c, i) => { if (c === '.') return; x.fillStyle = c === 'o' ? col : '#070820'; x.fillRect(ox + i * S, oy + y * S, S, S); }));
  x.fillStyle = '#070820'; x.font = '28px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(initials(n), 324, 290);
  x.fillStyle = '#fff7e0'; x.fillText(initials(n), 320, 286);
}
function silentTrack(){
  try { ac = ac || new AudioContext(); return ac.createMediaStreamDestination().stream.getAudioTracks()[0]; } catch(e){ return null; }
}
function outVideo(){ return screenStream ? screenStream.getVideoTracks()[0] : (camOn && camTrack) ? camTrack : avatarTrack; }
function outStream(){ return new MediaStream([audioTrack, outVideo()].filter(Boolean)); }
function selfVideoStream(){ return new MediaStream([outVideo()].filter(Boolean)); }

function refreshVideo(){
  const pv = $('#pv'), mirror = !screenStream && camOn && !!camTrack && isFront(camTrack);
  pv.srcObject = selfVideoStream(); pv.classList.toggle('mirror', mirror);
  const sv = document.querySelector('#self video');
  if (sv){ sv.srcObject = selfVideoStream(); sv.classList.toggle('mirror', mirror); }
  const t = outVideo();
  for (const {pc} of peers.values()){
    const tr = pc.getTransceivers().find(x => x.receiver.track && x.receiver.track.kind === 'video');
    if (tr && tr.sender && t) tr.sender.replaceTrack(t).catch(() => {});
  }
}
function setMic(on){ micOn = on && !!micTrack; if (micTrack) micTrack.enabled = micOn; SFX.tap(); refreshButtons(); }
function setCam(on){ camOn = on && !!camTrack; if (camTrack) camTrack.enabled = camOn; SFX.tap(); refreshVideo(); refreshButtons(); }
async function toggleScreen(){
  if (screenStream) return stopScreen();
  try { screenStream = await navigator.mediaDevices.getDisplayMedia({video:true, audio:false}); }
  catch(e){ return; }
  screenStream.getVideoTracks()[0].addEventListener('ended', stopScreen);
  refreshVideo(); refreshButtons(); SFX.join(); toast('You are sharing your screen');
}
function stopScreen(){
  if (!screenStream) return;
  screenStream.getTracks().forEach(t => t.stop()); screenStream = null;
  refreshVideo(); refreshButtons();
}
function refreshButtons(){
  const setB = (el, on, onI, offI, onL, offL, has) => {
    el.innerHTML = on ? onI : offI; el.classList.toggle('off', !on); el.disabled = !has;
    el.setAttribute('aria-label', has ? (on ? onL : offL) : 'Not available'); el.title = el.getAttribute('aria-label');
  };
  setB($('#pvMic'), micOn, ICON.mic, ICON.micOff, 'Turn microphone off', 'Turn microphone on', !!micTrack);
  setB($('#pvCam'), camOn, ICON.cam, ICON.camOff, 'Turn camera off', 'Turn camera on', !!camTrack);
  setB($('#micBtn'), micOn, ICON.mic, ICON.micOff, 'Mute microphone', 'Unmute microphone', !!micTrack);
  setB($('#camBtn'), camOn, ICON.cam, ICON.camOff, 'Turn camera off', 'Turn camera on', !!camTrack);
  const sb = $('#shareBtn'); sb.innerHTML = ICON.share; sb.classList.toggle('active', !!screenStream);
  sb.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  sb.setAttribute('aria-label', screenStream ? 'Stop sharing' : 'Share screen'); sb.title = sb.getAttribute('aria-label');
  const lbl = (el, icon, text) => { el.querySelector('svg') ? el.querySelector('svg').outerHTML = icon : el.insertAdjacentHTML('afterbegin', icon); el.title = text; el.setAttribute('aria-label', text); };
  lbl($('#flipBtn'), ICON.flip, 'Flip camera');
  $('#flipBtn').hidden = !(matchMedia('(pointer: coarse)').matches && camCount > 1);
  lbl($('#reactBtn'), ICON.react, 'Reactions and raise hand');
  lbl($('#chatBtn'), ICON.chat, 'Chat');
  lbl($('#moreBtn'), ICON.more, 'More options');
  lbl($('#leaveBtn'), ICON.leave, 'Leave meeting');
  $('#reactBtn').classList.toggle('active', hand);
  $('#chatBtn').classList.toggle('active', chatOpen);
  $('#sfxBtn').textContent = sfxOn ? 'SFX ON' : 'SFX OFF';
  const self = $('#self');
  if (self){ self.querySelector('.muted').hidden = micOn; self.querySelector('.hand').hidden = !hand; }
  $('#handBtn').textContent = hand ? '✋ Lower hand' : '✋ Raise hand';
  $('#handBtn').classList.toggle('on', hand);
  $('#miRec').textContent = recording ? 'Stop recording (saves the file)' : 'Start recording';
  $('#miRec').hidden = !window.MediaRecorder;
  $('#miLock').hidden = !isHost;
  $('#miLock').textContent = roomLocked ? 'Unlock room' : 'Lock room (no new people)';
  updateChips();
  sendState();
}
function updateChips(){
  const anyRec = recording || [...peers.keys()].some(id => (peerState.get(id) || {}).rec);
  $('#recChip').hidden = !anyRec;
  $('#lockChip').hidden = !roomLocked;
}

// ---------- tiles ----------
function makeTile(id, name, isSelf){
  const t = document.createElement('div'); t.className = 'tile'; if (isSelf) t.id = 'self';
  t.innerHTML = `<video autoplay playsinline${isSelf ? ' muted' : ''}></video><div class="wait">CONNECTING…</div><div class="fx"></div><span class="tag"></span><span class="hand" hidden title="Hand raised">${ICON.hand}</span><span class="muted" hidden title="Muted">${ICON.micOff}</span><button class="pinb" aria-label="Spotlight" title="Spotlight">${ICON.pin}</button>`;
  t.querySelector('.tag').textContent = isSelf ? safeName(myName) + ' (you)' : safeName(name);
  if (isSelf) t.querySelector('.wait').remove();
  t.querySelector('.pinb').onclick = () => togglePin(t);
  $('#grid').append(t); layout(); return t;
}
function togglePin(t, auto){
  const spot = $('#spot'), grid = $('#grid'), cur = spot.firstElementChild;
  if (cur){ cur.classList.remove('pin'); grid.prepend(cur); }
  if (cur !== t){ t.classList.add('pin'); spot.append(t); }
  if (!auto){ autoPinId = null; SFX.tap(); }
  layout();
}
function layout(){
  const grid = $('#grid'), pinned = !!$('#spot').firstElementChild;
  grid.classList.toggle('strip', pinned);
  const n = grid.children.length, narrow = innerWidth < 600;
  const cols = narrow ? (n <= 2 ? 1 : 2) : (n <= 1 ? 1 : n <= 4 ? 2 : 3);
  grid.style.setProperty('--cols', cols); grid.style.setProperty('--rows', Math.ceil(n / cols) || 1);
  const total = peers.size + 1;
  $('#countLbl').textContent = total + (total === 1 ? ' PLAYER' : ' PLAYERS');
}
addEventListener('resize', layout);

function meter(stream, tile){
  if (!ac || !stream.getAudioTracks().length) return;
  try { const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = 512; src.connect(an); meters.set(tile, {an, buf: new Uint8Array(512)}); } catch(e){}
}
setInterval(() => {
  for (const [tile, m] of meters){
    if (!tile.isConnected){ meters.delete(tile); continue; }
    m.an.getByteTimeDomainData(m.buf); let s = 0; for (const v of m.buf){ const x = (v - 128) / 128; s += x * x; }
    tile.classList.toggle('talk', Math.sqrt(s / m.buf.length) > 0.045);
  }
}, 200);

// ---------- calls (full mesh, plain WebRTC) ----------
// At most 40 chat/status messages per person every 5 seconds; floods are dropped.
const rates = new Map();
function rateOk(id){ const now = Date.now(); let b = rates.get(id); if (!b || now - b.t > 5000){ b = {t: now, n: 0}; rates.set(id, b); } return ++b.n <= 40; }
// Every pair of people gets one direct connection. The person with the smaller id starts it;
// offers and answers travel over the room's Supabase channel with their network details included.
function newPeer(id, name){
  const pc = new RTCPeerConnection({iceServers: ICE});
  const tile = makeTile(id, name, false), v = tile.querySelector('video');
  const p = {pc, name: safeName(name), tile, stream: null, dc: null, started: Date.now()};
  peers.set(id, p);
  applySink(v);
  pc.ontrack = e => {
    const st = e.streams[0] || p.stream || new MediaStream();
    if (!e.streams[0] && !st.getTracks().includes(e.track)) st.addTrack(e.track);
    if (p.stream === st && v.srcObject === st) return;
    p.stream = st; v.srcObject = st; v.play().catch(() => {});
    const w = tile.querySelector('.wait'); if (w) w.remove();
    setTimeout(() => { if (p.stream === st){ meter(st, tile); if (recording) recAddAudio(id, st, true); } }, 300);
  };
  let t;
  pc.onconnectionstatechange = () => {
    const st = pc.connectionState;
    clearTimeout(t);
    if (peers.get(id) !== p) return;
    if (st === 'failed') removePeer(id, true);
    else if (st === 'disconnected') t = setTimeout(() => { if (peers.get(id) === p) removePeer(id, true); }, 6000);
  };
  // a chat/status line that both sides open with the same number, so nobody has to "offer" it
  const dc = pc.createDataChannel('tatap', {negotiated: true, id: 0});
  p.dc = dc;
  dc.onopen = () => { if (peers.get(id) !== p) return; dcs.set(id, dc); try { dc.send(JSON.stringify(myState())); } catch(e){} };
  dc.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 4000 || !rateOk(id)) return; let d; try { d = JSON.parse(e.data); } catch(_){ return; } onData(id, d); };
  dc.onclose = () => { if (dcs.get(id) === dc) dcs.delete(id); };
  applyState(id);
  layout(); updateChips();
  return p;
}
function addLocalTracks(pc){
  const s = new MediaStream([audioTrack, outVideo()].filter(Boolean));
  for (const t of s.getTracks()) pc.addTrack(t, s);
  if (!audioTrack) pc.addTransceiver('audio', {direction: 'recvonly'});
}
function iceDone(pc){
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(r => {
    const t = setTimeout(r, 2500);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete'){ clearTimeout(t); r(); } });
  });
}
async function connectTo(id, name){
  if (leaving || !admitted || peers.has(id) || id === myId) return;
  const p = newPeer(id, name);
  try {
    addLocalTracks(p.pc);
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await iceDone(p.pc);
    if (peers.get(id) !== p) return;
    bus({t: 'signal', from: myId, to: id, name: myName, sdp: p.pc.localDescription.toJSON()});
  } catch(e){ if (peers.get(id) === p) removePeer(id, true); }
}
async function onSignal(from, name, sdp){
  if (!admitted || leaving || !sdp || typeof sdp.type !== 'string' || typeof sdp.sdp !== 'string' || sdp.sdp.length > 30000) return;
  if (sdp.type === 'offer' && !(from < myId)) return;   // offers only come from the person with the smaller id
  if (sdp.type === 'offer'){
    if (peers.has(from)) removePeer(from, true);   // they started over: start fresh too
    const p = newPeer(from, name);
    try {
      await p.pc.setRemoteDescription({type: 'offer', sdp: sdp.sdp});
      addLocalTracks(p.pc);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await iceDone(p.pc);
      if (peers.get(from) !== p) return;
      bus({t: 'signal', from: myId, to: from, name: myName, sdp: p.pc.localDescription.toJSON()});
    } catch(e){ if (peers.get(from) === p) removePeer(from, true); }
  } else if (sdp.type === 'answer'){
    const p = peers.get(from);
    if (p && p.pc.signalingState === 'have-local-offer') p.pc.setRemoteDescription({type: 'answer', sdp: sdp.sdp}).catch(() => removePeer(from, true));
  }
}
// Quiet removal is for reconnects; the normal one also says that the person left.
function removePeer(id, quiet){
  const p = peers.get(id); if (!p) return;
  const st = peerState.get(id) || {};
  peers.delete(id);
  if (!quiet) peerState.delete(id);
  try { p.pc.close(); } catch(e){}
  if (dcs.get(id) === p.dc) dcs.delete(id);
  recRemoveAudio(id);
  if (autoPinId === id) autoPinId = null;
  if (p.tile.classList.contains('pin')) $('#grid').append(p.tile);
  p.tile.remove(); layout();
  if (!quiet && st.host && roomLocked){ roomLocked = false; if (!leaving) addSys('The host left, so the room is unlocked.'); }
  updateChips();
  if (!quiet && !leaving){ toast(p.name + ' left'); SFX.leave(); addSys(p.name + ' left'); }
}

// ---------- data link: status, chat, reactions ----------
function broadcast(msg){ const j = JSON.stringify(msg); for (const c of dcs.values()) if (c.readyState === 'open') try { c.send(j); } catch(e){} }
function myState(){ return {t: 'state', name: myName, mic: micOn, cam: camOn && !!camTrack, screen: !!screenStream, hand, host: isHost, lock: isHost ? roomLocked : undefined, rec: recording}; }
function sendState(){
  if (!inCall) return;
  const s = myState(), j = JSON.stringify(s);
  if (j === lastState) return;
  lastState = j; broadcast(s);
}
function peerName(id){ const p = peers.get(id); return p ? p.name : safeName((peerState.get(id) || {}).name); }
function onData(id, d){
  if (!d || typeof d !== 'object' || leaving) return;
  if (d.t === 'state'){
    const prev = peerState.get(id) || {};
    const s = {name: safeName(d.name), mic: d.mic !== false, cam: !!d.cam, screen: !!d.screen, hand: !!d.hand, host: !!d.host, lock: d.lock === true, rec: !!d.rec};
    peerState.set(id, s);
    if (s.hand && !prev.hand){ toast(s.name + ' raised a hand'); blip([[784,.07],[1047,.12]]); addSys(s.name + ' raised a hand'); }
    if (s.rec !== !!prev.rec && (s.rec || prev.name)) addSys(s.name + (s.rec ? ' started recording' : ' stopped recording'));
    if (s.rec && !prev.rec) toast(s.name + ' is recording this meeting');
    if (s.host && 'lock' in prev && s.lock !== prev.lock) addSys('The host ' + (s.lock ? 'locked' : 'unlocked') + ' the room');
    if (s.host) roomLocked = s.lock;
    applyState(id); updateChips();
    return;
  }
  if (d.t === 'chat' && typeof d.text === 'string' && d.text.trim()){ addMsg(peerName(id), d.text.slice(0, 500), false); return; }
  if (d.t === 'react' && Object.prototype.hasOwnProperty.call(REACTS, d.e)){ const p = peers.get(id); if (p) floatReact(p.tile, d.e); return; }
}
function applyState(id){
  const s = peerState.get(id), p = peers.get(id); if (!s || !p) return;
  const t = p.tile;
  t.querySelector('.muted').hidden = s.mic;
  t.querySelector('.hand').hidden = !s.hand;
  if (s.name && s.name !== p.name){ p.name = s.name; t.querySelector('.tag').textContent = s.name; }
  // A shared screen opens large for everyone, unless they already picked someone to spotlight.
  if (s.screen && !$('#spot').firstElementChild){ togglePin(t, true); autoPinId = id; }
  if (!s.screen && autoPinId === id && t.classList.contains('pin')){ togglePin(t, true); autoPinId = null; }
}

// ---------- chat ----------
function linkify(el, text){
  const re = /https?:\/\/[^\s<>"']+/g; let i = 0, m;
  while ((m = re.exec(text))){
    el.append(text.slice(i, m.index));
    const a = document.createElement('a'); a.href = m[0]; a.textContent = m[0]; a.target = '_blank'; a.rel = 'noopener noreferrer';
    el.append(a); i = m.index + m[0].length;
  }
  el.append(text.slice(i));
}
function pushMsg(node){
  const box = $('#msgs'), e = $('#msgEmpty'); if (e) e.remove();
  const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.append(node); if (atEnd) box.scrollTop = box.scrollHeight;
}
function addMsg(name, text, mine){
  const m = document.createElement('div'); m.className = 'msg' + (mine ? ' me' : '');
  const b = document.createElement('b'); b.textContent = mine ? 'You' : name; m.append(b);
  linkify(m, text); pushMsg(m);
  if (mine) $('#msgs').scrollTop = $('#msgs').scrollHeight;
  if (!mine && !chatOpen){ unread++; updUnread(); showChatNote(name, text); blip([[660,.05],[880,.06]]); }
}
// A message card in the corner of the meeting: tap it to open the chat, × to dismiss.
// It stays 6 seconds (longer while the mouse is over it); at most 3 show at once.
function showChatNote(name, text){
  const box = $('#notes');
  const c = document.createElement('div'); c.className = 'ncard'; c.setAttribute('role', 'button'); c.tabIndex = 0;
  c.innerHTML = `<span class="who">${ICON.chat}<span></span></span><span class="txt"></span><span class="reply">${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} to reply</span><button class="nx" aria-label="Dismiss">×</button><span class="bar-t"></span>`;
  c.querySelector('.who span').textContent = name;
  c.querySelector('.txt').textContent = text;
  c.setAttribute('aria-label', 'Message from ' + name + ': ' + text);
  const close = () => { if (!c.isConnected || c.classList.contains('out')) return; c.classList.add('out'); setTimeout(() => c.remove(), 220); };
  let t = setTimeout(close, 6000);
  if (matchMedia('(hover: hover)').matches){
    c.addEventListener('mouseenter', () => clearTimeout(t));
    c.addEventListener('mouseleave', () => { clearTimeout(t); t = setTimeout(close, 2500); });
  }
  c.querySelector('.nx').addEventListener('click', e => { e.stopPropagation(); close(); });
  c.addEventListener('click', () => setChat(true));
  c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); setChat(true); } });
  box.append(c);
  while (box.children.length > 3) box.firstElementChild.remove();
}
function clearNotes(){ $('#notes').innerHTML = ''; }
function addSys(text){ const m = document.createElement('div'); m.className = 'msg sys'; m.textContent = '» ' + text; pushMsg(m); }
const BASE_TITLE = document.title;
function updUnread(){
  const u = $('#unread'); u.hidden = !unread; u.textContent = unread > 9 ? '9+' : String(unread);
  document.title = unread ? '(' + (unread > 9 ? '9+' : unread) + ') ' + BASE_TITLE : BASE_TITLE;
}
function setChat(open){
  chatOpen = open; $('#chat').hidden = !open; $('#call').classList.toggle('chat-open', open);
  if (open){ unread = 0; updUnread(); clearNotes(); closePops(); $('#msgs').scrollTop = $('#msgs').scrollHeight; if (!matchMedia('(pointer: coarse)').matches) $('#chatIn').focus(); }
  refreshButtons(); layout();
}
function sendChat(e){
  e.preventDefault();
  const inp = $('#chatIn'), text = inp.value.trim().slice(0, 500); if (!text) return;
  broadcast({t: 'chat', text}); addMsg(myName, text, true); inp.value = '';
}

// ---------- reactions and raise hand ----------
function floatReact(tile, e){
  const fx = tile.querySelector('.fx'); if (!fx) return;
  const s = document.createElement('span'); s.className = 'floater';
  s.style.left = (8 + Math.random() * 70) + '%'; s.style.color = REACTS[e];
  s.innerHTML = svg(GRIDS[e]); fx.append(s);
  setTimeout(() => s.remove(), 2300);
  blip([[988,.05],[1319,.08]]);
}
function sendReact(e){ broadcast({t: 'react', e}); const self = $('#self'); if (self) floatReact(self, e); closePops(); }
function toggleHand(){ hand = !hand; if (hand) blip([[784,.07],[1047,.12]]); refreshButtons(); closePops(); }
$('#reactBtns').innerHTML = Object.keys(REACTS).map(k => `<button class="rb" data-e="${k}" role="menuitem" aria-label="${REACT_NAMES[k]}" title="${REACT_NAMES[k]}">${svg(GRIDS[k])}</button>`).join('');
document.querySelectorAll('#reactBtns .rb').forEach(b => { b.style.color = REACTS[b.dataset.e]; });
$('#reactBtns').addEventListener('click', ev => { const b = ev.target.closest('.rb'); if (b) sendReact(b.dataset.e); });

// ---------- popovers ----------
function closePops(){ $('#reactPop').hidden = true; $('#morePop').hidden = true; }
function togglePop(id){ const el = $(id), was = el.hidden; closePops(); el.hidden = !was; if (was) SFX.tap(); }
document.addEventListener('click', ev => {
  if (ev.target.closest('.pop, #reactBtn, #moreBtn')) return;
  closePops();
});

// ---------- room lock ----------
function toggleLock(){
  if (!isHost) return;
  roomLocked = !roomLocked;
  addSys(roomLocked ? 'You locked the room. New people can’t join until you unlock it.' : 'You unlocked the room.');
  toast(roomLocked ? 'Room locked' : 'Room unlocked'); SFX.tap();
  refreshButtons(); closePops();
}
function showGate(r){
  waitingGate = true;
  const locked = r === 'locked';
  $('#gateTitle').textContent = locked ? 'ROOM LOCKED' : 'PASSCODE';
  $('#gateMsg').textContent = locked ? 'The host locked this room. Ask them to unlock it, then try again.' : r === 'wrong' ? 'That passcode didn’t work. Check it with the host and try again.' : 'This room is protected. Enter the passcode from the host.';
  $('#gatePass').hidden = $('#gatePassLbl').hidden = locked;
  $('#gateGo').textContent = locked ? 'Try again' : 'Join';
  $('#gate').hidden = false;
  if (!locked){ $('#gatePass').value = ''; $('#gatePass').focus(); }
}
async function gateSubmit(e){
  e.preventDefault();
  if (!$('#gatePass').hidden) joinPass = $('#gatePass').value.trim().slice(0, 64);
  $('#gate').hidden = true;
  waitingGate = false;
  toast('Checking…');
  await setKey(room, joinPass);
  await onPresence();
  decideEntry();
}

// ---------- recording (everything stays on this computer) ----------
let rec = null, recChunks = [], recTimer = 0, recDest = null, recCanvas = null, recStart = 0;
const recSources = new Map();
function recAddAudio(key, stream, replace){
  if (!recDest || !stream || !stream.getAudioTracks().length) return;
  if (recSources.has(key)){ if (!replace) return; recRemoveAudio(key); }
  try { const src = ac.createMediaStreamSource(stream); src.connect(recDest); recSources.set(key, src); } catch(e){}
}
function recRemoveAudio(key){ const s = recSources.get(key); if (s){ try { s.disconnect(); } catch(e){} recSources.delete(key); } }
function drawVideo(x, v, dx, dy, dw, dh, contain, mirror){
  x.fillStyle = '#203278'; x.fillRect(dx, dy, dw, dh);
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return;
  const sc = contain ? Math.min(dw / vw, dh / vh) : Math.max(dw / vw, dh / vh);
  const w = vw * sc, h = vh * sc;
  x.save(); x.beginPath(); x.rect(dx, dy, dw, dh); x.clip();
  if (mirror){ x.translate(dx + dw, 0); x.scale(-1, 1); x.drawImage(v, (dw - w) / 2, dy + (dh - h) / 2, w, h); }
  else x.drawImage(v, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
  x.restore();
}
function drawLabel(x, text, dx, dy){
  x.font = '22px VT323, monospace'; x.textBaseline = 'top';
  const w = x.measureText(text).width + 16;
  x.fillStyle = '#070820'; x.fillRect(dx, dy, w, 28);
  x.fillStyle = '#fff7e0'; x.fillText(text, dx + 8, dy + 3);
}
function drawRec(){
  const x = recCanvas.getContext('2d'), W = 1280, H = 720;
  x.fillStyle = '#0e1033'; x.fillRect(0, 0, W, H);
  const pinned = $('#spot .tile'), others = [...document.querySelectorAll('#grid .tile')];
  const put = (t, dx, dy, dw, dh, contain) => {
    const v = t.querySelector('video');
    drawVideo(x, v, dx, dy, dw, dh, contain, v.classList.contains('mirror'));
    drawLabel(x, t.querySelector('.tag').textContent, dx + 8, dy + dh - 36);
  };
  if (pinned){
    put(pinned, 0, 0, W, others.length ? 560 : H, true);
    const n = others.length, w = n ? Math.min(260, (W - 10 * (n + 1)) / n) : 0, h = w * 9 / 16;
    others.forEach((t, i) => put(t, 10 + i * (w + 10), 570 + (140 - h) / 2, w, h));
  } else {
    const n = others.length || 1, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const cw = (W - 10 * (cols + 1)) / cols, ch = (H - 10 * (rows + 1)) / rows;
    others.forEach((t, i) => put(t, 10 + (i % cols) * (cw + 10), 10 + Math.floor(i / cols) * (ch + 10), cw, ch));
  }
  const secs = Math.floor((Date.now() - recStart) / 1000);
  drawLabel(x, '● REC ' + String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0') + '  TATAP', W - 210, 12);
}
function startRec(){
  if (!window.MediaRecorder){ toast('Recording isn’t supported in this browser'); return; }
  try { ac = ac || new AudioContext(); ac.resume(); } catch(e){}
  recCanvas = document.createElement('canvas'); recCanvas.width = 1280; recCanvas.height = 720;
  recDest = ac.createMediaStreamDestination();
  if (audioTrack) recAddAudio('self', new MediaStream([audioTrack]));
  for (const [id, p] of peers) if (p.stream) recAddAudio(id, p.stream);
  recStart = Date.now(); drawRec();
  recTimer = setInterval(drawRec, 40);
  const stream = new MediaStream([...recCanvas.captureStream(25).getVideoTracks(), ...recDest.stream.getAudioTracks()]);
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  try { rec = new MediaRecorder(stream, mime ? {mimeType: mime, videoBitsPerSecond: 2500000} : undefined); }
  catch(e){ toast('Couldn’t start recording'); stopRecCleanup(); return; }
  recChunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
  rec.onstop = saveRec;
  rec.start(1000);
  recording = true; SFX.join(); toast('Recording started. Everyone can see the REC sign.');
  addSys('You started recording');
  refreshButtons();
}
function stopRecCleanup(){
  clearInterval(recTimer); recTimer = 0;
  for (const k of [...recSources.keys()]) recRemoveAudio(k);
  recDest = null; recording = false;
}
function stopRec(){
  if (!rec) return;
  const r = rec; rec = null;
  try { r.stop(); } catch(e){ saveRec.call(r); }
  stopRecCleanup(); addSys('You stopped recording'); refreshButtons();
}
function saveRec(){
  if (!recChunks.length){ toast('Recording was empty'); return; }
  const type = (this && this.mimeType) || recChunks[0].type || 'video/webm';
  const blob = new Blob(recChunks, {type}); recChunks = [];
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `tatap-${room || 'meeting'}-${stamp}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
  toast('Recording saved to your downloads');
}
function toggleRec(){ closePops(); if (recording) stopRec(); else startRec(); }

// ---------- the room on Supabase Realtime, end-to-end encrypted ----------
// The channel name and the encryption key are worked out on each device from the room code (and,
// for the key, the passcode). Supabase and anyone else listening only ever see random-looking text:
// names, who is in the room, knocks and connection offers are all sealed with AES-GCM. The passcode
// is never sent anywhere. Video, sound and chat then go directly between browsers over WebRTC's own
// encryption, and because the offers that set those connections up are sealed and checked, nobody in
// the middle (not even the server) can swap themselves in.
const te = new TextEncoder(), td = new TextDecoder();
let roomKey = null, roomTopic = '', keyFor = '', presBusy = false, presAgain = false;
const seen = new Map();     // message ids already handled, so recorded messages can't be replayed
const roster = new Map();   // presence key -> {c, ok, name, host}; ok = sealed with this room's key
const allowed = new Set();  // people the room has let in; while the room is locked, only they get connected
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u8 => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function pbkdf2(secret, salt, iterations, bits){
  const base = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(salt), iterations}, base, bits));
}
async function topicFor(code){ return 'tatap2:' + hex(await pbkdf2(code, 'tatap/v2/channel', 150000, 128)); }
async function setKey(code, pass){
  const id = code + '\u0000' + pass;
  if (keyFor === id && roomKey) return;
  const bits = await pbkdf2(id, 'tatap/v2/key/' + code, 310000, 256);
  roomKey = await crypto.subtle.importKey('raw', bits, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt']);
  keyFor = id;
  for (const r of roster.values()) r.ok = undefined;   // check everyone again with the new key
}
async function seal(obj){
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData: te.encode(roomTopic)}, roomKey, te.encode(JSON.stringify(obj))));
  return b64(iv) + '.' + b64(ct);
}
async function unseal(s){
  if (typeof s !== 'string' || s.length > 60000 || !roomKey) return null;
  try {
    const i = s.indexOf('.'); if (i < 0) return null;
    const pt = await crypto.subtle.decrypt({name: 'AES-GCM', iv: unb64(s.slice(0, i)), additionalData: te.encode(roomTopic)}, roomKey, unb64(s.slice(i + 1)));
    const d = JSON.parse(td.decode(pt));
    return d && typeof d === 'object' && !Array.isArray(d) ? d : null;
  } catch(e){ return null; }
}
async function bus(msg){
  if (!ch || !roomKey) return;
  const c = ch, body = Object.assign({}, msg, {from: myId, ts: Date.now(), n: hexId()});
  try { const sealed = await seal(body); if (ch === c) await c.send({type: 'broadcast', event: 'm', payload: {c: sealed}}); } catch(e){}
}
async function onBusRaw(payload){
  const d = await unseal(payload && payload.c);
  if (!d || typeof d.from !== 'string' || d.from === myId || leaving) return;
  if (typeof d.ts !== 'number' || Math.abs(Date.now() - d.ts) > 600000 || typeof d.n !== 'string' || seen.has(d.n)) return;
  seen.set(d.n, Date.now());
  if (seen.size > 3000) for (const [k, t] of seen) if (Date.now() - t > 660000) seen.delete(k);
  onBus(d);
}
function members(){ const out = []; for (const [id, r] of roster) if (r.ok && id !== myId) out.push({id, name: r.name, host: r.host}); return out; }
function canTalk(id){ return !roomLocked || allowed.has(id); }
function amGatekeeper(){
  if (isHost) return true;
  const list = members();
  if (list.some(m => m.host)) return false;
  return list.every(m => myId < m.id);
}
async function track(){
  const c = ch; if (!c || !roomKey) return;
  try { const sealed = await seal({id: myId, name: myName, host: isHost}); if (ch === c) await c.track({c: sealed}); } catch(e){}
}
function knock(){
  clearTimeout(knockT);
  if (admitted || leaving || waitingGate || !ch) return;
  bus({t: 'knock'});
  knockT = setTimeout(knock, 3000);
}
function admit(){
  if (admitted) return;
  admitted = true; settled = false; clearTimeout(knockT);
  waitingGate = false; $('#gate').hidden = true;
  roomPass = joinPass;
  track();
  clearInterval(healT); healT = setInterval(heal, 5000);
}
// Only people who know the code and passcode can even send these: a message sealed with any other
// key fails to open and is thrown away.
function onBus(d){
  if (d.t === 'knock'){
    if (!admitted || !amGatekeeper()) return;
    if (roomLocked){ bus({t: 'deny', to: d.from, r: 'locked'}); return; }
    allowed.add(d.from);
    bus({t: 'admit', to: d.from, members: [myId].concat(members().filter(m => canTalk(m.id)).map(m => m.id))});
    return;
  }
  if (d.t === 'admit' && typeof d.to === 'string') allowed.add(d.to);   // everyone notes who was let in
  if (d.to !== myId) return;
  if (d.t === 'admit' && !admitted){
    allowed.add(d.from);
    if (Array.isArray(d.members)) for (const id of d.members.slice(0, 50)) if (typeof id === 'string') allowed.add(id);
    admit(); syncPeers();
  }
  else if (d.t === 'deny' && !admitted){ clearTimeout(knockT); showGate(d.r === 'locked' ? 'locked' : 'pass'); }
  else if (d.t === 'signal' && admitted && canTalk(d.from) && ((roster.get(d.from) || {}).ok || allowed.has(d.from))) onSignal(d.from, safeName(d.name), d.sdp);
}
// Presence lists everyone on the channel; we only count entries sealed with this room's key.
async function onPresence(){
  gotSync = true;
  if (!ch) return;
  if (presBusy){ presAgain = true; return; }
  presBusy = true;
  try {
    do {
      presAgain = false;
      const st = ch ? ch.presenceState() : {}, now = new Set();
      for (const [key, metas] of Object.entries(st)){
        if (key === myId) continue;
        now.add(key);
        const m = metas[metas.length - 1] || {};
        const r = roster.get(key);
        if (r && r.c === m.c && r.ok !== undefined) continue;
        const d = await unseal(m.c);
        roster.set(key, d && d.id === key ? {c: m.c, ok: true, name: safeName(d.name), host: !!d.host} : {c: m.c, ok: false, name: 'Guest', host: false});
      }
      for (const k of [...roster.keys()]) if (!now.has(k)) roster.delete(k);
    } while (presAgain);
  } finally { presBusy = false; }
  syncPeers();
}
function syncPeers(){
  if (!admitted || leaving) return;
  const list = members().filter(m => canTalk(m.id)), ids = new Set(list.map(m => m.id));
  for (const m of list){
    if (!known.has(m.id)){
      known.add(m.id);
      if (settled){ toast(m.name + ' joined'); SFX.join(); addSys(m.name + ' joined'); }
    }
    if (!peers.has(m.id) && myId < m.id) connectTo(m.id, m.name);
  }
  for (const id of [...known]) if (!ids.has(id)){ known.delete(id); if (peers.has(id)) removePeer(id); else peerState.delete(id); }
  settled = true;
}
// Every few seconds: connect to anyone we're missing, and restart connections that got stuck.
function heal(){
  if (!admitted || leaving) return;
  for (const m of members()){
    if (!canTalk(m.id)) continue;
    const p = peers.get(m.id);
    if (!p){ if (myId < m.id) connectTo(m.id, m.name); continue; }
    if (p.pc.connectionState !== 'connected' && Date.now() - p.started > 20000 && myId < m.id){ removePeer(m.id, true); connectTo(m.id, m.name); }
  }
}
async function afterSubscribe(){
  setNet(true);
  if (admitted){ track(); return; }
  for (let i = 0; i < 30 && !gotSync && !leaving; i++) await sleep(100);
  await onPresence();
  if (admitted || leaving) return;
  decideEntry();
}
function decideEntry(){
  if (admitted || leaving) return;
  if (!roster.size){ admit(); syncPeers(); return; }
  // Someone is already meeting under the custom code this host picked: don't walk into their room.
  if (checkCustom){ codeBusy(); return; }
  checkCustom = false;
  // People are here, but their details don't open with our key: the passcode is missing or wrong.
  if (!members().length){ showGate(joinPass ? 'wrong' : 'pass'); return; }
  toast('Asking to join…');
  knock();
}
function setNet(on){ $('#netDot').classList.toggle('on', on); }
function hexId(){ return 'p' + hex(crypto.getRandomValues(new Uint8Array(8))); }
async function openRoom(){
  sb = sb || supabase.createClient(SB_URL, SB_KEY, {realtime: {params: {eventsPerSecond: 20}}});
  myId = hexId(); admitted = false; gotSync = false; settled = false;
  known.clear(); roster.clear(); allowed.clear(); seen.clear();
  roomTopic = await topicFor(room);
  await setKey(room, joinPass);
  if (leaving || !inCall) return;
  ch = sb.channel(roomTopic, {config: {broadcast: {self: false}, presence: {key: myId}}});
  ch.on('broadcast', {event: 'm'}, ({payload}) => { onBusRaw(payload); });
  ch.on('presence', {event: 'sync'}, () => { onPresence(); });
  const mine = ch;
  ch.subscribe(status => {
    if (ch !== mine || leaving) return;
    if (status === 'SUBSCRIBED') afterSubscribe();
    else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT'){ setNet(false); toast('Connection problem, retrying…'); }
    else if (status === 'CLOSED') setNet(false);
  });
}
function closeRoom(){
  clearInterval(healT); clearTimeout(knockT);
  const c = ch; ch = null;
  if (c && sb){ try { c.untrack(); } catch(e){} sb.removeChannel(c).catch(() => {}); }
}

// ---------- join / leave ----------
// Turns "Kelas 7A!" into "kelas-7a": lowercase letters, numbers and single dashes.
function slugCode(s){ return String(s).toLowerCase().trim().replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, ''); }
function updateCodeHint(){
  const raw = $('#customCode').value, c = slugCode(raw), h = $('#codeHint');
  h.hidden = !raw.trim(); h.classList.toggle('bad', c.length < 3);
  if (c.length < 3){ h.textContent = 'Use at least 3 letters or numbers.'; return; }
  h.innerHTML = 'Link: ' + location.host + location.pathname.replace(/index\.html$/, '') + '#<b></b>';
  h.querySelector('b').textContent = c;
}
// Custom codes are easy to guess, so they need a passcode; any passcode must be at least 6 characters.
const MIN_PASS = 6;
function startMeeting(){
  const raw = $('#customCode').value, pass = $('#newPass').value.trim();
  if (pass && pass.length < MIN_PASS){ toast('Passcodes need at least ' + MIN_PASS + ' characters'); $('#newPass').focus(); return; }
  if (!raw.trim()) return join(newCode(), true, false);
  const c = slugCode(raw);
  if (c.length < 3){ toast('Use at least 3 letters or numbers'); $('#customCode').focus(); return; }
  if (!pass){ toast('Custom codes need a passcode (at least ' + MIN_PASS + ' characters)'); $('#newPass').focus(); return; }
  join(c, true, true);
}
function codeBusy(){
  const c = room;
  leave();
  history.replaceState(null, '', location.pathname); showLobbyFor('');
  $('#customCode').value = c; updateCodeHint();
  toast('“' + c + '” is in use right now. Pick another code.');
  $('#customCode').focus(); $('#customCode').select();
}
async function join(code, host, custom){
  room = cleanCode(code); if (!room){ toast('That code doesn’t look right'); return; }
  if (!window.supabase){ toast('Couldn’t load the meeting service. Check your connection.'); return; }
  myName = safeName($('#name').value);
  store.set('tatap-name', myName);
  try { ac = ac || new AudioContext(); ac.resume(); } catch(e){}
  audioTrack = micTrack || audioTrack || silentTrack();
  isHost = !!host; roomPass = host ? $('#newPass').value.trim().slice(0, 64) : ''; joinPass = roomPass;
  checkCustom = !!custom;
  roomLocked = false; hand = false; waitingGate = false; lastState = ''; unread = 0; autoPinId = null;
  leaving = false; inCall = true;
  if (location.hash.slice(1) !== room) history.replaceState(null, '', '#' + room);
  $('#lobby').hidden = true; $('#call').hidden = false; $('#roomLbl').textContent = room.toUpperCase();
  $('#grid').innerHTML = ''; $('#spot').innerHTML = '';
  $('#msgs').innerHTML = '<p class="empty" id="msgEmpty">No messages yet. Say hi!</p>'; updUnread();
  drawAvatar();
  makeTile('self', myName, true);
  refreshVideo(); refreshButtons();
  if (micTrack) meter(new MediaStream([micTrack]), $('#self'));
  addSys('Everything in this meeting is end-to-end encrypted.' + (isHost && roomPass ? ' Share the passcode with your guests separately from the link.' : ''));
  setNet(false); SFX.join();
  openRoom().catch(() => toast('Couldn’t secure the room. Try again.'));
}
function leave(){
  if (!inCall) return;
  stopRec();
  leaving = true; inCall = false;
  stopScreen();
  closeRoom();
  for (const p of peers.values()){ try { p.pc.close(); } catch(e){} }
  peers.clear(); dcs.clear(); peerState.clear(); known.clear(); roster.clear(); allowed.clear(); seen.clear();
  admitted = false; roomPass = joinPass = ''; $('#newPass').value = ''; $('#gatePass').value = '';
  isHost = false; roomLocked = false; waitingGate = false; hand = false; checkCustom = false;
  $('#grid').innerHTML = ''; $('#spot').innerHTML = '';
  closeSettings(); closePops(); setChat(false); clearNotes(); unread = 0; updUnread(); $('#gate').hidden = true;
  document.querySelector('.pv-ctrls').after($('#devs'));
  $('#call').hidden = true; $('#lobby').hidden = false;
  showLobbyFor(room); refreshVideo(); refreshButtons();
  SFX.leave(); toast('You left the meeting');
}
addEventListener('pagehide', () => { if (inCall){ closeRoom(); for (const p of peers.values()) try { p.pc.close(); } catch(e){} } });

async function invite(){
  closePops();
  const url = link();
  try { await navigator.clipboard.writeText(url); toast(roomPass ? 'Link copied. Send the passcode separately.' : 'Invite link copied'); SFX.tap(); }
  catch(e){ toast(url); }
}

// ---------- lobby wiring ----------
function showLobbyFor(code){
  const c = cleanCode(code || '');
  $('#joining').hidden = !c; $('#joinNowRow').hidden = !c; $('#startRow').hidden = !!c; $('#codeArea').hidden = !!c; $('#passArea').hidden = !!c;
  $('#joinCode').textContent = c.toUpperCase();
  $('#title').textContent = c ? 'READY, PLAYER?' : 'PRESS START';
}
$('#name').value = store.get('tatap-name');
$('#name').addEventListener('input', drawAvatar);
$('#startBtn').onclick = startMeeting;
$('#customCode').addEventListener('input', updateCodeHint);
$('#customCode').addEventListener('keydown', e => { if (e.key === 'Enter') startMeeting(); });
$('#joinNow').onclick = () => join(location.hash.slice(1), false);
$('#cancelJoin').onclick = () => { history.replaceState(null, '', location.pathname); showLobbyFor(''); };
$('#codeForm').addEventListener('submit', e => { e.preventDefault(); join($('#code').value, false); });
$('#pvMic').onclick = () => setMic(!micOn);
$('#pvCam').onclick = () => setCam(!camOn);
$('#micBtn').onclick = () => setMic(!micOn);
$('#camBtn').onclick = () => setCam(!camOn);
$('#shareBtn').onclick = toggleScreen;
$('#flipBtn').onclick = flipCam;
$('#reactBtn').onclick = () => togglePop('#reactPop');
$('#handBtn').onclick = toggleHand;
$('#chatBtn').onclick = () => setChat(!chatOpen);
$('#chatClose').onclick = () => setChat(false);
$('#chatForm').addEventListener('submit', sendChat);
$('#moreBtn').onclick = () => togglePop('#morePop');
$('#miInvite').onclick = invite;
$('#miSettings').onclick = () => { closePops(); openSettings(); };
$('#miRec').onclick = toggleRec;
$('#miLock').onclick = toggleLock;
$('#leaveBtn').onclick = leave;
$('#gateForm').addEventListener('submit', gateSubmit);
$('#gateBack').onclick = leave;
$('#devDone').onclick = closeSettings;
$('#devModal').addEventListener('click', e => { if (e.target.id === 'devModal') closeSettings(); });
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#devModal').hidden) closeSettings();
  else if (!$('#reactPop').hidden || !$('#morePop').hidden) closePops();
  else if (chatOpen) setChat(false);
});
$('#sfxBtn').onclick = () => { sfxOn = !sfxOn; store.set('tatap-sfx', sfxOn ? 'on' : 'off'); refreshButtons(); SFX.tap(); };
addEventListener('hashchange', () => { if (!inCall) showLobbyFor(location.hash.slice(1)); });
if (document.fonts && document.fonts.load){ document.fonts.load('28px "Press Start 2P"').then(() => avatarCanvas && drawAvatar()).catch(() => {}); }

showLobbyFor(location.hash.slice(1));
refreshButtons();
initMedia();
}
