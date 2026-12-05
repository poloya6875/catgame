// 실사 영상 조각(clip) 게임의 순수 상태 머신(방/무릎 "흐름").
// DOM / Date.now / setTimeout 없음: 시간은 tick(dtSec) 누적으로만 흐른다.
// 이벤트와 프레임 입력을 받아 "효과(effects)"만 돌려주고, 실행은 플레이어/페이지가 맡는다.
// 싫증·호감·기분은 core/moodModel.js, 클립 이름·대사·수치는 data/kkami.js 가 맡는다.
import { KKAMI } from './data/kkami.js';
import { createMoodModel } from './core/moodModel.js';
import { levelForBp, levelProgress } from './core/bond.js';

export const STATES = ['MENU', 'ROOM_IDLE', 'ROOM_CALL', 'ROOM_BALL', 'ROOM_CHURU', 'LAP_ENTER', 'LAP_PETTING', 'LAP_WATCH', 'LAP_WARN', 'LAP_BITE', 'LAP_EXIT'];
export const TUNING = KKAMI.tuning;

const LAP_STATES = ['LAP_PETTING', 'LAP_WATCH', 'LAP_WARN', 'LAP_BITE'];
const LOST_FORGIVE_SEC = 0.25;   // 경고 중 이만큼 손을 떼거나 다른 곳을 만지면 용서
const HAPPY_BP_EVERY_SEC = 5;    // 편안하게 쓰다듬은 시간이 이만큼 쌓일 때마다 BP +1
const EVENT_INTENT = { call: 'CALL', ball: 'PLAY_BALL', churu: 'TREAT' };
const EVENT_STATE = { call: 'ROOM_CALL', ball: 'ROOM_BALL', churu: 'ROOM_CHURU' };

const fade = (ms) => ({ type: 'fade', ms });
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

