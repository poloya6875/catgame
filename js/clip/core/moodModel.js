// 쓰다듬기 감정 모델(순수): 존별 싫증, 과자극, 호감(joy), 기분, 링 색, 경고/한숨/잠금 신호.
// DOM·Date·난수 없음. 시간은 step의 dt와 nowSec(초)로만 흐른다.
import { KKAMI } from '../data/kkami.js';

// 오래 만지면 "질려서 잠그는" 존과, "경고 → 깨물기"로 가는 존.
const CALM_ZONES = ['head', 'chin', 'chest'];
const WARN_ZONES = ['belly', 'flank', 'paw'];
const MAX_DT = 0.1;
const SIGH_RESET = 0.5;       // 싫증이 이 아래로 내려가면 한숨을 다시 쉴 수 있다
const GRUMPY_WARNS = 2;
const GRUMPY_WITHIN_SEC = 30;
const INITIAL_JOY = 0.2;
const PURR_RISE = 2.0;
const PURR_DECAY = 1.0;
const SPEED_GAIN = { slow: 1.0, normal: 0.6, fast: 0, still: 0.4 };

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function createMoodModel(data = KKAMI) {
  const T = data.tuning;
  const zoneNames = Object.keys(data.zones);
  const tire = Object.fromEntries(zoneNames.map((z) => [z, 0]));
  const lockUntil = Object.fromEntries(zoneNames.map((z) => [z, -Infinity]));
  const sighed = Object.fromEntries(zoneNames.map((z) => [z, false]));
  let warnArmed = true;
  let overstim = 0;
  let joy = INITIAL_JOY;
  let purr = 0;
  let mood = 'cozy';       // 'cozy' | 'sulk' | 'grumpy'
  let moodUntil = Infinity;
  let warnTimes = [];
  let lastZone = null;
  let lastNow = 0;

  function setMood(next, until) {
    mood = next;
    moodUntil = until;
  }

  function fireWarn(zone, now, signals) {
    if (!warnArmed) return;
    warnArmed = false;
    signals.push({ type: 'warn', zone });
    warnTimes = warnTimes.filter((t) => now - t <= GRUMPY_WITHIN_SEC);
    warnTimes.push(now);
    if (warnTimes.length >= GRUMPY_WARNS && mood !== 'sulk') setMood('grumpy', now + T.grumpySec);
  }

  function step(dtRaw, input, nowRaw) {
    const dt = Number.isFinite(dtRaw) ? Math.min(MAX_DT, Math.max(0, dtRaw)) : 0;
    const now = Number.isFinite(nowRaw) ? nowRaw : lastNow;
    lastNow = now;
    if (mood !== 'cozy' && now >= moodUntil) setMood('cozy', Infinity);

    const inp = input || {};
    const zone = typeof inp.zone === 'string' && data.zones[inp.zone] ? inp.zone : null;
    const speedClass = SPEED_GAIN[inp.speedClass] !== undefined ? inp.speedClass : 'slow';
    const holdSec = Number.isFinite(inp.holdSec) ? inp.holdSec : 0;
    const stroking = !!inp.stroking && zone !== null;
    const locked = zone !== null && now < lockUntil[zone];
    const active = stroking && !locked;
    const signals = [];
    if (stroking) lastZone = zone;

    // 존별 싫증: 만지는 존은 오르고, 나머지(잠긴 존 포함)는 회복한다.
    for (const z of zoneNames) {
      if (active && z === zone) {
        let mul = mood === 'grumpy' ? 1.8 : 1;
        if (speedClass === 'still' || holdSec >= 1) mul *= 0.5;
        tire[z] += data.zones[z].tireRate * dt * mul;
      } else {
        tire[z] -= T.recoverRate * dt;
      }
      tire[z] = clamp01(tire[z]);
      if (tire[z] < SIGH_RESET) sighed[z] = false;
    }

    // 호감(joy)과 골골송(purr)
    let happy = false;
    if (active) {
      const zd = data.zones[zone];
      let gain = T.petRate * zd.gain * SPEED_GAIN[speedClass] * dt;
      if (inp.circle && (zone === 'head' || zone === 'chin')) gain *= 1.5;
      if (mood === 'sulk') gain *= 0.5;
      if (gain > 0) { joy = clamp01(joy + gain); happy = true; }
      purr = clamp01(purr + (zd.pet ? PURR_RISE : -PURR_DECAY) * dt);
    } else {
      purr = clamp01(purr - PURR_DECAY * dt);
    }

    // 존 신호
    if (active) {
      if (CALM_ZONES.includes(zone)) {
        if (tire[zone] >= 1) {
          lockUntil[zone] = now + T.lockSec;
          signals.push({ type: 'lock', zone });
        } else if (tire[zone] >= T.tireYellow && !sighed[zone]) {
          sighed[zone] = true;
          signals.push({ type: 'sigh', zone });
        }
      } else if (WARN_ZONES.includes(zone) && tire[zone] >= T.tireYellow) {
        fireWarn(zone, now, signals);
      }
      // 과자극(너무 빠른 문지르기)
      overstim = clamp01(overstim + (speedClass === 'fast' ? T.overstimRise : -T.overstimDecay) * dt);
      if (overstim >= 1) {
        overstim = 0.5;
        fireWarn(zone, now, signals);
      }
    } else {
      overstim = clamp01(overstim - T.overstimDecay * dt);
    }

    return { signals, purr, happy };
  }

  const ringFor = (z) => {
    if (z !== null && lastNow < lockUntil[z]) return 'gray';
    const t = z === null ? 0 : tire[z];
    if (t < 0.4) return 'pink';
    if (t < T.tireYellow) return 'yellow';
    return 'orange';
  };

  return {
    step,
    get view() {
      return { zone: lastZone, tire: lastZone === null ? 0 : tire[lastZone], ring: ringFor(lastZone), mood, joy };
    },
    get joy() { return joy; },
    set joy(v) { joy = clamp01(Number.isFinite(v) ? v : joy); },
    warnWindow() { return mood === 'grumpy' ? T.grumpyWarnWindowSec : T.warnWindowSec; },
    // 용서: 그 존의 싫증을 절반으로, 과자극을 0으로, 경고를 다시 걸 수 있게 한다.
    forgive(zone) {
      if (zone && tire[zone] !== undefined) tire[zone] *= 0.5;
      overstim = 0;
      warnArmed = true;
    },
    // 깨묾: 호감 감소, 모든 싫증 초기화, 삐짐 sulkSec초.
    bitten(nowSec) {
      const now = Number.isFinite(nowSec) ? nowSec : lastNow;
      joy = Math.max(T.minAffection, joy - T.biteAffectionLoss);
      for (const z of zoneNames) tire[z] = 0;
      overstim = 0;
      warnArmed = true;
      setMood('sulk', now + T.sulkSec);
    },
    // 장면이 바뀔 때(내려놓기 등): 싫증·잠금·골골송을 비운다. 호감과 기분은 유지.
    reset() {
      for (const z of zoneNames) { tire[z] = 0; lockUntil[z] = -Infinity; sighed[z] = false; }
      overstim = 0;
      warnArmed = true;
      purr = 0;
      lastZone = null;
    },
  };
}
