// 실사 영상 조각 게임: 상태 머신(clipMachine) + 영상 플레이어(clipPlayer) + 사운드/햅틱을 DOM에 연결한다.
// 효과 실행은 applyEffects() 하나로 모으고, 메인 루프는 입력을 읽어 machine.tick만 호출한다.
import { createMachine } from './clipMachine.js';
import { ClipPlayer } from './clipPlayer.js';
import { SoundEngine, Haptics } from '../audioHaptics.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const startOverlay = $('start-overlay');
const startBtn = $('start-btn');
const startMsg = $('start-msg');
const loadingLabel = $('loading-label');
const speechEl = $('speech');
const vfxLayer = $('vfx-layer');
const photoEl = $('lap-photo');
const bondFill = $('bond-fill');
const soundBtn = $('sound-btn');
const dockRoom = $('dock-room');
const dockLap = $('dock-lap');

const PRELOAD = ['room_idle', 'room_call', 'room_ball', 'room_churu', 'lap_idle', 'lap_watch', 'lap_bite'];
const FIRST_CLIPS = ['room_idle'];
const START_TIMEOUT_MS = 3000;  // 첫 영상 준비를 이 시간 이상 기다리지 않는다
const STROKE_WINDOW_MS = 150;   // 마지막으로 움직인 지 이 시간 안이어야 "쓰다듬는 중"
const HEART_EVERY_MS = 350;
const SPEECH_MS = 3000;
const MAX_DT = 0.1;
const PET_ZONES = ['head', 'chin', 'belly'];
const WATCH_HAPTIC_SFX = 'watch_alert';
// 머신이 말풍선 텍스트를 주지 않는 장면의 짧은 대사
const CLIP_LINES = {
  room_call: '냐앙~ 지금 갈게!',
  room_ball: '털실공이다냥!',
  room_churu: '츄르다냥! 냠냠~',
};
const HAPTIC_LINES = { annoy: '거긴 싫다냥...', bite: '앙! 깨물었다냥!' };

const machine = createMachine();
const player = new ClipPlayer($('video-layer'));
const Snd = new SoundEngine();

let playSeq = 0;           // play 효과를 보낼 때마다 증가 (첫 재생 실패 판정용)
let lastPlay = null;
let speechTimer = null;

// ───────── 효과 실행 (유일한 실행 지점) ─────────
function applyEffects(effects) {
  let hasSfx = false;
  let hasWatchHaptic = false;
  for (const e of effects) {
    switch (e.type) {
      case 'play': {
        if (player.clips && !player.clips[e.clip]) {
          console.warn(`[clipGame] 알 수 없는 조각: ${e.clip}`);
          if (!e.loop) queueMicrotask(() => applyEffects(machine.handle('clipEnded')));
          break;
        }
        playSeq++;
        lastPlay = player.play(e.clip, { loop: e.loop }).catch(() => 'error');
        if (CLIP_LINES[e.clip]) showSpeech(CLIP_LINES[e.clip]);
        break;
      }
      case 'fade': break; // 플레이어가 항상 200ms 크로스페이드를 한다
      case 'photo': setPhoto(e.name); break;
      case 'sfx': hasSfx = true; Snd.playSfx(e.name); break;
      case 'haptic':
        if (e.kind === 'watch') { hasWatchHaptic = true; Haptics.watchAlert(); }
        else if (e.kind === 'annoy') { Haptics.annoyTick(); showSpeech(HAPTIC_LINES.annoy); }
        else if (e.kind === 'bite') { Haptics.biteImpact(); showSpeech(HAPTIC_LINES.bite); }
        break;
      case 'speech': if (e.text) showSpeech(e.text); break;
      default: break;
    }
  }
  if (hasWatchHaptic && !hasSfx) Snd.playSfx(WATCH_HAPTIC_SFX);
}

function setPhoto(name) {
  if (name === 'annoy') photoEl.classList.add('show');
  else photoEl.classList.remove('show');
}

