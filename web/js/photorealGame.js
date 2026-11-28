import { CAT_BREEDS } from './catBreeds.js';
import { PhotorealLapRenderer, LAP_RIG_CONFIG } from './lapPhotoreal.js';
import { SoundEngine, Haptics } from './audioHaptics.js';

const appEl = document.getElementById('app');
const stageCanvas = document.getElementById('stage-gl-canvas');
const zoneCanvas = document.getElementById('lap-zone-overlay');
const stageWrap = document.getElementById('stage-wrap');
const veoVideo = document.getElementById('veo-video');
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
const stageRenderer = new PhotorealLapRenderer(stageCanvas);

// Optional Veo 3 / Flow MP4 video manifest loader (auto-plays real AI video clips when provided!)
let videoManifest = {};
let activeVideoKey = '';
fetch('art/video/manifest.json')
  .then((r) => (r.ok ? r.json() : {}))
  .then((j) => { videoManifest = (j && j.videos) ? j.videos : {}; })
  .catch(() => { videoManifest = {}; });

function syncVeoVideoForKey(stateKey) {
  const filename = videoManifest[stateKey];
  if (filename) {
    if (activeVideoKey !== stateKey) {
      activeVideoKey = stateKey;
      veoVideo.src = `art/video/${filename}`;
      veoVideo.play().catch(() => {});
    }
    veoVideo.classList.add('active');
  } else {
    if (activeVideoKey) {
      activeVideoKey = '';
      veoVideo.pause();
    }
    veoVideo.classList.remove('active');
  }
}

// Per-cat available room art keys (kkami has all 4 dedicated room scenes; others have sit + churu and smoothly animate ball/approach!)
const CAT_ROOM_KEYS = {
  kkami:   { sit: 'room_sit', ball: 'room_ball', churu: 'room_churu', approach: 'room_approach' },
  ragdoll: { sit: 'room_sit', ball: 'room_sit',  churu: 'room_churu', approach: 'room_sit' },
  sphynx:  { sit: 'room_sit', ball: 'room_sit',  churu: 'room_churu', approach: 'room_sit' },
  ksh:     { sit: 'room_sit', ball: 'room_sit',  churu: 'room_churu', approach: 'room_sit' },
  persian: { sit: 'room_sit', ball: 'room_sit',  churu: 'room_churu', approach: 'room_sit' }
};

async function preloadAllForCat(catId) {
  stageRenderer.catId = catId;
  const cfg = LAP_RIG_CONFIG[catId] || LAP_RIG_CONFIG.kkami;
  const lapStates = cfg.hasAnnoyTex ? ['idle', 'happy', 'watch', 'annoy', 'bite'] : ['idle', 'happy', 'watch', 'bite'];
  const rk = CAT_ROOM_KEYS[catId] || CAT_ROOM_KEYS.kkami;
  const roomUnique = [...new Set(Object.values(rk))];

  const urls = [
    ...roomUnique.map((k) => `art/room/${catId}_${k}.jpg`),
    ...lapStates.map((s) => `art/lap/${catId}_${s}.jpg`)
  ];
  await Promise.all(urls.map((u) => stageRenderer.loadTexture(u)));
}

function showPhotoTexture(url, videoKey) {
  syncVeoVideoForKey(videoKey);
  const nextT = stageRenderer.texCache[url];
  if (!nextT) return;
  if (stageRenderer.blendTex === nextT && stageRenderer.blendAlpha > 0) return;
  if (stageRenderer.baseTex === nextT && stageRenderer.blendAlpha === 0) return;
  stageRenderer.baseTex = stageRenderer.blendTex || stageRenderer.baseTex || nextT;
  stageRenderer.blendTex = nextT;
  stageRenderer.blendAlpha = 0;
}

// ================= GAME STATE =================
// 'MENU' | 'ROOM_SIT' | 'ROOM_BALL' | 'ROOM_CHURU' | 'ROOM_APPROACH' | 'LAP_PETTING' | 'LAP_WATCHING' | 'LAP_BITING'
let gameState = 'MENU';
let currentBreed = null;
let showLapZones = false;

let isPointerDown = false;
let ptrX = 200, ptrY = 420;
let lastPtrX = 200, lastPtrY = 420;
let handX = 260, handY = 640, handRot = 8;

