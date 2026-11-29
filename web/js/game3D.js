import * as THREE from '../vendor/three.module.min.js';
import { CAT_BREEDS } from './catBreeds.js';
import { Cat3D } from './catModel3D.js';
import { buildCozyRoom } from './roomScene3D.js';
import { SoundEngine, Haptics } from './audioHaptics.js';
import { PhotorealLapRenderer, LAP_RIG_CONFIG } from './lapPhotoreal.js';

const appEl = document.getElementById('app');
const canvas3d = document.getElementById('scene-canvas');
const veoRoomVideo = document.getElementById('veo-room-video');
const lapLayerEl = document.getElementById('lap-photoreal-layer');
const lapCanvas = document.getElementById('lap-gl-canvas');
const veoLapVideo = document.getElementById('veo-lap-video');
const lapZoneCanvas = document.getElementById('lap-zone-overlay');
const lapRenderer = new PhotorealLapRenderer(lapCanvas);

// Plug-and-play Veo 3 .mp4 video manifest loader for BOTH Living Room & Photoreal Lap Stages!
let videoManifest = { kkami_room_idle: 'kkami_room_idle.mp4' };
let activeRoomVeoKey = '';
let activeVeoKey = '';
fetch('art/video/manifest.json')
  .then((r) => (r.ok ? r.json() : {}))
  .then((j) => {
    videoManifest = Object.assign({}, videoManifest, j || {});
    if (gameState === 'ROOM_ROAM') setRoomVideo('room_idle');
  })
  .catch(() => {});

function setRoomVideo(slot) {
  if (!veoRoomVideo) return;
  if (!currentBreed || !slot) {
    activeRoomVeoKey = '';
    veoRoomVideo.classList.remove('active');
    try { veoRoomVideo.pause(); } catch (_) {}
    return;
  }
  const vKey = `${currentBreed.id}_${slot}`;
  const file = videoManifest[vKey];
  if (file) {
    if (activeRoomVeoKey !== vKey) {
      activeRoomVeoKey = vKey;
      veoRoomVideo.src = `art/video/${file}`;
    }
    veoRoomVideo.play().catch(() => {});
    veoRoomVideo.classList.add('active');
  } else {
    activeRoomVeoKey = '';
    veoRoomVideo.classList.remove('active');
    try { veoRoomVideo.pause(); } catch (_) {}
  }
}

function setLapVisual(expr) {
  lapRenderer.setExpression(expr);
  if (!currentBreed || !veoLapVideo) return;
  const vKey = `${currentBreed.id}_lap_${expr}`;
  const file = videoManifest[vKey];
  if (file) {
    if (activeVeoKey !== vKey) {
      activeVeoKey = vKey;
      veoLapVideo.src = `art/video/${file}`;
      veoLapVideo.play().catch(() => {});
    }
    veoLapVideo.classList.add('active');
  } else {
    activeVeoKey = '';
    veoLapVideo.classList.remove('active');
  }
}
const menuScreen = document.getElementById('menu-screen');
const catListEl = document.getElementById('cat-list');
const hudTop = document.getElementById('top-hud');
const roomDock = document.getElementById('room-dock');
const lapDock = document.getElementById('lap-dock');
const handEl = document.getElementById('player-hand');
const vfxLayer = document.getElementById('vfx-layer');
const watchVignette = document.getElementById('watch-vignette');
const biteFlash = document.getElementById('bite-flash');
const watchPanel = document.getElementById('watch-panel');
const watchCareFill = document.getElementById('watch-care-fill');
const watchTimeFill = document.getElementById('watch-time-fill');
const speechBubble = document.getElementById('speech-bubble');
const hudCatName = document.getElementById('hud-cat-name');
const moodPill = document.getElementById('mood-pill');
const affectionFill = document.getElementById('affection-fill');
const affectionLabel = document.getElementById('affection-label');

if (window.AndroidBridge) {
  const dl = document.getElementById('apk-dl-link');
  if (dl) dl.style.display = 'none';
}

const Snd = new SoundEngine();

// ================= THREE.JS SCENE SETUP =================
const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f5ebdf');
scene.fog = new THREE.Fog('#f5ebdf', 5.5, 11.5);

const camera = new THREE.PerspectiveCamera(44, 9 / 16, 0.08, 25);
const camPosCur = new THREE.Vector3(0, 1.55, 2.55);
const camLookCur = new THREE.Vector3(0, 0.35, -0.25);
const camPosTarget = camPosCur.clone();
const camLookTarget = camLookCur.clone();