function showSpeech(text) {
  speechEl.textContent = text;
  speechEl.classList.add('show');
  clearTimeout(speechTimer);
  speechTimer = setTimeout(() => speechEl.classList.remove('show'), SPEECH_MS);
}

function sendEvent(name) { applyEffects(machine.handle(name)); }

player.onEnded = () => sendEvent('clipEnded');

// ───────── 시작 ─────────
async function startGame() {
  startBtn.disabled = true;
  startBtn.textContent = '불러오는 중...';
  startMsg.textContent = '';
  loadingLabel.classList.add('show');
  // unlockAndLoad는 사용자 제스처 안에서 동기적으로 호출해야 AudioContext가 열린다.
  // 오디오는 게임 시작을 막지 않는다 (느리거나 실패해도 경고만).
  Snd.unlockAndLoad().catch((e) => console.warn('[clipGame] 오디오 준비 실패', e));
  // 첫 영상만 제한 시간(START_TIMEOUT_MS) 안에서 기다리고, 나머지는 백그라운드로 계속 받는다.
  const firstReady = player.load().then(() => player.preload(FIRST_CLIPS)).catch((e) => console.warn('[clipGame] 영상 준비 실패', e));
  await Promise.race([firstReady, new Promise((resolve) => setTimeout(resolve, START_TIMEOUT_MS))]);
  player.preload(PRELOAD.filter((n) => !FIRST_CLIPS.includes(n))).catch(() => {});
  startOverlay.classList.add('hidden');
  applyEffects(machine.handle('start'));
  const mySeq = playSeq;
  const first = lastPlay;
  if (first) {
    first.then((r) => {
      if (r === 'looping' || playSeq !== mySeq) loadingLabel.classList.remove('show');
      // 자동재생이 거부됐고 그 뒤로 새 play가 없었다면 시작 화면으로 되돌린다
      if (r === 'error' && playSeq === mySeq) {
        loadingLabel.classList.remove('show');
        startMsg.textContent = '영상을 시작하지 못했어요. 다시 눌러 주세요 🐾';
        applyEffects(machine.handle('back'));
        startBtn.disabled = false;
        startBtn.textContent = '시작하기';
        startOverlay.classList.remove('hidden');
      }
    });
  }
}
startBtn.addEventListener('click', startGame);

// ───────── 버튼 ─────────
for (const btn of document.querySelectorAll('.dock button, #putdown-pill')) {
  btn.addEventListener('click', () => {
    Snd.playSfx('ui_tap');
    sendEvent(btn.dataset.event);
  });
}
soundBtn.addEventListener('click', () => {
  const on = !Snd.enabled;
  Snd.setEnabled(on);
  soundBtn.textContent = on ? '🔊' : '🔇';
});

// ───────── 터치 입력 ─────────
const pointer = { down: false, x: 0, y: 0, lastMove: -Infinity, id: null };
let forced = null; // 디버그용 강제 입력 { zone }

const inLap = () => machine.state.startsWith('LAP_');

function zoneFromY(rel) {
  // 새 lap 기준 영상(2026-12-02): 머리 y≈0.10~0.33, 앞발 0.43~0.53, 배 0.50~0.85, 뒷발 0.86~0.94
  if (rel < 0.28) return 'head';
  if (rel < 0.40) return 'chin';
  if (rel < 0.84) return 'belly';
  return 'paw';
}