let strokeEnergy = 0;
let affection = 0.22;
let butlerLevel = 1;
let annoyance = 0;

let breathPhase = 0;
let ripplePhase = 0;
let dragOffX = 0, dragOffY = 0;
let headTiltX = 0, headTiltY = 0;
let touchUvX = 0.5, touchUvY = 0.5;
let biteUvX = 0.5, biteUvY = 0.5;
let watchZoom = 0;
let biteLunge = 0;

let stateTimer = 0;
let nextWatchTimer = 12.5;
let watchRemaining = 0;
let watchCareEarned = 0;
let biteTimer = 0;
let annoyHoldTimer = 0;
let nextBlinkTimer = 3.2;
let blinkTimer = 0;
let nextParticleAt = 0;
let nextHappyMeowAt = 0;
let shakePower = 0;
let roomCameraScale = 1.0;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (a, b) => a + Math.random() * (b - a);

// Build Menu Cards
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
    await selectCatAndEnterRoom(breed);
  });
  catListEl.appendChild(card);
});

async function selectCatAndEnterRoom(breed) {
  currentBreed = breed;
  Snd.purrPitch = breed.purrPitch;
  Snd.meowPitch = breed.meowPitch;
  Snd.playSfx('trill_select', breed.meowPitch, 0.88);

  await preloadAllForCat(breed.id);
  const sitUrl = `art/room/${breed.id}_room_sit.jpg`;
  stageRenderer.baseTex = stageRenderer.texCache[sitUrl];
  stageRenderer.blendTex = stageRenderer.baseTex;
  stageRenderer.blendAlpha = 0;

  affection = 0.22;
  butlerLevel = 1;
  annoyance = 0;
  strokeEnergy = 0;
  hudCatName.textContent = breed.name;

  menuScreen.classList.add('hidden');
  hudTop.classList.remove('hidden');
  enterRoomSit(false);
}

function enterRoomSit(fromSulking = false) {
  gameState = 'ROOM_SIT';
  Snd.stopPurr();
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  biteFlash.style.opacity = '0';
  handEl.style.opacity = '0';
  roomCameraScale = 1.0;
  stageWrap.style.transform = '';

  roomDock.classList.remove('hidden');
  lapDock.classList.add('hidden');
  zoneCanvas.classList.remove('visible');

  showPhotoTexture(`art/room/${currentBreed.id}_room_sit.jpg`, `${currentBreed.id}_room_sit`);
  speechBubble.textContent = fromSulking
    ? `${currentBreed.name}가 삐져서 거실 러그로 폴짝 내려갔어요! 🐟츄르나 👋부르기로 달래주세요 😼`
    : pick(currentBreed.roamLines);
  updateHud();
}

function playYarnBall() {
  if (!currentBreed || !gameState.startsWith('ROOM_')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.06, 0.86);
  gameState = 'ROOM_BALL';
  stateTimer = 3.6;

  const key = (CAT_ROOM_KEYS[currentBreed.id] || CAT_ROOM_KEYS.kkami).ball;
  showPhotoTexture(`art/room/${currentBreed.id}_${key}.jpg`, `${currentBreed.id}_room_ball`);
  stageRenderer.triggerEarTwitch(0);

  affection = Math.min(1, affection + 0.08);
  speechBubble.textContent = `🧶 데구르르~ ${currentBreed.name}가 솜방망이로 털실공을 신나게 톡톡 쳐요!`;
  spawnScreenVfx('art/vfx_heart.png', appEl.clientWidth * 0.5, appEl.clientHeight * 0.45);
  updateHud();
}

function feedChuruTreat() {
  if (!currentBreed || !gameState.startsWith('ROOM_')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.04, 0.90);
  gameState = 'ROOM_CHURU';
  stateTimer = 3.8;

  showPhotoTexture(`art/room/${currentBreed.id}_room_churu.jpg`, `${currentBreed.id}_room_churu`);
  speechBubble.textContent = `🐟 냠냠냠~ ${currentBreed.name}가 혀를 낼름거리며 츄르를 너무 맛있게 먹어요! 💕`;
  updateHud();
}