const { lapBlanket, yarnBall, churuGroup } = buildCozyRoom(scene);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function resizeRenderer() {
  const w = Math.max(1, appEl.clientWidth);
  const h = Math.max(1, appEl.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = (w / h < 0.62) ? 56 : 46;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resizeRenderer);
resizeRenderer();

// ================= STORY & GAME STATE =================
/*
 * States:
 *  'MENU'            - Choosing a cat (3D room gently pans behind menu)
 *  'ROOM_ROAM'       - Cat freely walks, sits, grooms, or looks at you in 3D room
 *  'ROOM_CHASE_BALL' - Cat excitedly trots after bouncy 3D yarn ball & bats it!
 *  'ROOM_TREAT'      - Cat trots to front & licks 3D Churu treat!
 *  'APPROACH_LAP'    - Cat perks ears & trots happily toward your sofa/lap!
 *  'JUMP_TO_LAP'     - Smooth parabolic jump onto your cozy quilted lap blanket!
 *  'LAP_PETTING'     - Reclined belly-up on your lap! Rubbing belly/chin/head -> purr + happy eyes!
 *  'LAP_WATCHING'    - Periodically lifts 3D head & glares ("집중해서 제대로 케어해라!")
 *  'LAP_BITING'      - Lunges in 3D with open fangs to nip your hand!
 *  'JUMP_OFF_LAP'    - Hops back down onto living room floor!
 */
let gameState = 'MENU';
let currentBreed = null;
let cat3d = null;

// Room navigation & autonomous AI
const catGoal = new THREE.Vector3(0, 0, -0.2);
let roamSubState = 'walk'; // 'walk' | 'sit' | 'groom' | 'look_player'
let roamTimer = 3.0;
let autoClimbTimer = 22.0; // If left alone long enough with decent mood, cat comes to lap on its own!
let roomOrbitYaw = 0;
let roomOrbitPitch = 0;
let churuHandX = 0;
let churuHandY = 0;

// Jump interpolation
const LAP_REST_POS = new THREE.Vector3(0, 0.52, 1.98);
const jumpStart = new THREE.Vector3();
const jumpEnd = LAP_REST_POS.clone();
let jumpT = 0;
let jumpStartYaw = 0;
let jumpEndYaw = 0;

// Yarn ball physics
const ballVel = new THREE.Vector3(0, 0, 0);
let treatTimer = 0;

// Lap Petting & Care metrics
let isPointerDown = false;
let ptrX = 200, ptrY = 400;
let lastPtrX = 200, lastPtrY = 400;
let handX = 260, handY = 620, handRot = 8;

let strokeEnergy = 0;
let affection = 0.22;
let butlerLevel = 1;
let annoyance = 0;

let nextWatchTimer = 12.5;
let watchRemaining = 0;
let watchCareEarned = 0;
let biteTimer = 0;
let nextParticleAt = 0;
let nextHappyMeowAt = 0;
let shakePower = 0;

// Photorealistic Lap live-rig animation state
let showLapZones = false;
let lapBreathPhase = 0;
let lapRipplePhase = 0;
let lapDragOffX = 0, lapDragOffY = 0;
let lapHeadTiltX = 0, lapHeadTiltY = 0;
let lapTouchUvX = 0.5, lapTouchUvY = 0.5;
let lapBiteUvX = 0.5, lapBiteUvY = 0.5;
let lapWatchZoom = 0;
let lapBiteLunge = 0;
let lapAnnoyHoldTimer = 0;
let lapNextBlinkTimer = 3.2;
let lapBlinkTimer = 0;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.random() * (b - a);

// ================= MENU CARDS =================
CAT_BREEDS.forEach((breed) => {
  const card = document.createElement('div');
  card.className = 'cat-card' + (breed.special ? ' special' : '');
  card.style.setProperty('--accent', breed.accent);
  card.dataset.catId = breed.id;
  card.innerHTML = `
    <div class="cat-avatar-wrap"><img src="${breed.avatar}" alt="${breed.name}"></div>
    <div class="cat-info">
      <div class="cat-badge">${breed.badge}</div>
      <div class="cat-title-row">
        <span class="cat-name">${breed.name}</span>
        <span class="cat-breed">${breed.breed}</span>
      </div>
      <div class="cat-desc">${breed.desc}</div>
    </div>
    <div class="cat-btn-col">
      <button class="cat-go-btn" type="button">🏠 3D 거실</button>
      <button class="cat-lap-btn" type="button">💕 바로 무릎</button>
    </div>
  `;
  card.querySelector('.cat-lap-btn').addEventListener('click', async (ev) => {
    ev.stopPropagation();
    await Snd.unlockAndLoad();
    selectCatAndEnterRoom(breed, true);
  });
  card.addEventListener('click', async () => {
    await Snd.unlockAndLoad();
    selectCatAndEnterRoom(breed, false);
  });
  catListEl.appendChild(card);
});

function selectCatAndEnterRoom(breed, goDirectLap = false) {
  currentBreed = breed;
  Snd.purrPitch = breed.purrPitch;
  Snd.meowPitch = breed.meowPitch;
  Snd.playSfx('trill_select', breed.meowPitch, 0.88);

  if (cat3d) {
    scene.remove(cat3d.root);
  }
  cat3d = new Cat3D(breed);
  cat3d.root.position.set(0.0, 0, -0.25);
  cat3d.root.rotation.y = 0.25;
  scene.add(cat3d.root);

  // Preload ultra-photorealistic lap textures in background so jump-to-lap transition is instant!
  lapRenderer.preloadCat(breed.id);
  lapLayerEl.classList.remove('active');
  if (veoLapVideo) veoLapVideo.classList.remove('active');

  affection = 0.22;
  butlerLevel = 1;
  annoyance = 0;
  strokeEnergy = 0;
  roomOrbitYaw = 0;
  hudCatName.textContent = breed.name;

  menuScreen.classList.add('hidden');
  hudTop.classList.remove('hidden');
  if (goDirectLap) {
    arriveOnLap();
  } else {
    enterRoomRoam(true);
  }
}

function enterRoomRoam(initial = false) {
  gameState = 'ROOM_ROAM';
  Snd.stopPurr();
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  biteFlash.style.opacity = '0';
  handEl.style.opacity = '0';
  churuGroup.visible = false;

  roomDock.classList.remove('hidden');
  lapDock.classList.add('hidden');
  setRoomVideo('room_idle');

  cat3d.setIrisMode('normal');
  cat3d.happyEyeAmount = 0;
  cat3d.angryBrowAmount = 0;
  cat3d.airplaneEars = 0;
  cat3d.mouthOpen = 0;
  cat3d.purrAmount = 0;

  pickNewRoamAction(initial);
  autoClimbTimer = rand(18, 28);
  speechBubble.textContent = pick(currentBreed.roamLines);
  updateHud();
}

function pickNewRoamAction(forceWalk = false) {
  const r = forceWalk ? 0.1 : Math.random();
  if (r < 0.52) {
    roamSubState = 'walk';
    catGoal.set(rand(-0.68, 0.68), 0, rand(-0.95, 0.55));
    roamTimer = rand(3.2, 5.5);
  } else if (r < 0.78) {
    roamSubState = 'sit';
    roamTimer = rand(2.6, 4.2);
  } else {
    roamSubState = 'groom';
    roamTimer = rand(2.8, 4.4);
  }
}

// ================= ROOM ACTIONS (CALL TO LAP / TOSS BALL / CHURU) =================
function callCatToLap() {
  if (!cat3d || gameState === 'JUMP_TO_LAP' || gameState === 'LAP_PETTING' || gameState === 'LAP_WATCHING') return;
  Snd.unlockAndLoad();
  Snd.playSfx('trill_select', currentBreed.meowPitch * 1.04, 0.9);
  churuGroup.visible = false;

  gameState = 'APPROACH_LAP';
  setRoomVideo('room_approach');
  catGoal.set(0, 0, 0.72);
  cat3d.setIrisMode('normal');
  cat3d.angryBrowAmount = 0;
  cat3d.airplaneEars = 0;
  cat3d.mouthOpen = 0;
  speechBubble.textContent = pick(currentBreed.callLines);
  spawnScreenVfx('art/vfx_heart.png', appEl.clientWidth * 0.5, appEl.clientHeight * 0.45);
  updateHud();
}

function tossYarnBall() {
  if (!cat3d || (gameState !== 'ROOM_ROAM' && gameState !== 'ROOM_CHASE_BALL' && gameState !== 'APPROACH_LAP')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('ui_tap', 1.18, 0.8);
  churuGroup.visible = false;

  // 1st-person toss right from player's lower-right hand into the sunny living room!
  const throwX = Math.sin(roomOrbitYaw) * 1.15 + 0.18;
  const throwZ = Math.cos(roomOrbitYaw) * 1.15;
  yarnBall.position.set(throwX, 0.42, throwZ);
  ballVel.set(rand(-0.85, 0.85) - Math.sin(roomOrbitYaw) * 1.1, 1.85, rand(-1.95, -1.25));

  gameState = 'ROOM_CHASE_BALL';
  setRoomVideo('room_ball');
  roamTimer = 6.2;
  speechBubble.textContent = `🧶 털실공을 톡 던졌어요! ${currentBreed.name}가 눈을 반짝이며 달려가요!`;
  updateHud();
}

function feedChuruTreat() {
  if (!cat3d || (gameState !== 'ROOM_ROAM' && gameState !== 'ROOM_CHASE_BALL' && gameState !== 'APPROACH_LAP')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.05, 0.88);

  gameState = 'ROOM_TREAT';
  setRoomVideo('room_churu');
  treatTimer = 4.8;
  churuHandX = 0;
  churuHandY = 0;
  catGoal.set(0, 0, 0.22);
  speechBubble.textContent = `🐟 츄르를 내밀었어요! 화면을 살짝 움직여 ${currentBreed.name}에게 먹여주세요!`;
  updateHud();
}

function startJumpToLap() {
  gameState = 'JUMP_TO_LAP';
  jumpT = 0;
  jumpStart.copy(cat3d.root.position);
  jumpEnd.copy(LAP_REST_POS);
  jumpStartYaw = cat3d.root.rotation.y;
  jumpEndYaw = 0;
  Snd.playSfx('ui_tap', 1.25, 0.65);
}

function arriveOnLap() {
  gameState = 'LAP_PETTING';
  setRoomVideo(null);
  roomDock.classList.add('hidden');
  lapDock.classList.remove('hidden');

  cat3d.root.position.copy(LAP_REST_POS);
  cat3d.root.rotation.set(0, 0, 0);
  cat3d.poseMode = 'lap_belly';
  cat3d.setIrisMode('normal');

  // Activate ultra-photorealistic live-rendered Lap stage (+ Veo 3 video slot)!
  setLapVisual('idle');
  lapWatchZoom = 0;
  lapBiteLunge = 0;
  lapAnnoyHoldTimer = 0;
  lapLayerEl.classList.add('active');
  drawLapZoneHints();

  strokeEnergy = 0.25;
  annoyance = 0;
  nextWatchTimer = rand(currentBreed.watchMin, currentBreed.watchMax);

  handEl.src = 'art/hand_pet.png';
  handEl.style.opacity = '0.62';
  handX = appEl.clientWidth * 0.72;
  handY = appEl.clientHeight * 0.78;

  Snd.playSfx('meow_happy', currentBreed.meowPitch, 0.85);
  speechBubble.textContent = pick(currentBreed.lapArriveLines);
  spawnScreenVfx('art/vfx_heart.png', appEl.clientWidth * 0.5, appEl.clientHeight * 0.42);
  updateHud();
}

function startJumpOffLap(sulking = false) {
  gameState = 'JUMP_OFF_LAP';
  Snd.stopPurr();
  lapLayerEl.classList.remove('active');
  lapLayerEl.style.transform = '';
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  lapDock.classList.add('hidden');
  handEl.style.opacity = '0';

  jumpT = 0;
  jumpStart.copy(cat3d.root.position);
  jumpEnd.set(sulking ? rand(-0.6, 0.6) : 0.15, 0, 0.35);
  jumpStartYaw = cat3d.root.rotation.y;
  jumpEndYaw = Math.PI + rand(-0.4, 0.4);

  cat3d.happyEyeAmount = 0;
  cat3d.angryBrowAmount = sulking ? 0.5 : 0;
  cat3d.airplaneEars = sulking ? 0.4 : 0;
  cat3d.mouthOpen = 0;
  cat3d.purrAmount = 0;

  if (!sulking) {
    speechBubble.textContent = `${currentBreed.name}가 가볍게 바닥으로 폴짝 내려갔어요 🐾`;
  }
  updateHud();
}

function enterLapWatchMode() {
  gameState = 'LAP_WATCHING';
  watchRemaining = currentBreed.watchDur;
  watchCareEarned = 0;
  watchPanel.style.display = 'block';

  setLapVisual('watch');
  lapRenderer.triggerEarTwitch(0);

  Snd.playSfx('watch_alert', 1.0, 0.92);
  Haptics.watchAlert();
  speechBubble.textContent = pick(currentBreed.watchLines);
  updateHud();
}

function triggerLapBite() {
  gameState = 'LAP_BITING';
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  biteTimer = 2.15;
  lapBiteLunge = 1.0;
  shakePower = 18;
  strokeEnergy = 0;
  annoyance = 0;
  affection = Math.max(0.05, affection - 0.10);

  setLapVisual('bite');

  handEl.src = 'art/hand_bitten.png';
  handEl.style.opacity = '1';
  biteFlash.style.opacity = '0.78';

  Snd.stopPurr();
  Snd.playSfx('bite_chomp', currentBreed.meowPitch, 1.0);
  Haptics.biteImpact();
  speechBubble.textContent = pick(currentBreed.biteLines);

  for (let i = 0; i < 4; i++) {
    spawnScreenVfx('art/vfx_anger.png', handX + rand(-40, 40), handY + rand(-35, 35));
  }
  updateHud();
}

// ================= BUTTON BINDINGS =================
document.getElementById('btn-back').addEventListener('click', () => {
  Snd.playSfx('ui_tap', 1.0, 0.65);
  Snd.stopPurr();
  isPointerDown = false;
  gameState = 'MENU';
  setRoomVideo(null);
  if (veoLapVideo) veoLapVideo.classList.remove('active');
  lapLayerEl.classList.remove('active');
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  hudTop.classList.add('hidden');
  roomDock.classList.add('hidden');
  lapDock.classList.add('hidden');
  handEl.style.opacity = '0';
  menuScreen.classList.remove('hidden');
});

document.getElementById('btn-sound').addEventListener('click', (e) => {
  const next = !Snd.enabled;
  Snd.setEnabled(next);
  Haptics.enabled = next;
  e.currentTarget.textContent = next ? '🔊진동' : '🔇무음';
});

document.getElementById('btn-call-lap').addEventListener('click', callCatToLap);
document.getElementById('btn-toss-ball').addEventListener('click', tossYarnBall);
document.getElementById('btn-feed-churu').addEventListener('click', feedChuruTreat);
document.getElementById('btn-put-down').addEventListener('click', () => startJumpOffLap(false));
document.getElementById('btn-lap-zones').addEventListener('click', (e) => {
  showLapZones = !showLapZones;
  lapZoneCanvas.classList.toggle('visible', showLapZones);
  e.currentTarget.classList.toggle('active-hint', showLapZones);
  drawLapZoneHints();
  Snd.playSfx('ui_tap', 1.05, 0.6);
});

function drawLapZoneHints() {
  if (!currentBreed) return;
  const w = Math.max(1, appEl.clientWidth);
  const h = Math.max(1, appEl.clientHeight);
  lapZoneCanvas.width = w;
  lapZoneCanvas.height = h;
  const ctx = lapZoneCanvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  if (!showLapZones) return;

  const cfg = LAP_RIG_CONFIG[currentBreed.id] || LAP_RIG_CONFIG.kkami;
  const { uMin, uMax, vMin, vMax } = lapRenderer.getCoverCrop();
  cfg.zones.forEach((z) => {
    const sx0 = ((z.x - uMin) / (uMax - uMin)) * w;
    const sy0 = ((z.y - vMin) / (vMax - vMin)) * h;
    const sw = (z.w / (uMax - uMin)) * w;
    const sh = (z.h / (vMax - vMin)) * h;
    const bad = (z.type === 'hindpaws' || z.type === 'tail');
    ctx.fillStyle = bad ? 'rgba(255, 68, 68, 0.22)' : 'rgba(102, 242, 158, 0.20)';
    ctx.strokeStyle = bad ? 'rgba(255, 92, 92, 0.85)' : 'rgba(120, 255, 178, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx0, sy0, sw, sh, 16);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 4;
    ctx.fillText(z.label, sx0 + sw * 0.5, sy0 + sh * 0.5 + 5);
  });
}
window.addEventListener('resize', drawLapZoneHints);

// ================= POINTER / 3D RAYCAST INTERACTION =================
function toAppCoords(e) {
  const r = appEl.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function handleStagePointerDown(e) {
  if (gameState === 'MENU') return;
  Snd.unlockAndLoad();
  isPointerDown = true;
  const p = toAppCoords(e);
  ptrX = lastPtrX = p.x;
  ptrY = lastPtrY = p.y;

  // In Room mode, tapping directly on the 3D cat or lap cushion also calls the cat!
  if (gameState === 'ROOM_ROAM' || gameState === 'ROOM_CHASE_BALL') {
    const w = Math.max(1, appEl.clientWidth);
    const h = Math.max(1, appEl.clientHeight);
    ndc.x = (p.x / w) * 2 - 1;
    ndc.y = -(p.y / h) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hitCat = cat3d && raycaster.intersectObjects(cat3d.hitMeshes, false).length > 0;
    const hitLap = raycaster.intersectObject(lapBlanket, false).length > 0;
    if (hitCat || hitLap) {
      callCatToLap();
    }
  }
}
canvas3d.addEventListener('pointerdown', handleStagePointerDown);
lapCanvas.addEventListener('pointerdown', handleStagePointerDown);

window.addEventListener('pointermove', (e) => {
  if (!isPointerDown) return;
  const p = toAppCoords(e);
  const dx = p.x - ptrX;
  const dy = p.y - ptrY;
  ptrX = p.x;
  ptrY = p.y;

  if (gameState === 'ROOM_TREAT') {
    churuHandX = THREE.MathUtils.clamp(churuHandX + dx * 0.0008, -0.10, 0.10);
    churuHandY = THREE.MathUtils.clamp(churuHandY - dy * 0.0008, -0.06, 0.08);
  } else if (gameState === 'ROOM_ROAM' || gameState === 'ROOM_CHASE_BALL') {
    roomOrbitYaw = THREE.MathUtils.clamp(roomOrbitYaw - dx * 0.0055, -0.95, 0.95);
    roomOrbitPitch = THREE.MathUtils.clamp(roomOrbitPitch + dy * 0.003, -0.22, 0.30);
  }
});

window.addEventListener('pointerup', () => { isPointerDown = false; });
window.addEventListener('pointercancel', () => { isPointerDown = false; });

function spawnScreenVfx(imgSrc, x, y) {
  const el = document.createElement('img');
  el.src = imgSrc;
  el.className = 'vfx-item';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  vfxLayer.appendChild(el);
  const vx = rand(-45, 45);
  const vy = rand(-135, -85);
  const start = performance.now();
  const dur = 880;
  function anim(now) {
    const t = (now - start) / dur;
    if (t >= 1) { el.remove(); return; }
    const sc = t < 0.2 ? 0.4 + 0.75 * (t / 0.2) : 1.15 - 0.35 * ((t - 0.2) / 0.8);
    el.style.transform = `translate(${vx * t}px, ${vy * t}px) scale(${sc})`;
    el.style.opacity = `${1 - Math.pow(t, 1.8)}`;
    requestAnimationFrame(anim);
  }
  requestAnimationFrame(anim);
}

function updateHud() {
  if (!currentBreed) return;
  const pct = Math.round(affection * 100);
  affectionFill.style.width = `${pct}%`;
  const ranks = ['Lv.1 초보 집사', 'Lv.2 친해진 집사', 'Lv.3 단골 무릎', 'Lv.MAX 껌딱지 단짝!'];
  const rName = ranks[Math.min(3, butlerLevel - 1)];
  affectionLabel.textContent = `💕 유대감 ${pct}% · ${rName}`;

  if (gameState === 'LAP_WATCHING') {
    moodPill.textContent = '👀 집중 감시!!';
    moodPill.style.background = '#ef6c00';
  } else if (gameState === 'LAP_BITING') {
    moodPill.textContent = '💥 앙! 깨물림!';
    moodPill.style.background = '#e53935';
  } else if (gameState === 'LAP_PETTING' && strokeEnergy > 0.25) {
    moodPill.textContent = '골골송 행복 💕';
    moodPill.style.background = '#f06292';
  } else if (gameState === 'APPROACH_LAP' || gameState === 'JUMP_TO_LAP') {
    moodPill.textContent = '무릎으로 총총 🐾';
    moodPill.style.background = '#42a5f5';
  } else {
    moodPill.textContent = '거실 산책 😺';
    moodPill.style.background = '#4dad78';
  }
}

// Helper to steer cat smoothly on XZ plane toward a goal
function moveCatToward(goal, speed, dt, stopDist = 0.10) {
  const pos = cat3d.root.position;
  const dx = goal.x - pos.x;
  const dz = goal.z - pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= stopDist) return true;

  const targetYaw = Math.atan2(dx, dz);
  let diff = targetYaw - cat3d.root.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  cat3d.root.rotation.y += diff * Math.min(1, dt * 7.5);

  const step = Math.min(dist, speed * dt);
  pos.x += Math.sin(cat3d.root.rotation.y) * step;
  pos.z += Math.cos(cat3d.root.rotation.y) * step;
  return false;
}

// Expose test/debug API for automated verification!
window.__cat3DDebug = {
  callToLap: () => callCatToLap(),
  instantLap: () => { if (cat3d) arriveOnLap(); },
  forceWatch: () => { if (cat3d) { arriveOnLap(); enterLapWatchMode(); } },
  forceBite: () => { if (cat3d) { arriveOnLap(); triggerLapBite(); } },
  tossBall: () => tossYarnBall(),
  getState: () => ({
    state: gameState,
    breed: currentBreed && currentBreed.id,
    affection,
    strokeEnergy,
    catPos: cat3d ? cat3d.root.position.toArray() : null
  })
};

// ================= MAIN 60FPS 3D LOOP =================
let prevNow = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - prevNow) / 1000);
  prevNow = now;

  // Yarn ball physics in room
  if (ballVel.lengthSq() > 0.0004 || yarnBall.position.y > 0.086) {
    ballVel.y -= 6.8 * dt;
    yarnBall.position.addScaledVector(ballVel, dt);
    yarnBall.rotation.x += ballVel.z * dt * 8;
    yarnBall.rotation.z -= ballVel.x * dt * 8;

    if (yarnBall.position.y <= 0.085) {
      yarnBall.position.y = 0.085;
      ballVel.y = Math.abs(ballVel.y) * 0.48;
      if (ballVel.y < 0.25) ballVel.y = 0;
      ballVel.x *= 0.96;
      ballVel.z *= 0.96;
    }
    if (Math.abs(yarnBall.position.x) > 1.75) {
      yarnBall.position.x = Math.sign(yarnBall.position.x) * 1.75;
      ballVel.x *= -0.65;
    }
    if (yarnBall.position.z < -1.85 || yarnBall.position.z > 1.05) {
      yarnBall.position.z = THREE.MathUtils.clamp(yarnBall.position.z, -1.85, 1.05);
      ballVel.z *= -0.65;
    }
  }

  if (gameState === 'MENU') {
    const pan = Math.sin(now * 0.0004) * 0.55;
    camPosTarget.set(pan, 1.45, 2.45);
    camLookTarget.set(0, 0.42, -0.45);
  } else if (cat3d) {
    const w = Math.max(1, appEl.clientWidth);
    const h = Math.max(1, appEl.clientHeight);
    const dxPx = isPointerDown ? (ptrX - lastPtrX) : 0;
    const dyPx = isPointerDown ? (ptrY - lastPtrY) : 0;
    lastPtrX = ptrX;
    lastPtrY = ptrY;

    // ---------- PHASE 1: LIVING ROOM STATES (Nintendogs 1st-Person Eye-Level Cameras!) ----------
    if (gameState === 'ROOM_ROAM') {
      // Natural seated eye-level 1st-person view in the living room, gently tracking the cat
      const camR = 1.72;
      const camY = THREE.MathUtils.clamp(0.74 + roomOrbitPitch * 0.95, 0.42, 1.15);
      const focusX = cat3d.root.position.x * 0.55;
      const focusZ = cat3d.root.position.z * 0.50;
      camPosTarget.set(
        focusX + Math.sin(roomOrbitYaw) * camR,
        camY,
        Math.min(1.42, focusZ + Math.cos(roomOrbitYaw) * camR)
      );
      camLookTarget.set(cat3d.root.position.x * 0.82, 0.30, cat3d.root.position.z * 0.78);

      roamTimer -= dt;
      autoClimbTimer -= dt;

      if (autoClimbTimer <= 0) {
        // Spontaneous Nintendogs moment: Cat decides on its own to come climb onto your lap!!
        callCatToLap();
        speechBubble.textContent = `🐾 ${currentBreed.name}가 집사 무릎이 그리웠는지 스스로 총총 다가와요! 💕`;
      } else if (roamSubState === 'walk') {
        cat3d.poseMode = 'walk';
        cat3d.headLookTarget = null;
        const arrived = moveCatToward(catGoal, 0.58, dt, 0.12);
        if (arrived || roamTimer <= 0) pickNewRoamAction(false);
      } else if (roamSubState === 'sit') {
        cat3d.poseMode = 'sit';
        cat3d.headLookTarget = camera.position;
        if (roamTimer <= 0) pickNewRoamAction(true);
      } else if (roamSubState === 'groom') {
        cat3d.poseMode = 'groom';
        cat3d.headLookTarget = null;
        if (roamTimer <= 0) {
          cat3d.mouthOpen = 0;
          pickNewRoamAction(true);
        }
      }
    } else if (gameState === 'ROOM_CHASE_BALL') {
      // Dynamic low-angle 1st-person action camera tracking both the cat & bouncing yarn ball!
      const midX = (cat3d.root.position.x + yarnBall.position.x) * 0.5;
      const midZ = (cat3d.root.position.z + yarnBall.position.z) * 0.5;
      camPosTarget.set(
        THREE.MathUtils.clamp(midX * 0.55 + Math.sin(roomOrbitYaw) * 1.15, -1.35, 1.35),
        0.58,
        THREE.MathUtils.clamp(midZ + 1.48, 0.45, 1.45)
      );
      camLookTarget.set(midX * 0.85, 0.24, midZ * 0.90);

      cat3d.poseMode = 'trot';
      cat3d.headLookTarget = yarnBall.position;
      roamTimer -= dt;
      const reached = moveCatToward(yarnBall.position, 1.42, dt, 0.24);
      if (reached) {
        // Cat bats the yarn ball playfully back toward you (like Nintendogs fetch!)
        const toPlayerX = -yarnBall.position.x * 0.55 + rand(-0.65, 0.65);
        const toPlayerZ = (yarnBall.position.z < -0.2) ? rand(0.9, 1.45) : rand(-1.35, -0.75);
        ballVel.set(toPlayerX, 1.05, toPlayerZ);
        affection = Math.min(1, affection + 0.06);
        Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.06, 0.82);
        spawnScreenVfx('art/vfx_heart.png', w * 0.5, h * 0.46);
        speechBubble.textContent = `🐾 톡톡! ${currentBreed.name}가 솜방망이로 털실공을 신나게 튕겨요!`;
        if (roamTimer <= 0) enterRoomRoam(false);
        else roamTimer = Math.min(roamTimer, 2.4);
      } else if (roamTimer <= 0) {
        enterRoomRoam(false);
      }
    } else if (gameState === 'ROOM_TREAT') {
      // Natural 1st-person 3/4 eye-level close-up: full cat face + pink Churu stick + cream clearly visible!
      camPosTarget.set(0.28 + churuHandX * 0.45, 0.56 + churuHandY * 0.25, 1.32);
      camLookTarget.set(0, 0.28, 0.30);

      const reached = moveCatToward(catGoal, 1.35, dt, 0.10);
      if (!reached) {
        cat3d.poseMode = 'trot';
        cat3d.headLookTarget = churuGroup.position;
        churuGroup.visible = true;
        churuGroup.position.set(0.06 + churuHandX, 0.28 + churuHandY, 0.64);
        churuGroup.rotation.set(-0.28, -0.32, 0.18);
      } else {
        cat3d.poseMode = 'eat';
        cat3d.headLookTarget = churuGroup.position;
        // Face directly toward player's Churu stick (+Z)
        cat3d.root.rotation.y += (0 - cat3d.root.rotation.y) * Math.min(1, dt * 9);
        churuGroup.visible = true;
        const bobX = Math.sin(now * 0.006) * 0.010;
        const bobY = Math.sin(now * 0.012) * 0.008;
        // Held from lower-right 1st-person hand so the creamy tip sits right at the cat's pink tongue!
        churuGroup.position.set(0.11 + churuHandX + bobX, 0.25 + churuHandY + bobY, 0.57);
        churuGroup.rotation.set(-0.24, -0.44 + churuHandX * 0.8, 0.16);
        treatTimer -= dt;
        affection = Math.min(1, affection + dt * 0.055);

        if (now > nextParticleAt) {
          nextParticleAt = now + 440;
          spawnScreenVfx('art/vfx_heart.png', w * 0.5 + rand(-36, 36), h * 0.42);
        }
        if (treatTimer <= 0) {
          churuGroup.visible = false;
          cat3d.mouthOpen = 0;
          speechBubble.textContent = pick(currentBreed.treatLines);
          // Right after enjoying Churu, she happily hops onto your lap!
          startJumpToLap();
        }
      }
    } else if (gameState === 'APPROACH_LAP') {
      // Low eye-level 1st-person angle as the cat trots straight toward you with tail held high!
      camPosTarget.set(0, 0.56, 1.48);
      camLookTarget.set(cat3d.root.position.x * 0.5, 0.30, cat3d.root.position.z * 0.85);

      cat3d.poseMode = 'trot';
      cat3d.headLookTarget = camera.position;
      const arrived = moveCatToward(catGoal, 1.22, dt, 0.10);
      if (arrived) {
        startJumpToLap();
      }
    } else if (gameState === 'JUMP_TO_LAP') {
      jumpT = Math.min(1, jumpT + dt * 1.85);
      const ease = jumpT * jumpT * (3 - 2 * jumpT);
      cat3d.poseMode = 'jump';
      cat3d.root.position.lerpVectors(jumpStart, jumpEnd, ease);
      cat3d.root.position.y += Math.sin(jumpT * Math.PI) * 0.38;
      cat3d.root.rotation.y = jumpStartYaw + (jumpEndYaw - jumpStartYaw) * ease;

      // Smooth 1st-person tilt down onto your lap as she hops up!
      camPosTarget.set(0, 0.92 + ease * 0.34, 1.88 + ease * 0.48);
      camLookTarget.set(0, 0.45 + ease * 0.10, 1.25 + ease * 0.62);

      if (jumpT >= 1) {
        arriveOnLap();
      }
    } else if (gameState === 'JUMP_OFF_LAP') {
      jumpT = Math.min(1, jumpT + dt * 2.0);
      const ease = jumpT * jumpT * (3 - 2 * jumpT);
      cat3d.poseMode = 'jump';
      cat3d.root.position.lerpVectors(jumpStart, jumpEnd, ease);
      cat3d.root.position.y += Math.sin(jumpT * Math.PI) * 0.32;
      cat3d.root.rotation.y = jumpStartYaw + (jumpEndYaw - jumpStartYaw) * ease;

      camPosTarget.set(0, 1.46, 2.50);
      camLookTarget.set(0, 0.35, 0.20);

      if (jumpT >= 1) {
        enterRoomRoam(true);
      }
    }

    // ---------- PHASE 3: ULTRA-PHOTOREALISTIC LIVE-RENDERED LAP PETTING, WATCHING & BITING ----------
    else if (gameState === 'LAP_PETTING' || gameState === 'LAP_WATCHING' || gameState === 'LAP_BITING') {
      // Update white-sleeved hand sprite overlay
      if (gameState === 'LAP_BITING') {
        handX += (w * 0.5 - handX) * Math.min(1, dt * 9);
        handY += (h * 0.84 - handY) * Math.min(1, dt * 10);
        handRot += (-16 - handRot) * Math.min(1, dt * 12);
      } else if (isPointerDown) {
        handX += (ptrX - handX) * Math.min(1, dt * 22);
        handY += (ptrY - handY) * Math.min(1, dt * 22);
        const tRot = THREE.MathUtils.clamp(-dxPx * 0.45, -18, 18);
        handRot += (tRot - handRot) * Math.min(1, dt * 14);
        handEl.style.opacity = '0.92';
      } else {
        handX += (w * 0.75 - handX) * Math.min(1, dt * 5);
        handY += (h * 0.82 - handY) * Math.min(1, dt * 5);
        handRot += (10 - handRot) * Math.min(1, dt * 8);
        handEl.style.opacity = '0.45';
      }
      handEl.style.left = `${handX}px`;
      handEl.style.top = `${handY}px`;
      handEl.style.transform = `rotate(${handRot}deg)`;

      const uvX = Math.min(1, Math.max(0, ptrX / w));
      const uvY = Math.min(1, Math.max(0, 1 - ptrY / h));

      if (isPointerDown && gameState !== 'LAP_BITING') {
        lapTouchUvX = lapBiteUvX = uvX;
        lapTouchUvY = lapBiteUvY = uvY;

        const dUvX = dxPx / w;
        const dUvY = -dyPx / h;
        const moveSpeed = Math.hypot(dUvX, dUvY) / Math.max(0.001, dt);

        lapDragOffX += (THREE.MathUtils.clamp(dUvX * 1.4, -0.032, 0.032) - lapDragOffX) * Math.min(1, dt * 18);
        lapDragOffY += (THREE.MathUtils.clamp(dUvY * 1.4, -0.032, 0.032) - lapDragOffY) * Math.min(1, dt * 18);
        lapRipplePhase += dt * (8 + moveSpeed * 12);

        const zone = lapRenderer.hitTestZone(ptrX, ptrY, w, h);

        if (zone === 'tail' || zone === 'hindpaws') {
          if (moveSpeed > 0.065) {
            strokeEnergy = Math.max(0, strokeEnergy - dt * 2.5);
            annoyance += dt * 0.92;
            lapAnnoyHoldTimer = 1.15;
            if (gameState === 'LAP_PETTING') {
              setLapVisual('annoy');
              lapRenderer.triggerEarTwitch(0);
            }

            if (now > nextParticleAt) {
              nextParticleAt = now + 330;
              spawnScreenVfx('art/vfx_anger.png', ptrX, ptrY - 22);
              Snd.playSfx('annoy_meow', currentBreed.meowPitch * rand(0.96, 1.05), 0.88);
              Haptics.annoyTick();
              speechBubble.textContent = pick(currentBreed.annoyLines);
            }
            if (annoyance >= 1.0 || gameState === 'LAP_WATCHING') {
              triggerLapBite();
            }
          }
        } else if (zone === 'belly' || zone === 'chin' || zone === 'head' || zone === 'frontpaws') {
          const bonus = (zone === 'belly' || zone === 'chin') ? 1.28 : 0.98;
          if (moveSpeed > 0.045) {
            const gain = Math.min(1, moveSpeed * 1.45) * bonus;
            strokeEnergy = Math.min(1, strokeEnergy + dt * 2.5 * gain);
            affection = Math.min(1, affection + dt * 0.055 * bonus);
            annoyance = Math.max(0, annoyance - dt * 0.7);
            lapAnnoyHoldTimer = Math.max(0, lapAnnoyHoldTimer - dt * 2.5);

            if (zone === 'chin' || zone === 'head') {
              lapHeadTiltX += ((uvX - 0.5) * 0.028 - lapHeadTiltX) * Math.min(1, dt * 6);
              lapHeadTiltY += ((uvY - 0.76) * 0.020 - lapHeadTiltY) * Math.min(1, dt * 6);
              if (Math.random() < dt * 1.8) lapRenderer.triggerEarTwitch(uvX < 0.5 ? -1 : 1);
            }

            if (gameState === 'LAP_WATCHING') {
              watchCareEarned += dt * 0.65 * bonus;
            }

            if (now > nextParticleAt) {
              nextParticleAt = now + 240;
              const sp = Math.random() < 0.68 ? 'art/vfx_heart.png' : 'art/vfx_note.png';
              spawnScreenVfx(sp, ptrX + rand(-20, 20), ptrY - 26);
            }

            if (gameState === 'LAP_PETTING' && strokeEnergy > 0.45 && now > nextHappyMeowAt) {
              nextHappyMeowAt = now + rand(4800, 7600);
              Snd.playSfx('meow_happy', currentBreed.meowPitch * rand(0.96, 1.04), 0.78);
              speechBubble.textContent = pick(currentBreed.happyLines);
            }
          } else {
            strokeEnergy = Math.max(0, strokeEnergy - dt * 0.85);
          }
        } else {
          strokeEnergy = Math.max(0, strokeEnergy - dt * 1.35);
        }
      } else {
        lapDragOffX += (0 - lapDragOffX) * Math.min(1, dt * 12);
        lapDragOffY += (0 - lapDragOffY) * Math.min(1, dt * 12);
        lapHeadTiltX += (0 - lapHeadTiltX) * Math.min(1, dt * 4);
        lapHeadTiltY += (0 - lapHeadTiltY) * Math.min(1, dt * 4);
        strokeEnergy = Math.max(0, strokeEnergy - dt * 1.35);
        annoyance = Math.max(0, annoyance - dt * 0.3);
      }

      // Level up check
      const newLvl = 1 + Math.floor(affection * 3.99);
      if (newLvl > butlerLevel) {
        butlerLevel = newLvl;
        Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.08, 0.88);
      }

      // Sub-state transitions on Photorealistic Lap
      if (gameState === 'LAP_PETTING') {
        lapWatchZoom = Math.max(0, lapWatchZoom - dt * 4.0);
        lapBiteLunge = Math.max(0, lapBiteLunge - dt * 6.0);
        if (lapAnnoyHoldTimer > 0) {
          lapAnnoyHoldTimer -= dt;
        } else if (strokeEnergy > 0.24) {
          setLapVisual('happy');
        } else {
          // Natural feline slow-blink ("눈 키스") when relaxed & idle!
          if (lapBlinkTimer > 0) {
            lapBlinkTimer -= dt;
            if (lapBlinkTimer <= 0) lapRenderer.setExpression('idle');
          } else {
            lapNextBlinkTimer -= dt;
            if (lapNextBlinkTimer <= 0) {
              lapBlinkTimer = 0.22;
              lapNextBlinkTimer = rand(3.4, 6.0);
              setLapVisual('happy');
            } else {
              lapRenderer.setExpression('idle');
            }
          }
        }

        const breathSwell = 0.5 + 0.5 * Math.sin(lapBreathPhase);
        Snd.updatePurr(strokeEnergy, dt);
        Haptics.tickPurr(strokeEnergy, breathSwell);

        nextWatchTimer -= dt;
        if (nextWatchTimer <= 0) {
          enterLapWatchMode();
        }
      } else if (gameState === 'LAP_WATCHING') {
        watchRemaining -= dt;
        lapWatchZoom = Math.min(1, lapWatchZoom + dt * 4.5);
        watchVignette.style.opacity = `${0.55 + 0.35 * Math.sin(now * 0.01)}`;
        watchCareFill.style.width = `${Math.min(100, Math.round(watchCareEarned * 100))}%`;
        watchTimeFill.style.width = `${Math.max(0, (watchRemaining / currentBreed.watchDur) * 100)}%`;

        Snd.updatePurr(strokeEnergy * 0.45, dt);
        if (strokeEnergy > 0.2) Haptics.tickPurr(strokeEnergy * 0.5, 0.6);

        if (watchCareEarned >= 1.0) {
          gameState = 'LAP_PETTING';
          watchPanel.style.display = 'none';
          watchVignette.style.opacity = '0';
          affection = Math.min(1, affection + 0.12);
          strokeEnergy = 1.0;
          setLapVisual('happy');
          Snd.playSfx('meow_happy', currentBreed.meowPitch, 0.85);
          speechBubble.textContent = pick(currentBreed.passLines);
          nextWatchTimer = rand(currentBreed.watchMin, currentBreed.watchMax);
        } else if (watchRemaining <= 0) {
          triggerLapBite();
        }
      } else if (gameState === 'LAP_BITING') {
        Snd.updatePurr(0, dt);
        biteTimer -= dt;
        const targetLunge = biteTimer > 1.45 ? 1.0 : 0.0;
        lapBiteLunge += (targetLunge - lapBiteLunge) * Math.min(1, dt * 9.0);
        biteFlash.style.opacity = `${Math.max(0, parseFloat(biteFlash.style.opacity || 0) - dt * 1.6)}`;
        if (biteTimer <= 0) {
          handEl.src = 'art/hand_pet.png';
          // After biting your hand in photorealistic close-up, fade back to 3D room as she hops off sulking!
          startJumpOffLap(true);
        }
      }

      // Render ultra-photorealistic 2.5D animated Lap stage!
      const breathRate = (gameState === 'LAP_PETTING' && strokeEnergy > 0.25) ? 3.2 : 2.1;
      lapBreathPhase += dt * breathRate;
      const breathAmp = (gameState === 'LAP_PETTING' && strokeEnergy > 0.25) ? 0.020 : (gameState === 'LAP_WATCHING' ? 0.006 : 0.013);
      const rippleStr = (isPointerDown && gameState !== 'LAP_BITING') ? Math.min(1, 0.35 + strokeEnergy * 0.65) : 0;

      lapRenderer.render(dt, {
        breathPhase: lapBreathPhase,
        breathAmp,
        purrAmount: strokeEnergy,
        annoyAmount: Math.max(annoyance, lapAnnoyHoldTimer > 0 ? 0.75 : 0),
        touchUvX: lapTouchUvX,
        touchUvY: lapTouchUvY,
        dragOffX: lapDragOffX,
        dragOffY: lapDragOffY,
        ripplePhase: lapRipplePhase,
        rippleStr,
        headTiltX: lapHeadTiltX,
        headTiltY: lapHeadTiltY,
        watchZoom: lapWatchZoom,
        biteLunge: lapBiteLunge,
        biteUvX: lapBiteUvX,
        biteUvY: lapBiteUvY
      });

      // Screen shake on photorealistic lap layer during bite!
      if (shakePower > 0.2) {
        const sx = rand(-shakePower, shakePower);
        const sy = rand(-shakePower, shakePower);
        lapLayerEl.style.transform = `translate(${sx}px, ${sy}px)`;
      } else {
        lapLayerEl.style.transform = '';
      }
    }

    cat3d.update(dt);
    updateHud();
  }

  // Smooth damped 3D Camera + Screen Shake on Bite
  camPosCur.lerp(camPosTarget, Math.min(1, dt * 4.8));
  camLookCur.lerp(camLookTarget, Math.min(1, dt * 5.5));
  camera.position.copy(camPosCur);
  if (shakePower > 0.15) {
    camera.position.x += rand(-shakePower, shakePower) * 0.004;
    camera.position.y += rand(-shakePower, shakePower) * 0.004;
    shakePower = Math.max(0, shakePower - dt * 52);
  }
  camera.lookAt(camLookCur);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