stage.addEventListener('pointerdown', (ev) => {
  if (ev.target.closest('button') || startOverlay.classList.contains('hidden') === false) return;
  pointer.down = true;
  pointer.id = ev.pointerId;
  pointer.x = ev.clientX; pointer.y = ev.clientY;
  pointer.lastMove = performance.now();
  try { stage.setPointerCapture(ev.pointerId); } catch (_) { /* 합성 이벤트 등 */ }
});
stage.addEventListener('pointermove', (ev) => {
  if (!pointer.down || ev.pointerId !== pointer.id) return;
  pointer.x = ev.clientX; pointer.y = ev.clientY;
  pointer.lastMove = performance.now();
});
const release = (ev) => {
  if (ev.pointerId !== pointer.id) return;
  pointer.down = false; pointer.id = null;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

// 이번 프레임의 {stroking, zone}과 하트를 띄울 위치
function readInput(now) {
  if (!inLap()) return { stroking: false, zone: null };
  if (forced) return { stroking: true, zone: forced.zone };
  const rect = stage.getBoundingClientRect();
  const stroking = pointer.down && now - pointer.lastMove < STROKE_WINDOW_MS;
  const rel = rect.height > 0 ? (pointer.y - rect.top) / rect.height : 0;
  const zone = pointer.down ? zoneFromY(Math.min(1, Math.max(0, rel))) : null;
  return { stroking, zone };
}

let lastHeart = -Infinity;
function maybeSpawnHeart(now, input) {
  if (machine.state !== 'LAP_PETTING' || !input.stroking || !PET_ZONES.includes(input.zone)) return;
  if (now - lastHeart < HEART_EVERY_MS) return;
  lastHeart = now;
  const rect = stage.getBoundingClientRect();
  let x = pointer.x - rect.left;
  let y = pointer.y - rect.top;
  if (forced) { x = rect.width * 0.5; y = rect.height * ({ head: 0.12, chin: 0.3, belly: 0.55 }[forced.zone] ?? 0.5); }
  const h = document.createElement('div');
  h.className = 'heart';
  h.textContent = '❤';
  h.style.color = Math.random() < 0.5 ? '#ff6b81' : '#ff8fa3';
  h.style.left = `${x + (Math.random() - 0.5) * 24}px`;
  h.style.top = `${y}px`;
  h.style.setProperty('--dx', `${(Math.random() - 0.5) * 50}px`);
  h.addEventListener('animationend', () => h.remove());
  vfxLayer.appendChild(h);
}

// ───────── UI 갱신 ─────────
let shownState = null;
let shownBond = -1;
function syncUi() {
  const st = machine.state;
  if (st !== shownState) {
    shownState = st;
    const lap = st.startsWith('LAP_');
    const room = st.startsWith('ROOM_');
    dockRoom.classList.toggle('show', room);
    dockLap.classList.toggle('show', lap);
    document.body.classList.toggle('in-lap', lap);
    for (const b of dockRoom.querySelectorAll('button')) b.disabled = st !== 'ROOM_IDLE';
  }
  const bond = Math.round(machine.affection * 100);
  if (bond !== shownBond) { shownBond = bond; bondFill.style.width = `${bond}%`; }
}

// ───────── 메인 루프 ─────────
let rafId = 0;
let lastTs = 0;
function frame(ts) {
  rafId = requestAnimationFrame(frame);
  let dt = lastTs ? (ts - lastTs) / 1000 : 0;
  lastTs = ts;
  dt = Number.isFinite(dt) ? Math.min(MAX_DT, Math.max(0, dt)) : 0;

  const input = readInput(performance.now());
  const { effects, purr } = machine.tick(dt, input);
  applyEffects(effects);
  Snd.updatePurr(purr, dt);
  Haptics.tickPurr(purr, 1);
  maybeSpawnHeart(performance.now(), input);
  syncUi();
}
function startLoop() {
  if (rafId) return;
  lastTs = 0;
  rafId = requestAnimationFrame(frame);
}
function stopLoop() {
  cancelAnimationFrame(rafId);
  rafId = 0;
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    player.pause();
    Snd.stopPurr();
    try { Snd.ctx?.suspend()?.catch?.(() => {}); } catch (_) { /* 오디오 미준비 */ }
    stopLoop();
  } else {
    try { Snd.ctx?.resume()?.catch?.(() => {}); } catch (_) { /* 오디오 미준비 */ }
    player.resume();
    startLoop();
  }
});

// ───────── 스모크 테스트용 ─────────
window.__clipDebug = {
  getState: () => ({ state: machine.state, affection: machine.affection }),
  send: (event) => sendEvent(event),
  stroke: (zone, seconds) => new Promise((resolve) => {
    forced = { zone };
    setTimeout(() => { forced = null; resolve(); }, Math.max(0, seconds) * 1000);
  }),
};

syncUi();
startLoop();