function callCatToLap() {
  if (!currentBreed || !gameState.startsWith('ROOM_')) return;
  Snd.unlockAndLoad();
  Snd.playSfx('trill_select', currentBreed.meowPitch * 1.05, 0.92);
  gameState = 'ROOM_APPROACH';
  stateTimer = 1.45;
  roomCameraScale = 1.0;

  const key = (CAT_ROOM_KEYS[currentBreed.id] || CAT_ROOM_KEYS.kkami).approach;
  showPhotoTexture(`art/room/${currentBreed.id}_${key}.jpg`, `${currentBreed.id}_room_approach`);
  stageRenderer.triggerEarTwitch(0);
  speechBubble.textContent = pick(currentBreed.callLines);
  spawnScreenVfx('art/vfx_heart.png', appEl.clientWidth * 0.5, appEl.clientHeight * 0.44);
  updateHud();
}

function arriveOnLap() {
  gameState = 'LAP_PETTING';
  roomCameraScale = 1.0;
  stageWrap.style.transform = '';
  roomDock.classList.add('hidden');
  lapDock.classList.remove('hidden');

  strokeEnergy = 0.20;
  annoyance = 0;
  watchZoom = 0;
  biteLunge = 0;
  annoyHoldTimer = 0;
  nextWatchTimer = rand(currentBreed.watchMin, currentBreed.watchMax);

  showPhotoTexture(`art/lap/${currentBreed.id}_idle.jpg`, `${currentBreed.id}_lap_idle`);

  handEl.src = 'art/hand_pet.png';
  handEl.style.opacity = '0.58';
  handX = appEl.clientWidth * 0.72;
  handY = appEl.clientHeight * 0.80;

  Snd.playSfx('meow_happy', currentBreed.meowPitch, 0.85);
  speechBubble.textContent = pick(currentBreed.lapArriveLines);
  spawnScreenVfx('art/vfx_heart.png', appEl.clientWidth * 0.5, appEl.clientHeight * 0.44);
  drawLapZoneHints();
  updateHud();
}

function enterLapWatchMode() {
  gameState = 'LAP_WATCHING';
  watchRemaining = currentBreed.watchDur;
  watchCareEarned = 0;
  watchPanel.style.display = 'block';

  showPhotoTexture(`art/lap/${currentBreed.id}_watch.jpg`, `${currentBreed.id}_lap_watch`);
  stageRenderer.triggerEarTwitch(0);

  Snd.playSfx('watch_alert', 1.0, 0.92);
  Haptics.watchAlert();
  speechBubble.textContent = pick(currentBreed.watchLines);
  updateHud();
}

