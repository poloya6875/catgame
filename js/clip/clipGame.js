// 실사 영상 조각 게임: 상태 머신(clipMachine) + 영상 플레이어(clipPlayer) + 사운드/햅틱을 DOM에 연결한다.
// 효과 실행은 applyEffects() 하나로 모으고, 메인 루프는 입력을 읽어 machine.tick만 호출한다.
import { createMachine } from './clipMachine.js';
import { ClipPlayer } from './clipPlayer.js';
import { createGesture } from './core/gesture.js';
import { zoneAt, createZoneTracker } from './core/zones.js';
import { createSave } from './save.js';
import { createUi } from './ui.js';
import { SoundEngine, Haptics } from '../audioHaptics.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const startOverlay = $('start-overlay');
const startBtn = $('start-btn');
const startMsg = $('start-msg');
const loadingLabel = $('loading-label');
const soundBtn = $('sound-btn');
const dockRoom = $('dock-room');
const dockLap = $('dock-lap');

const PRELOAD = ['room_idle', 'room_call', 'room_ball', 'room_churu', 'lap_idle', 'lap_watch', 'lap_bite', 'lap_enter', 'lap_exit'];
const FIRST_CLIPS = ['room_idle'];
const START_TIMEOUT_MS = 3000;  // 첫 영상 준비를 이 시간 이상 기다리지 않는다
const HEART_EVERY_MS = 350;
const SAVE_EVERY_MS = 10000;
const MAX_DT = 0.1;
const HOLD_AS_PRESS_SEC = 1;    // 이 시간 이상 정지해야 "꾹 누르기"로 친다(잠깐 멈춤은 천천히 쓰다듬기)
const HEART_ZONES = ['head', 'chin', 'chest', 'belly'];
const FORCED_Y = { head: 0.12, chin: 0.34, chest: 0.45, belly: 0.65, flank: 0.65, paw: 0.9 };
const WATCH_HAPTIC_SFX = 'watch_alert';

function safeStorage() {
  try { return window.localStorage; } catch (_) { return null; } // 사생활 보호 모드 등
}
const save = createSave(safeStorage());

const player = new ClipPlayer($('video-layer'));
const Snd = new SoundEngine();
const ui = createUi({
  stage, speech: $('speech'), ring: $('ring'), hand: $('hand'), level: $('level'), bondFill: $('bond-fill'),
  videoLayer: $('video-layer'), vfxLayer: $('vfx-layer'),
});
const gesture = createGesture();
const zoneTracker = createZoneTracker();

let machine = createMachine({ bp: save.data.cats.kkami.bp });
let playSeq = 0;           // play 효과를 보낼 때마다 증가 (첫 재생 실패 판정용)
let lastPlay = null;

Snd.setEnabled(save.data.settings.sound);
soundBtn.textContent = save.data.settings.sound ? '🔊' : '🔇';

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
        break;
      }
      case 'fade': break; // 플레이어가 항상 200ms 크로스페이드를 한다
      case 'sfx': hasSfx = true; Snd.playSfx(e.name); break;
      case 'haptic':
        if (e.kind === 'watch') { hasWatchHaptic = true; Haptics.watchAlert(); }
        else if (e.kind === 'annoy') Haptics.annoyTick();
        else if (e.kind === 'bite') { Haptics.biteImpact(); save.update((d) => { d.cats.kkami.bites += 1; }); }
        break;
      case 'speech': if (e.text) ui.showCaption({ text: e.text, mood: e.mood, priority: e.priority }); break;
      case 'fx':
        if (e.name === 'jump_launch') { ui.fx('jump_launch'); Snd.playSfx('trill_select', 1.2); }
        else if (e.name === 'land') {
          ui.fx('land');
          ui.burstHearts(5);
          try { navigator.vibrate?.(30); } catch (_) { /* 진동 미지원 */ }
        }
        break;
      case 'bp':
        save.update((d) => { d.cats.kkami.bp = machine.bp; });
        break;
      case 'levelup': save.flush(); break;
      default: break;
    }
  }
  if (hasWatchHaptic && !hasSfx) Snd.playSfx(WATCH_HAPTIC_SFX);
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
  const firstReady = player.load().then(() => {
    // 조각 목록을 알면 머신이 없는 조각(옛 캐시의 clips.json)을 대체 클립으로 풀 수 있다. 아직 메뉴일 때만 교체한다.
    if (machine.state === 'MENU' && player.clips) machine = createMachine({ clips: Object.keys(player.clips), bp: save.data.cats.kkami.bp });
    return player.preload(FIRST_CLIPS);
  }).catch((e) => console.warn('[clipGame] 영상 준비 실패', e));
  await Promise.race([firstReady, new Promise((resolve) => setTimeout(resolve, START_TIMEOUT_MS))]);
  player.preload(PRELOAD.filter((n) => !FIRST_CLIPS.includes(n))).catch(() => {});
  startOverlay.classList.add('hidden');
  save.update((d) => { d.cats.kkami.plays += 1; d.cats.kkami.lastPlayed = Math.floor(Date.now() / 1000); });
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
        save.flush();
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
  save.update((d) => { d.settings.sound = on; });
  save.flush();
});

// ───────── 터치 입력 ─────────
const pointer = { down: false, x: 0, y: 0, id: null };
let forced = null; // 디버그용 강제 입력 { zone, speedClass }