export function createMachine(opts = {}) {
  const data = opts.data || KKAMI;
  const T = data.tuning;
  const available = Array.isArray(opts.clips) ? new Set(opts.clips) : null;
  const mood = createMoodModel(data);

  let state = 'MENU';
  let bp = Math.max(0, num(opts.bp));
  let nowSec = 0;       // tick으로 흐르는 머신 시계
  let idleSec = 0;      // LAP_PETTING에서 쓰다듬지 않은 누적 시간
  let watchSec = 0;     // LAP_WATCH 진입 후 경과 시간
  let care = 0;         // LAP_WATCH 달래기 진행량 0~1
  let biteSec = 0;      // LAP_BITE 진입 후 경과 시간
  let warnSec = 0;      // LAP_WARN 진입 후 경과 시간
  let lostSec = 0;      // LAP_WARN 중 같은 곳을 만지지 않은 누적 시간
  let warnZone = null;
  let enterSec = 0;
  let landed = false;
  let exitSec = 0;
  let happySec = 0;
  const lineIdx = {};   // 대사 키별 순환 카운터(난수 없음)

  const resetLapTimers = () => { idleSec = 0; watchSec = 0; care = 0; biteSec = 0; warnSec = 0; lostSec = 0; warnZone = null; happySec = 0; };

  // 의도 → 클립 이름. 대체 순서에서 사용할 수 있는 첫 이름(없으면 맨 앞 이름)
  const chain = (intent) => data.intents[intent] || [];
  const clipFor = (intent) => {
    const names = chain(intent);
    if (!available) return names[0];
    return names.find((n) => available.has(n)) ?? names[0];
  };
  const hasPrimary = (intent) => !available || available.has(chain(intent)[0]);
  const play = (intent, loop) => ({ type: 'play', clip: clipFor(intent), loop });

  function say(key, moodName, priority) {
    const lines = data.lines[key] || [''];
    const i = lineIdx[key] || 0;
    lineIdx[key] = i + 1;
    return { type: 'speech', text: lines[i % lines.length], mood: moodName, priority };
  }

  // 큰 dt(느린 프레임, 테스트)도 모델이 0.1초 단위로 나눠 처리하게 한다. 신호는 모두 모은다.
  function stepMood(dt, input) {
    const signals = [];
    let purr = 0;
    let happy = false;
    let remaining = Math.min(dt, 60);
    let t = nowSec - remaining;
    do {
      const d = Math.min(0.1, remaining);
      t += d;
      remaining -= d;
      const r = mood.step(d, input, t);
      signals.push(...r.signals);
      purr = r.purr;
      happy = happy || r.happy;
    } while (remaining > 1e-9);
    return { signals, purr, happy };
  }

  function addBp(delta, reason, effects) {
    const before = levelForBp(bp);
    bp += delta;
    effects.push({ type: 'bp', delta, reason });
    const after = levelForBp(bp);
    if (after > before) effects.push({ type: 'levelup', level: after }, say('levelup', 'happy', 2));
  }

  function enterPetting(ms, effects) {
    state = 'LAP_PETTING';
    resetLapTimers();
    effects.push(fade(ms), play('IDLE_LAP', true));
  }

  function enterWatch(effects) {
    state = 'LAP_WATCH';
    watchSec = 0;
    care = 0;
    effects.push(play('WATCH', false), { type: 'haptic', kind: 'watch' }, say('watch', 'sulk', 2));
  }

  function enterWarn(zone, effects) {
    state = 'LAP_WARN';
    warnSec = 0;
    lostSec = 0;
    warnZone = zone;
    effects.push(play('WARN', false), { type: 'haptic', kind: 'watch' }, { type: 'sfx', name: 'watch_alert' }, say('warn', 'grumpy', 3));
  }

  function enterBite(effects) {
    state = 'LAP_BITE';
    biteSec = 0;
    warnSec = 0;
    mood.bitten(nowSec);
    effects.push(play('BITE', false), { type: 'haptic', kind: 'bite' }, { type: 'sfx', name: 'bite_chomp' }, say('bite', 'grumpy', 3));
  }

  function forgive(effects) {
    mood.forgive(warnZone);
    state = 'LAP_PETTING';
    resetLapTimers();
    effects.push(fade(400), play('IDLE_LAP', true), say('forgive', 'happy', 2), { type: 'sfx', name: 'trill_select' });
    addBp(T.forgiveBp, 'forgive', effects);
  }

  function enterRoom(effects) {
    state = 'ROOM_IDLE';
    effects.push(fade(400), play('IDLE_ROOM', true));
  }

  function handle(event) {
    const fx = [];

    if (event === 'back') {
      state = 'MENU';
      mood.reset();
      resetLapTimers();
      return fx;
    }
    switch (event) {
      case 'start':
        if (state !== 'MENU') return fx;
        state = 'ROOM_IDLE';
        fx.push(play('IDLE_ROOM', true));
        return fx;
      case 'call':
      case 'ball':
      case 'churu': {
        if (state !== 'ROOM_IDLE') return fx;
        state = EVENT_STATE[event];
        fx.push(play(EVENT_INTENT[event], false), say(event, 'happy', 1));
        return fx;
      }
      case 'clipEnded':
        if (state === 'ROOM_CALL') {
          if (hasPrimary('ENTER_LAP')) {
            state = 'LAP_ENTER';
            enterSec = 0;
            landed = false;
            fx.push({ type: 'fx', name: 'jump_launch' }, play('ENTER_LAP', false));
          } else {
            state = 'LAP_ENTER'; // 점프 클립이 없으면 이 호출 안에서 바로 지나간다
            enterPetting(400, fx);
            addBp(1, 'arrive', fx);
          }
        } else if (state === 'LAP_ENTER') {
          enterPetting(200, fx);
          addBp(1, 'arrive', fx);
        } else if (state === 'ROOM_BALL' || state === 'ROOM_CHURU') {
          state = 'ROOM_IDLE';
          fx.push(play('IDLE_ROOM', true));
        } else if (state === 'LAP_BITE') {
          enterPetting(200, fx);
        } else if (state === 'LAP_EXIT') {
          enterRoom(fx);
        }
        // LAP_WATCH / LAP_WARN의 clipEnded는 마지막 프레임에 머무르므로 무시
        return fx;
      case 'putDown':
        if (!LAP_STATES.includes(state)) return fx;
        mood.reset();
        resetLapTimers();
        if (hasPrimary('EXIT_LAP')) {
          state = 'LAP_EXIT';
          exitSec = 0;
          fx.push(play('EXIT_LAP', false));
        } else {
          enterRoom(fx); // 내려가는 클립이 없으면 바로 거실로
        }
        return fx;
      default:
        return fx;
    }
  }

  function tick(dtRaw, inputRaw) {
    const fx = [];
    const dt = Math.max(0, num(dtRaw));
    nowSec += dt;
    const inp = inputRaw || {};
    const stroking = !!inp.stroking;
    const zone = typeof inp.zone === 'string' ? inp.zone : null;
    let purr = 0;

    if (state === 'LAP_PETTING') {
      const r = stepMood(dt, { stroking, zone, speedClass: inp.speedClass, holdSec: inp.holdSec, circle: inp.circle });
      purr = r.purr;
      idleSec = stroking ? 0 : idleSec + dt;
      if (r.happy) {
        happySec += dt;
        while (happySec >= HAPPY_BP_EVERY_SEC) { happySec -= HAPPY_BP_EVERY_SEC; addBp(1, 'happy', fx); }
      }
      for (const s of r.signals) {
        if (state !== 'LAP_PETTING') break;
        if (s.type === 'warn') enterWarn(s.zone, fx);
        else if (s.type === 'sigh') fx.push(say('sigh', 'sulk', 1));
        else if (s.type === 'lock') fx.push(say('lock', 'sulk', 1));
      }
      if (state === 'LAP_PETTING' && idleSec >= T.watchDelaySec) enterWatch(fx);
    } else if (state === 'LAP_WARN') {
      const r = stepMood(dt, { stroking, zone, speedClass: inp.speedClass, holdSec: inp.holdSec, circle: inp.circle });
      purr = r.purr;
      warnSec += dt;
      const same = stroking && zone === warnZone;
      lostSec = same ? 0 : lostSec + dt;
      if (lostSec >= LOST_FORGIVE_SEC) forgive(fx);
      else if (same && warnSec >= mood.warnWindow()) enterBite(fx);
    } else if (state === 'LAP_WATCH') {
      purr = stepMood(dt, null).purr;
      watchSec += dt;
      if (stroking) care += T.careRate * dt;
      if (care >= 1) enterPetting(200, fx);
      else if (watchSec >= T.watchWindowSec) enterBite(fx);
    } else if (state === 'LAP_BITE') {
      purr = stepMood(dt, null).purr;
      biteSec += dt;
      if (biteSec >= T.biteMaxSec) enterPetting(200, fx);
    } else if (state === 'LAP_ENTER') {
      purr = stepMood(dt, null).purr;
      enterSec += dt;
      if (!landed && enterSec >= T.landAtSec) {
        landed = true;
        fx.push({ type: 'fx', name: 'land' }, say('land', 'happy', 2), { type: 'sfx', name: 'meow_happy' });
      }
      if (enterSec >= T.enterMaxSec) {
        enterPetting(200, fx);
        addBp(1, 'arrive', fx);
      }
    } else if (state === 'LAP_EXIT') {
      purr = stepMood(dt, null).purr;
      exitSec += dt;
      if (exitSec >= T.exitMaxSec) enterRoom(fx);
    }
    return { effects: fx, purr };
  }

  return {
    get state() { return state; },
    get affection() { return mood.joy; },
    get bp() { return bp; },
    get view() { return { ...mood.view, bp, level: levelForBp(bp), levelProgress: levelProgress(bp) }; },
    handle,
    tick,
  };
}