function triggerLapBite() {
  gameState = 'LAP_BITING';
  watchPanel.style.display = 'none';
  watchVignette.style.opacity = '0';
  biteTimer = 2.25;
  biteLunge = 1.0;
  shakePower = 18;
  strokeEnergy = 0;
  annoyance = 0;
  affection = Math.max(0.05, affection - 0.10);

  showPhotoTexture(`art/lap/${currentBreed.id}_bite.jpg`, `${currentBreed.id}_lap_bite`);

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

// ================= CONTROLS =================
document.getElementById('btn-back').addEventListener('click', () => {
  Snd.playSfx('ui_tap', 1.0, 0.65);
  Snd.stopPurr();
  syncVeoVideoForKey('');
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
document.getElementById('btn-toss-ball').addEventListener('click', playYarnBall);
document.getElementById('btn-feed-churu').addEventListener('click', feedChuruTreat);
document.getElementById('btn-put-down').addEventListener('click', () => enterRoomSit(false));
document.getElementById('btn-lap-zones').addEventListener('click', (e) => {
  showLapZones = !showLapZones;
  zoneCanvas.classList.toggle('visible', showLapZones);
  e.currentTarget.classList.toggle('active-hint', showLapZones);
  drawLapZoneHints();
  Snd.playSfx('ui_tap', 1.05, 0.6);
});

function drawLapZoneHints() {
  if (!currentBreed) return;
  const w = Math.max(1, appEl.clientWidth);
  const h = Math.max(1, appEl.clientHeight);
  zoneCanvas.width = w;
  zoneCanvas.height = h;
  const ctx = zoneCanvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  if (!showLapZones || !gameState.startsWith('LAP_')) return;

  const cfg = LAP_RIG_CONFIG[currentBreed.id] || LAP_RIG_CONFIG.kkami;
  const { uMin, uMax, vMin, vMax } = stageRenderer.getCoverCrop();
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

function toAppCoords(e) {
  const r = appEl.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

stageWrap.addEventListener('pointerdown', (e) => {
  if (gameState === 'MENU') return;
  Snd.unlockAndLoad();
  isPointerDown = true;
  const p = toAppCoords(e);
  ptrX = lastPtrX = p.x;
  ptrY = lastPtrY = p.y;

  // Tapping the cat directly in the living room greets her & spawns a heart!
  if (gameState === 'ROOM_SIT') {
    Snd.playSfx('meow_happy', currentBreed.meowPitch * rand(0.96, 1.06), 0.80);
    stageRenderer.triggerEarTwitch(0);
    spawnScreenVfx('art/vfx_heart.png', p.x, p.y - 20);
  }
});

window.addEventListener('pointermove', (e) => {
  if (!isPointerDown) return;
  const p = toAppCoords(e);
  ptrX = p.x;
  ptrY = p.y;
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
  } else if (gameState === 'ROOM_CHURU') {
    moodPill.textContent = '츄르 냠냠 🐟';
    moodPill.style.background = '#ec7ca4';
  } else if (gameState === 'ROOM_BALL') {
    moodPill.textContent = '털실공 놀이 🧶';
    moodPill.style.background = '#ab47bc';
  } else if (gameState === 'ROOM_APPROACH') {
    moodPill.textContent = '무릎으로 총총 🐾';
    moodPill.style.background = '#42a5f5';
  } else {
    moodPill.textContent = gameState.startsWith('LAP_') ? '무릎 위 평온 😺' : '거실 휴식 ☀️';
    moodPill.style.background = '#4dad78';
  }
}

window.__catDebug = {
  playBall: () => playYarnBall(),
  feedChuru: () => feedChuruTreat(),
  callToLap: () => callCatToLap(),
  instantLap: () => arriveOnLap(),
  forceWatch: () => { arriveOnLap(); enterLapWatchMode(); },
  forceBite: () => { arriveOnLap(); triggerLapBite(); },
  getState: () => ({ state: gameState, breed: currentBreed && currentBreed.id, affection, strokeEnergy })
};

// ================= MAIN 60FPS LIVE RENDER LOOP =================
let prevNow = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prevNow) / 1000);
  prevNow = now;

  if (currentBreed && gameState !== 'MENU') {
    const w = Math.max(1, appEl.clientWidth);
    const h = Math.max(1, appEl.clientHeight);
    const dxPx = isPointerDown ? (ptrX - lastPtrX) : 0;
    const dyPx = isPointerDown ? (ptrY - lastPtrY) : 0;
    lastPtrX = ptrX;
    lastPtrY = ptrY;

    // ---------- LIVING ROOM PHOTOREALISTIC STATES ----------
    if (gameState.startsWith('ROOM_')) {
      handEl.style.opacity = '0';
      Snd.updatePurr(gameState === 'ROOM_CHURU' ? 0.35 : 0, dt);

      if (gameState === 'ROOM_BALL') {
        stateTimer -= dt;
        // Playful pounce rhythm
        const hop = Math.abs(Math.sin(now * 0.008)) * 0.018;
        stageWrap.style.transform = `scale(${1.02 + hop}) translateY(${-hop * 220}px)`;
        if (stateTimer <= 0) enterRoomSit(false);
      } else if (gameState === 'ROOM_CHURU') {
        stateTimer -= dt;
        affection = Math.min(1, affection + dt * 0.055);
        // Gentle happy rhythmic licking motion!
        const lick = Math.sin(now * 0.014) * 4.5;
        stageWrap.style.transform = `scale(1.03) translateY(${lick}px)`;
        if (now > nextParticleAt) {
          nextParticleAt = now + 450;
          spawnScreenVfx('art/vfx_heart.png', w * 0.5 + rand(-35, 35), h * 0.45);
        }
        if (stateTimer <= 0) {
          speechBubble.textContent = pick(currentBreed.treatLines);
          // Happy after Churu -> trots straight onto your lap!
          callCatToLap();
        }
      } else if (gameState === 'ROOM_APPROACH') {
        stateTimer -= dt;
        // Cinematic trotting bounce + zoom right up to your lap!
        const prog = 1 - Math.max(0, stateTimer / 1.45);
        const trotBob = Math.abs(Math.sin(prog * Math.PI * 5)) * 12;
        roomCameraScale = 1.0 + prog * 0.24;
        stageWrap.style.transform = `scale(${roomCameraScale}) translateY(${-trotBob}px)`;
        if (stateTimer <= 0) {
          arriveOnLap();
        }
      } else {
        // ROOM_SIT: calm breathing Ken-Burns micro-motion
        const swayX = Math.sin(now * 0.0007) * 3;
        stageWrap.style.transform = `scale(1.015) translateX(${swayX}px)`;
      }

      breathPhase += dt * 2.1;
      stageRenderer.render(dt, {
        breathPhase,
        breathAmp: 0.011,
        purrAmount: gameState === 'ROOM_CHURU' ? 0.5 : 0.1,
        annoyAmount: 0,
        touchUvX: 0.5, touchUvY: 0.5,
        dragOffX: 0, dragOffY: 0,
        ripplePhase: 0, rippleStr: 0,
        headTiltX: 0, headTiltY: 0,
        watchZoom: 0, biteLunge: 0,
        biteUvX: 0.5, biteUvY: 0.5
      });
    }

    // ---------- CLOSE-UP PHOTOREALISTIC LAP PETTING STATES ----------
    else if (gameState.startsWith('LAP_')) {
      if (gameState === 'LAP_BITING') {
        handX += (w * 0.5 - handX) * Math.min(1, dt * 9);
        handY += (h * 0.84 - handY) * Math.min(1, dt * 10);
        handRot += (-16 - handRot) * Math.min(1, dt * 12);
      } else if (isPointerDown) {
        handX += (ptrX - handX) * Math.min(1, dt * 22);
        handY += (ptrY - handY) * Math.min(1, dt * 22);
        const tRot = Math.max(-18, Math.min(18, -dxPx * 0.45));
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
        touchUvX = biteUvX = uvX;
        touchUvY = biteUvY = uvY;

        const dUvX = dxPx / w;
        const dUvY = -dyPx / h;
        const moveSpeed = Math.hypot(dUvX, dUvY) / Math.max(0.001, dt);

        dragOffX += (Math.max(-0.032, Math.min(0.032, dUvX * 1.4)) - dragOffX) * Math.min(1, dt * 18);
        dragOffY += (Math.max(-0.032, Math.min(0.032, dUvY * 1.4)) - dragOffY) * Math.min(1, dt * 18);
        ripplePhase += dt * (8 + moveSpeed * 12);

        const zone = stageRenderer.hitTestZone(ptrX, ptrY, w, h);

        if (zone === 'tail' || zone === 'hindpaws') {
          if (moveSpeed > 0.065) {
            strokeEnergy = Math.max(0, strokeEnergy - dt * 2.5);
            annoyance += dt * 0.92;
            annoyHoldTimer = 1.15;
            if (gameState === 'LAP_PETTING') {
              const cfg = LAP_RIG_CONFIG[currentBreed.id] || LAP_RIG_CONFIG.kkami;
              const expr = cfg.hasAnnoyTex ? 'annoy' : 'watch';
              showPhotoTexture(`art/lap/${currentBreed.id}_${expr}.jpg`, `${currentBreed.id}_lap_${expr}`);
              stageRenderer.triggerEarTwitch(0);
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
            annoyHoldTimer = Math.max(0, annoyHoldTimer - dt * 2.5);

            if (zone === 'chin' || zone === 'head') {
              headTiltX += ((uvX - 0.5) * 0.028 - headTiltX) * Math.min(1, dt * 6);
              headTiltY += ((uvY - 0.76) * 0.020 - headTiltY) * Math.min(1, dt * 6);
              if (Math.random() < dt * 1.8) stageRenderer.triggerEarTwitch(uvX < 0.5 ? -1 : 1);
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
        dragOffX += (0 - dragOffX) * Math.min(1, dt * 12);
        dragOffY += (0 - dragOffY) * Math.min(1, dt * 12);
        headTiltX += (0 - headTiltX) * Math.min(1, dt * 4);
        headTiltY += (0 - headTiltY) * Math.min(1, dt * 4);
        strokeEnergy = Math.max(0, strokeEnergy - dt * 1.35);
        annoyance = Math.max(0, annoyance - dt * 0.3);
      }

      const newLvl = 1 + Math.floor(affection * 3.99);
      if (newLvl > butlerLevel) {
        butlerLevel = newLvl;
        Snd.playSfx('meow_happy', currentBreed.meowPitch * 1.08, 0.88);
      }

      if (gameState === 'LAP_PETTING') {
        watchZoom = Math.max(0, watchZoom - dt * 4.0);
        biteLunge = Math.max(0, biteLunge - dt * 6.0);
        if (annoyHoldTimer > 0) {
          annoyHoldTimer -= dt;
        } else if (strokeEnergy > 0.24) {
          showPhotoTexture(`art/lap/${currentBreed.id}_happy.jpg`, `${currentBreed.id}_lap_happy`);
        } else {
          if (blinkTimer > 0) {
            blinkTimer -= dt;
            if (blinkTimer <= 0) showPhotoTexture(`art/lap/${currentBreed.id}_idle.jpg`, `${currentBreed.id}_lap_idle`);
          } else {
            nextBlinkTimer -= dt;
            if (nextBlinkTimer <= 0) {
              blinkTimer = 0.22;
              nextBlinkTimer = rand(3.4, 6.0);
              showPhotoTexture(`art/lap/${currentBreed.id}_happy.jpg`, `${currentBreed.id}_lap_happy`);
            } else {
              showPhotoTexture(`art/lap/${currentBreed.id}_idle.jpg`, `${currentBreed.id}_lap_idle`);
            }
          }
        }

        const breathSwell = 0.5 + 0.5 * Math.sin(breathPhase);
        Snd.updatePurr(strokeEnergy, dt);
        Haptics.tickPurr(strokeEnergy, breathSwell);

        nextWatchTimer -= dt;
        if (nextWatchTimer <= 0) enterLapWatchMode();
      } else if (gameState === 'LAP_WATCHING') {
        watchRemaining -= dt;
        watchZoom = Math.min(1, watchZoom + dt * 4.5);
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
          showPhotoTexture(`art/lap/${currentBreed.id}_happy.jpg`, `${currentBreed.id}_lap_happy`);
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
        biteLunge += (targetLunge - biteLunge) * Math.min(1, dt * 9.0);
        biteFlash.style.opacity = `${Math.max(0, parseFloat(biteFlash.style.opacity || 0) - dt * 1.6)}`;
        if (biteTimer <= 0) {
          handEl.src = 'art/hand_pet.png';
          enterRoomSit(true);
        }
      }

      const breathRate = (gameState === 'LAP_PETTING' && strokeEnergy > 0.25) ? 3.2 : 2.1;
      breathPhase += dt * breathRate;
      const breathAmp = (gameState === 'LAP_PETTING' && strokeEnergy > 0.25) ? 0.020 : (gameState === 'LAP_WATCHING' ? 0.006 : 0.013);
      const rippleStr = (isPointerDown && gameState !== 'LAP_BITING') ? Math.min(1, 0.35 + strokeEnergy * 0.65) : 0;

      stageRenderer.render(dt, {
        breathPhase,
        breathAmp,
        purrAmount: strokeEnergy,
        annoyAmount: Math.max(annoyance, annoyHoldTimer > 0 ? 0.75 : 0),
        touchUvX, touchUvY,
        dragOffX, dragOffY,
        ripplePhase, rippleStr,
        headTiltX, headTiltY,
        watchZoom, biteLunge,
        biteUvX, biteUvY
      });

      if (shakePower > 0.2) {
        const sx = rand(-shakePower, shakePower);
        const sy = rand(-shakePower, shakePower);
        stageWrap.style.transform = `translate(${sx}px, ${sy}px)`;
        shakePower = Math.max(0, shakePower - dt * 52);
      } else {
        stageWrap.style.transform = '';
      }
    }

    updateHud();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