const inLap = () => machine.state.startsWith('LAP_');
const nowSec = () => performance.now() / 1000;

function pushSample(ev) {
  const rect = stage.getBoundingClientRect();
  if (rect.height > 0) gesture.push(nowSec(), (ev.clientX - rect.left) / rect.height, (ev.clientY - rect.top) / rect.height);
}

stage.addEventListener('pointerdown', (ev) => {
  if (ev.target.closest('button') || startOverlay.classList.contains('hidden') === false) return;
  pointer.down = true;
  pointer.id = ev.pointerId;
  pointer.x = ev.clientX; pointer.y = ev.clientY;
  gesture.reset();
  pushSample(ev);
  try { stage.setPointerCapture(ev.pointerId); } catch (_) { /* 합성 이벤트 등 */ }
});
stage.addEventListener('pointermove', (ev) => {
  if (!pointer.down || ev.pointerId !== pointer.id) return;
  pointer.x = ev.clientX; pointer.y = ev.clientY;
  pushSample(ev);
});
const release = (ev) => {
  if (ev.pointerId !== pointer.id) return;
  pointer.down = false; pointer.id = null;
  gesture.reset();
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);

// 이번 프레임의 입력: 손가락이 닿아 있으면 쓰다듬는 중(꾹 누르기도 포함)
function readInput() {
  if (!inLap()) { zoneTracker.update(null); return { stroking: false, zone: null }; }
  if (forced) return { stroking: true, zone: forced.zone, speedClass: forced.speedClass || 'slow', holdSec: 0, circle: false };
  if (!pointer.down) { zoneTracker.update(null); return { stroking: false, zone: null }; }
  const rect = stage.getBoundingClientRect();
  const relX = rect.width > 0 ? (pointer.x - rect.left) / rect.width : 0.5;
  const relY = rect.height > 0 ? (pointer.y - rect.top) / rect.height : 0.5;
  const zone = zoneTracker.update(zoneAt(relX, relY));
  const g = gesture.frame(nowSec());
  const speedClass = g.speedClass === 'still' && g.holdSec < HOLD_AS_PRESS_SEC ? 'slow' : g.speedClass;
  return { stroking: true, zone, speedClass, holdSec: g.holdSec, circle: g.circle };
}

// 손가락(또는 디버그 강제 입력)의 스테이지 안 좌표
function fingerPos() {
  const rect = stage.getBoundingClientRect();
  if (forced) return { x: rect.width * 0.5, y: rect.height * (FORCED_Y[forced.zone] ?? 0.5), active: true };
  return { x: pointer.x - rect.left, y: pointer.y - rect.top, active: pointer.down };
}

let lastHeart = -Infinity;
function maybeSpawnHeart(now, input, pos) {
  if (machine.state !== 'LAP_PETTING' || !input.stroking || !HEART_ZONES.includes(input.zone) || input.speedClass === 'fast') return;
  if (now - lastHeart < HEART_EVERY_MS) return;
  lastHeart = now;
  ui.heart(pos.x, pos.y);
}

// ───────── UI 갱신 ─────────
let shownState = null;
let shownBond = -1;
let shownLevel = -1;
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
  if (bond !== shownBond) { shownBond = bond; ui.setJoy(machine.affection); }
  const level = machine.view.level;
  if (level !== shownLevel) { shownLevel = level; ui.setLevel(level); }
}

const TOUCH_STATES = ['LAP_PETTING', 'LAP_WARN', 'LAP_WATCH', 'LAP_BITE'];
function drawFinger(pos) {
  const st = machine.state;
  const show = pos.active && TOUCH_STATES.includes(st);
  ui.setRing(machine.view, pos.x, pos.y, show && (st === 'LAP_PETTING' || st === 'LAP_WARN'));
  ui.setHand(pos.x, pos.y, show, st === 'LAP_BITE');
}

// ───────── 메인 루프 ─────────
let rafId = 0;
let lastTs = 0;
function frame(ts) {
  rafId = requestAnimationFrame(frame);
  let dt = lastTs ? (ts - lastTs) / 1000 : 0;
  lastTs = ts;
  dt = Number.isFinite(dt) ? Math.min(MAX_DT, Math.max(0, dt)) : 0;

  const now = performance.now();
  const input = readInput();
  const { effects, purr } = machine.tick(dt, input);
  applyEffects(effects);
  Snd.updatePurr(purr, dt);
  Haptics.tickPurr(purr, 1);
  const pos = fingerPos();
  maybeSpawnHeart(now, input, pos);
  drawFinger(pos);
  ui.update(now);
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

const saveTimer = setInterval(() => save.flush(), SAVE_EVERY_MS);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save.flush();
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
window.addEventListener('pagehide', () => save.flush());

// ───────── 스모크 테스트용 ─────────
window.__clipDebug = {
  getState: () => ({ state: machine.state, affection: machine.affection, bp: machine.bp, level: machine.view.level, mood: machine.view.mood }),
  send: (event) => sendEvent(event),
  stroke: (zone, seconds, opts = {}) => new Promise((resolve) => {
    forced = { zone, speedClass: opts.speedClass };
    setTimeout(() => { forced = null; resolve(); }, Math.max(0, seconds) * 1000);
  }),
  flushSave: () => save.flush(),
};

syncUi();
startLoop();
void saveTimer;
