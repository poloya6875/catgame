// 실사 영상 조각(clip) 게임의 순수 상태 머신.
// DOM / Date.now / setTimeout 없음: 시간은 tick(dtSec) 누적으로만 흐른다.
// 이벤트와 프레임 입력을 받아 "효과(effects)"만 돌려주고, 실행은 플레이어/페이지가 맡는다.

export const STATES = ['MENU', 'ROOM_IDLE', 'ROOM_CALL', 'ROOM_BALL', 'ROOM_CHURU', 'LAP_ENTER', 'LAP_PETTING', 'LAP_WATCH', 'LAP_BITE', 'LAP_EXIT'];

export const TUNING = {
  watchDelaySec: 10,      // 쓰다듬지 않고 이만큼 지나면 고양이가 쳐다본다
  watchWindowSec: 6,      // 쳐다보는 동안 이 시간 안에 달래지 못하면 문다
  careRate: 0.25,         // LAP_WATCH에서 stroking 1초당 달래기 진행량 (1이 되면 복귀)
  petRate: 0.06,          // 쓰다듬기 1초당 호감도 증가
  annoyRate: 0.5,         // 발 쓰다듬기 1초당 짜증 증가 (1이 되면 문다)
  biteAffectionLoss: 0.1, // 물릴 때 호감도 감소
  minAffection: 0,
  biteMaxSec: 5.0,        // 폴백: lap_bite 클립(3.6s)+로드/크로스페이드보다 길게. clipEnded가 오지 않을 때만 이 시간 뒤 물기 종료
};

// 골골송 세기 변화율(초당): 쓰다듬는 동안 상승, 멈추면 감소.
const PURR_RISE = 2.0;
const PURR_DECAY = 1.0;
// 발에서 손을 떼면 짜증 게이지가 이 배율로 빠진다 (annoyRate 대비).
const ANNOY_DRAIN_MUL = 2;
const INITIAL_AFFECTION = 0.2;
const PET_ZONES = ['head', 'chin', 'belly'];
const WATCH_SPEECH = '...냥? 왜 안 쓰다듬어 줘?';

const play = (clip, loop) => ({ type: 'play', clip, loop });
const fade = (ms) => ({ type: 'fade', ms });
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createMachine() {
  let state = 'MENU';
  let affection = INITIAL_AFFECTION;
  let purr = 0;
  let idleSec = 0;      // LAP_PETTING에서 쓰다듬지 않은 누적 시간
  let watchSec = 0;     // LAP_WATCH 진입 후 경과 시간
  let care = 0;         // LAP_WATCH 달래기 진행량 0~1
  let biteSec = 0;      // LAP_BITE 진입 후 경과 시간
  let annoyMeter = 0;
  let annoyActive = false; // photo annoy를 내보낸 상태인가

  const resetLapTimers = () => { idleSec = 0; watchSec = 0; care = 0; biteSec = 0; annoyMeter = 0; annoyActive = false; };

  // annoy 사진이 켜져 있으면 끄는 효과를 한 번만 돌려준다.
  function clearAnnoy(effects) {
    if (annoyActive) { annoyActive = false; effects.push({ type: 'photo', name: null }); }
  }

  function enterPetting(ms, effects) {
    state = 'LAP_PETTING';
    resetLapTimers();
    effects.push(fade(ms), play('lap_idle', true));
  }

  function enterWatch(effects) {
    state = 'LAP_WATCH';
    watchSec = 0;
    care = 0;
    effects.push(play('lap_watch', false), { type: 'haptic', kind: 'watch' }, { type: 'speech', text: WATCH_SPEECH });
  }

  function enterBite(effects) {
    clearAnnoy(effects);
    state = 'LAP_BITE';
    biteSec = 0;
    annoyMeter = 0;
    affection = Math.max(TUNING.minAffection, affection - TUNING.biteAffectionLoss);
    effects.push(play('lap_bite', false), { type: 'haptic', kind: 'bite' }, { type: 'sfx', name: 'bite_chomp' });
  }

  function handle(event) {
    const fx = [];
    const inLap = state === 'LAP_PETTING' || state === 'LAP_WATCH' || state === 'LAP_BITE';

    if (event === 'back') {
      clearAnnoy(fx);
      state = 'MENU';
      purr = 0;
      resetLapTimers();
      return fx;
    }
    switch (event) {
      case 'start':
        if (state !== 'MENU') return fx;
        state = 'ROOM_IDLE';
        fx.push(play('room_idle', true));
        return fx;
      case 'call':
      case 'ball':
      case 'churu': {
        if (state !== 'ROOM_IDLE') return fx;
        const next = { call: 'ROOM_CALL', ball: 'ROOM_BALL', churu: 'ROOM_CHURU' }[event];
        state = next;
        fx.push(play('room_' + event, false));
        return fx;
      }
      case 'clipEnded':
        if (state === 'ROOM_CALL') {
          // LAP_ENTER는 한 호출 안에서 지나가는 과도 상태
          state = 'LAP_ENTER';
          enterPetting(400, fx);
        } else if (state === 'ROOM_BALL' || state === 'ROOM_CHURU') {
          state = 'ROOM_IDLE';
          fx.push(play('room_idle', true));
        } else if (state === 'LAP_BITE') {
          enterPetting(200, fx);
        }
        // LAP_WATCH의 clipEnded는 마지막 프레임에 머무르므로 무시
        return fx;
      case 'putDown':
        if (!inLap) return fx;
        clearAnnoy(fx);
        purr = 0;
        resetLapTimers();
        state = 'ROOM_IDLE'; // LAP_EXIT는 한 호출 안에서 지나가는 과도 상태
        fx.push(fade(400), play('room_idle', true));
        return fx;
      default:
        return fx;
    }
  }

  function tick(dtSec, input) {
    const fx = [];
    const stroking = !!(input && input.stroking);
    const zone = input ? input.zone : null;
    const petting = stroking && PET_ZONES.includes(zone);

    if (state === 'LAP_PETTING') {
      if (petting) {
        affection = clamp01(affection + TUNING.petRate * dtSec);
        purr = clamp01(purr + PURR_RISE * dtSec);
      } else {
        purr = clamp01(purr - PURR_DECAY * dtSec);
      }
      idleSec = stroking ? 0 : idleSec + dtSec;

      if (stroking && zone === 'paw') {
        if (!annoyActive) {
          annoyActive = true;
          fx.push({ type: 'photo', name: 'annoy' }, { type: 'haptic', kind: 'annoy' });
        }
        annoyMeter += TUNING.annoyRate * dtSec;
        if (annoyMeter >= 1) enterBite(fx);
      } else {
        clearAnnoy(fx);
        annoyMeter = Math.max(0, annoyMeter - TUNING.annoyRate * ANNOY_DRAIN_MUL * dtSec);
      }

      if (state === 'LAP_PETTING' && idleSec >= TUNING.watchDelaySec) enterWatch(fx);
    } else if (state === 'LAP_WATCH') {
      purr = clamp01(purr - PURR_DECAY * dtSec);
      watchSec += dtSec;
      if (stroking) care += TUNING.careRate * dtSec;
      if (care >= 1) enterPetting(200, fx);
      else if (watchSec >= TUNING.watchWindowSec) enterBite(fx);
    } else if (state === 'LAP_BITE') {
      purr = clamp01(purr - PURR_DECAY * dtSec);
      biteSec += dtSec;
      if (biteSec >= TUNING.biteMaxSec) enterPetting(200, fx);
    } else {
      purr = 0;
    }
    return { effects: fx, purr };
  }

  return {
    get state() { return state; },
    get affection() { return affection; },
    handle,
    tick,
  };
}
