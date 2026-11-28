import * as THREE from '../vendor/three.module.min.js';
import { CAT_BREEDS } from './catBreeds.js';
import { Cat3D } from './catModel3D.js';
import { buildCozyRoom } from './roomScene3D.js';
import { SoundEngine, Haptics } from './audioHaptics.js';

const appEl = document.getElementById('app');
const canvas3d = document.getElementById('scene-canvas');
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

// Jump interpolation
const LAP_REST_POS = new THREE.Vector3(0, 0.52, 1.80);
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
    <div class="cat-go-btn">만나러<br>가기 ▶</div>
  `;
  card.addEventListener('click', async () => {
    await Snd.unlockAndLoad();
    selectCatAndEnterRoom(breed);
  });
  catListEl.appendChild(card);
});

function selectCatAndEnterRoom(breed) {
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

  affection = 0.22;
  butlerLevel = 1;
  annoyance = 0;
  strokeEnergy = 0;
  roomOrbitYaw = 0;
  hudCatName.textContent = breed.name;

  menuScreen.classList.add('hidden');
  hudTop.classList.remove('hidden');
  enterRoomRoam(true);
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
  catGoal.set(0, 0, 0.96);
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

  yarnBall.position.set(rand(-0.2, 0.2), 0.55, 1.35);
  ballVel.set(rand(-1.1, 1.1), 1.6, rand(-2.3, -1.5));

  gameState = 'ROOM_CHASE_BALL';
  roamTimer = 5.5;
  speechBubble.textContent = `🧶 털실공이 데구르르! ${currentBreed.name}가 눈을 반짝이며 쫓아가요!`;
  updateHud();
}

function feedChuruTreat() {
  if (!cat3d || (gameState !== 'ROOM_ROAM' && gameState !== 'ROOM_CHASE_BALL' && gameState !== 'APPROACH_LAP')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.05, 0.88);

  gameState = 'ROOM_TREAT';
  treatTimer = 4.2;
  catGoal.set(0, 0, 0.88);
  speechBubble.textContent = `🐟 츄르 냄새를 맡고 ${currentBreed.name}가 후다닥 달려와요!`;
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
  roomDock.classList.add('hidden');
  lapDock.classList.remove('hidden');

  cat3d.root.position.copy(LAP_REST_POS);
  cat3d.root.rotation.set(0, 0, 0);
  cat3d.poseMode = 'lap_belly';
  cat3d.setIrisMode('normal');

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

  cat3d.poseMode = 'lap_watch';
  cat3d.setIrisMode('watch');
  cat3d.happyEyeAmount = 0;
  cat3d.angryBrowAmount = 0.92;
  cat3d.airplaneEars = 0.25;

  Snd.playSfx('watch_alert', 1.0, 0.92);
  Haptics.watchAlert();
  speechBubble.textContent = pick(currentBreed.watchLines);
  updateHud();
}

function triggerLapBite() {
  gameState = 'LAP_BITING';
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  biteTimer = 1.85;
  shakePower = 18;
  strokeEnergy = 0;
  annoyance = 0;
  affection = Math.max(0.05, affection - 0.10);

  cat3d.poseMode = 'lap_bite';
  cat3d.setIrisMode('watch');
  cat3d.happyEyeAmount = 0;
  cat3d.angryBrowAmount = 1.0;
  cat3d.airplaneEars = 1.0;
  cat3d.mouthOpen = 0.95;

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

// ================= POINTER / 3D RAYCAST INTERACTION =================
function toAppCoords(e) {
  const r = appEl.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

function raycastCatZone(localX, localY) {
  if (!cat3d) return null;
  const w = Math.max(1, appEl.clientWidth);
  const h = Math.max(1, appEl.clientHeight);
  ndc.x = (localX / w) * 2 - 1;
  ndc.y = -(localY / h) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(cat3d.hitMeshes, false);
  if (hits.length > 0) {
    return hits[0].object.userData.petZone || 'belly';
  }
  return null;
}

canvas3d.addEventListener('pointerdown', (e) => {
  if (gameState === 'MENU') return;
  Snd.unlockAndLoad();
  isPointerDown = true;
  const p = toAppCoords(e);
  ptrX = lastPtrX = p.x;
  ptrY = lastPtrY = p.y;

  // In Room mode, tapping directly on the 3D cat or lap cushion also calls/pets the cat!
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
});

window.addEventListener('pointermove', (e) => {
  if (!isPointerDown) return;
  const p = toAppCoords(e);
  const dx = p.x - ptrX;
  ptrX = p.x;
  ptrY = p.y;

  if (gameState === 'ROOM_ROAM' || gameState === 'ROOM_CHASE_BALL' || gameState === 'ROOM_TREAT') {
    roomOrbitYaw = THREE.MathUtils.clamp(roomOrbitYaw - dx * 0.004, -0.45, 0.45);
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

    // ---------- PHASE 1: LIVING ROOM STATES ----------
    if (gameState === 'ROOM_ROAM') {
      camPosTarget.set(Math.sin(roomOrbitYaw) * 3.05, 1.68, Math.cos(roomOrbitYaw) * 3.05);
      camLookTarget.set(cat3d.root.position.x * 0.65, 0.30, cat3d.root.position.z * 0.45 - 0.10);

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
      camPosTarget.set(Math.sin(roomOrbitYaw) * 2.55, 1.46, Math.cos(roomOrbitYaw) * 2.55);
      camLookTarget.set(yarnBall.position.x * 0.45, 0.30, yarnBall.position.z * 0.45);

      cat3d.poseMode = 'trot';
      roamTimer -= dt;
      const reached = moveCatToward(yarnBall.position, 1.35, dt, 0.24);
      if (reached) {
        // Cat bats the yarn ball playfully with its paw!
        ballVel.set(rand(-1.2, 1.2), 0.85, rand(-1.0, 0.8));
        affection = Math.min(1, affection + 0.06);
        Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.06, 0.82);
        spawnScreenVfx('art/vfx_heart.png', w * 0.5, h * 0.48);
        speechBubble.textContent = `🐾 톡톡! ${currentBreed.name}가 솜방망이로 털실공을 신나게 차며 놀아요!`;
        if (roamTimer <= 0) enterRoomRoam(false);
        else roamTimer = Math.min(roamTimer, 2.2);
      } else if (roamTimer <= 0) {
        enterRoomRoam(false);
      }
    } else if (gameState === 'ROOM_TREAT') {
      camPosTarget.set(0, 1.15, 2.25);
      camLookTarget.set(0, 0.30, 0.75);

      const reached = moveCatToward(catGoal, 1.25, dt, 0.12);
      if (!reached) {
        cat3d.poseMode = 'trot';
        churuGroup.visible = true;
        churuGroup.position.set(0, 0.32, 1.22);
      } else {
        cat3d.poseMode = 'eat';
        // Orient toward camera (+Z)
        cat3d.root.rotation.y += (0 - cat3d.root.rotation.y) * Math.min(1, dt * 8);
        churuGroup.visible = true;
        churuGroup.position.set(Math.sin(now * 0.005) * 0.02, 0.30, 1.16);
        treatTimer -= dt;
        affection = Math.min(1, affection + dt * 0.06);

        if (now > nextParticleAt) {
          nextParticleAt = now + 420;
          spawnScreenVfx('art/vfx_heart.png', w * 0.5 + rand(-30, 30), h * 0.48);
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
      camPosTarget.set(0, 1.32, 2.35);
      camLookTarget.set(cat3d.root.position.x * 0.4, 0.38, cat3d.root.position.z * 0.5 + 0.45);

      cat3d.poseMode = 'trot';
      const arrived = moveCatToward(catGoal, 1.22, dt, 0.10);
      if (arrived) {
        startJumpToLap();
      }
    } else if (gameState === 'JUMP_TO_LAP') {
      jumpT = Math.min(1, jumpT + dt * 1.9);
      const ease = jumpT * jumpT * (3 - 2 * jumpT);
      cat3d.poseMode = 'jump';
      cat3d.root.position.lerpVectors(jumpStart, jumpEnd, ease);
      cat3d.root.position.y += Math.sin(jumpT * Math.PI) * 0.36;
      cat3d.root.rotation.y = jumpStartYaw + (jumpEndYaw - jumpStartYaw) * ease;

      camPosTarget.set(0, 1.22, 2.22);
      camLookTarget.set(0, 0.52, 1.50);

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

    // ---------- PHASE 3: CLOSE-UP 3D LAP PETTING, WATCHING & BITING ----------
    else if (gameState === 'LAP_PETTING' || gameState === 'LAP_WATCHING' || gameState === 'LAP_BITING') {
      // Intimate Nintendogs close-up 3D Lap Camera (full head + ears + belly + paws framed cleanly!)
      if (gameState === 'LAP_WATCHING') {
        camPosTarget.set(0, 1.56, 2.68);
        camLookTarget.set(0, 0.68, 1.58);
      } else {
        camPosTarget.set(0, 1.62, 2.78);
        camLookTarget.set(0, 0.64, 1.60);
      }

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
        handEl.style.opacity = '0.94';
      } else {
        handX += (w * 0.75 - handX) * Math.min(1, dt * 5);
        handY += (h * 0.82 - handY) * Math.min(1, dt * 5);
        handRot += (10 - handRot) * Math.min(1, dt * 8);
        handEl.style.opacity = '0.48';
      }
      handEl.style.left = `${handX}px`;
      handEl.style.top = `${handY}px`;
      handEl.style.transform = `rotate(${handRot}deg)`;

      // Raycast 3D cat zone under finger!
      if (isPointerDown && gameState !== 'LAP_BITING') {
        const moveSpeed = Math.hypot(dxPx / w, dyPx / h) / Math.max(0.001, dt);
        const zone = raycastCatZone(ptrX, ptrY);

        if (zone === 'tail' || zone === 'hindpaws') {
          if (moveSpeed > 0.07) {
            strokeEnergy = Math.max(0, strokeEnergy - dt * 2.4);
            annoyance += dt * 0.92;
            cat3d.airplaneEars = Math.min(1, cat3d.airplaneEars + dt * 6);
            cat3d.angryBrowAmount = Math.min(0.8, cat3d.angryBrowAmount + dt * 5);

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

            cat3d.bellyJiggle = Math.min(1, cat3d.bellyJiggle + dt * 5);
            const normLeanX = (ptrX / w - 0.5) * 2;
            const normLeanY = (ptrY / h - 0.45) * 2;
            cat3d.petLean.x += (normLeanX - cat3d.petLean.x) * Math.min(1, dt * 8);
            cat3d.petLean.y += (normLeanY - cat3d.petLean.y) * Math.min(1, dt * 8);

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
        strokeEnergy = Math.max(0, strokeEnergy - dt * 1.35);
        annoyance = Math.max(0, annoyance - dt * 0.3);
        cat3d.petLean.lerp(new THREE.Vector2(0, 0), Math.min(1, dt * 5));
      }

      // Level up check
      const newLvl = 1 + Math.floor(affection * 3.99);
      if (newLvl > butlerLevel) {
        butlerLevel = newLvl;
        Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.08, 0.88);
      }

      // Sub-state transitions on Lap
      if (gameState === 'LAP_PETTING') {
        cat3d.poseMode = 'lap_belly';
        cat3d.purrAmount = strokeEnergy;
        cat3d.happyEyeAmount += ((strokeEnergy > 0.24 ? 0.96 : 0) - cat3d.happyEyeAmount) * Math.min(1, dt * 7);
        cat3d.angryBrowAmount += (0 - cat3d.angryBrowAmount) * Math.min(1, dt * 6);
        cat3d.airplaneEars += (0 - cat3d.airplaneEars) * Math.min(1, dt * 6);
        cat3d.setIrisMode(strokeEnergy > 0.24 ? 'happy' : 'normal');

        const breathSwell = 0.5 + 0.5 * Math.sin(cat3d.breathPhase);
        Snd.updatePurr(strokeEnergy, dt);
        Haptics.tickPurr(strokeEnergy, breathSwell);

        nextWatchTimer -= dt;
        if (nextWatchTimer <= 0) {
          enterLapWatchMode();
        }
      } else if (gameState === 'LAP_WATCHING') {
        watchRemaining -= dt;
        watchVignette.style.opacity = `${0.55 + 0.35 * Math.sin(now * 0.01)}`;
        watchCareFill.style.width = `${Math.min(100, Math.round(watchCareEarned * 100))}%`;
        watchTimeFill.style.width = `${Math.max(0, (watchRemaining / currentBreed.watchDur) * 100)}%`;

        Snd.updatePurr(strokeEnergy * 0.45, dt);
        if (strokeEnergy > 0.2) Haptics.tickPurr(strokeEnergy * 0.5, 0.6);

        if (watchCareEarned >= 1.0) {
          // Passed the bossy 3D stare inspection!
          gameState = 'LAP_PETTING';
          watchPanel.style.display = 'none';
          watchVignette.style.opacity = '0';
          affection = Math.min(1, affection + 0.12);
          strokeEnergy = 1.0;
          cat3d.setIrisMode('happy');
          Snd.playSfx('meow_happy', currentBreed.meowPitch, 0.85);
          speechBubble.textContent = pick(currentBreed.passLines);
          nextWatchTimer = rand(currentBreed.watchMin, currentBreed.watchMax);
        } else if (watchRemaining <= 0) {
          triggerLapBite();
        }
      } else if (gameState === 'LAP_BITING') {
        Snd.updatePurr(0, dt);
        biteTimer -= dt;
        cat3d.mouthOpen = 0.45 + 0.45 * Math.abs(Math.sin(now * 0.025));
        biteFlash.style.opacity = `${Math.max(0, parseFloat(biteFlash.style.opacity || 0) - dt * 1.6)}`;
        if (biteTimer <= 0) {
          cat3d.mouthOpen = 0;
          handEl.src = 'art/hand_pet.png';
          // After biting your hand, the grumpy cat hops off your lap back into the room!
          startJumpOffLap(true);
        }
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
