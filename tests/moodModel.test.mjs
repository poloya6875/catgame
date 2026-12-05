import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMoodModel } from '../web/js/clip/core/moodModel.js';

// 0.1초 단위로 sec초 동안 같은 입력을 넣고, 모든 신호를 모아 돌려준다.
function drive(m, sec, input, t0 = 0) {
  const signals = [];
  let last = null;
  const steps = Math.round(sec / 0.1);
  for (let i = 1; i <= steps; i++) {
    last = m.step(0.1, input, t0 + i * 0.1);
    signals.push(...last.signals);
  }
  return { signals, last, t: t0 + steps * 0.1 };
}
const stroke = (zone, extra = {}) => ({ stroking: true, zone, ...extra });
const of = (signals, type) => signals.filter((s) => s.type === type);

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('belly: 3.4초까지 경고 없음, 3.6초 안에 warn(belly) 정확히 1회', () => {
  const m = createMoodModel();
  assert.equal(of(drive(m, 3.4, stroke('belly')).signals, 'warn').length, 0);
  const more = drive(m, 0.2, stroke('belly'), 3.4);
  assert.deepEqual(of(more.signals, 'warn'), [{ type: 'warn', zone: 'belly' }]);
});

test('paw: 0.8초 안에 warn(paw), 경고 뒤 forgive 전에는 추가 warn 없음, forgive 후 다시 warn', () => {
  const m = createMoodModel();
  const a = drive(m, 0.8, stroke('paw'));
  assert.deepEqual(of(a.signals, 'warn'), [{ type: 'warn', zone: 'paw' }]);
  const b = drive(m, 2, stroke('paw'), a.t);
  assert.equal(of(b.signals, 'warn').length, 0);
  m.forgive('paw');
  const c = drive(m, 0.5, stroke('paw'), b.t);
  assert.equal(of(c.signals, 'warn').length, 1);
});

test('chin 15초 → sigh 1회(lock 아직 없음), 20초 안에 lock', () => {
  const m = createMoodModel();
  const a = drive(m, 15, stroke('chin'));
  assert.equal(of(a.signals, 'sigh').length, 1);
  assert.equal(of(a.signals, 'lock').length, 0);
  const b = drive(m, 5, stroke('chin'), a.t);
  assert.equal(of(b.signals, 'lock').length, 1);
  assert.equal(of(b.signals, 'sigh').length, 0);
});

test('잠긴 존: 호감 불변·골골송 감소, 8초 뒤 해제되어 다시 호감이 오른다', () => {
  const m = createMoodModel();
  const a = drive(m, 20, stroke('chin'));
  assert.equal(of(a.signals, 'lock').length, 1);
  m.joy = 0.5; // 20초 문질러 포화됐으므로 눈금을 낮춰 불변/증가를 구분한다
  const joyAtLock = m.joy;
  const purrAtLock = a.last.purr;
  const b = drive(m, 1, stroke('chin'), a.t);
  assert.equal(m.joy, joyAtLock);
  assert.ok(b.last.purr < purrAtLock || purrAtLock === 0);
  assert.equal(m.view.ring, 'gray');
  const c = drive(m, 8.5, stroke('chin'), b.t);
  m.joy = 0.5;
  drive(m, 0.5, stroke('chin'), c.t);
  assert.ok(m.joy > 0.5, 'lock 해제 뒤 호감 증가');
});

test('belly 2초 느리게: 호감 +0.12(±0.01), 골골송 > 0.5', () => {
  const m = createMoodModel();
  const j0 = m.joy;
  const r = drive(m, 2, stroke('belly'));
  assert.ok(Math.abs(m.joy - j0 - 0.12) <= 0.01, `joy ${m.joy - j0}`);
  assert.ok(r.last.purr > 0.5);
});

test('빠른 문지르기 2.7초 → 과자극 warn(현재 존), 호감 증가 없음', () => {
  const m = createMoodModel();
  const j0 = m.joy;
  const r = drive(m, 2.7, stroke('head', { speedClass: 'fast' }));
  assert.deepEqual(of(r.signals, 'warn'), [{ type: 'warn', zone: 'head' }]);
  assert.equal(m.joy, j0);
});

test('속도·정지·원 배율: normal 0.6, still 0.4, head 원 1.5', () => {
  const gain = (zone, extra) => { const m = createMoodModel(); const j0 = m.joy; drive(m, 1, stroke(zone, extra)); return m.joy - j0; };
  const base = gain('head', {});
  assert.ok(Math.abs(gain('head', { speedClass: 'normal' }) - base * 0.6) < 0.002);
  assert.ok(Math.abs(gain('head', { speedClass: 'still', holdSec: 1.2 }) - base * 0.4) < 0.002);
  assert.ok(Math.abs(gain('head', { circle: true }) - base * 1.5) < 0.002);
  assert.ok(Math.abs(gain('belly', { circle: true }) - gain('belly', {})) < 1e-9, '배에서는 원 보너스 없음');
  assert.ok(Math.abs(gain('chin', {}) - base * 1.5) < 0.002, '턱 배율 1.5');
});

test('30초 안에 경고 2번 → grumpy, 경고 시간 1.0초', () => {
  const m = createMoodModel();
  assert.equal(m.warnWindow(), 1.5);
  const a = drive(m, 0.8, stroke('paw'));
  m.forgive('paw');
  drive(m, 0.6, stroke('paw'), a.t);
  assert.equal(m.view.mood, 'grumpy');
  assert.equal(m.warnWindow(), 1.0);
});

test('bitten: 호감 -0.1, 싫증 초기화, sulk 20초 뒤 cozy, 호감 하한 0', () => {
  const m = createMoodModel();
  const a = drive(m, 4, stroke('belly'));
  const j = m.joy;
  m.bitten(a.t);
  assert.ok(Math.abs(m.joy - (j - 0.1)) < 1e-9);
  assert.equal(m.view.mood, 'sulk');
  assert.ok(m.view.tire < 0.001);
  m.step(0.1, null, a.t + 19.9);
  assert.equal(m.view.mood, 'sulk');
  m.step(0.1, null, a.t + 20.1);
  assert.equal(m.view.mood, 'cozy');
  const z = createMoodModel(); z.joy = 0.05; z.bitten(0);
  assert.equal(z.joy, 0);
});

test('링 색: 낮은 싫증 pink → yellow → orange, 잠김 gray', () => {
  const m = createMoodModel();
  drive(m, 1.5, stroke('belly'));
  assert.equal(m.view.ring, 'pink');          // 0.3: 0.4 미만
  drive(m, 1, stroke('belly'), 1.5);
  assert.equal(m.view.ring, 'yellow');        // 0.5: 0.4~0.7
  const m2 = createMoodModel();
  drive(m2, 3.6, stroke('belly'));
  assert.equal(m2.view.ring, 'orange');
});

test('결정성: 같은 입력 열이면 JSON이 같다', () => {
  const run = () => {
    const m = createMoodModel();
    const log = [];
    const zones = ['head', 'chin', 'belly', 'paw', 'flank', 'chest', null];
    const rnd = mulberry32(7);
    for (let i = 0; i < 400; i++) {
      const r = m.step(0.05, { stroking: rnd() > 0.2, zone: zones[Math.floor(rnd() * zones.length)], speedClass: ['slow', 'normal', 'fast', 'still'][Math.floor(rnd() * 4)] }, i * 0.05);
      log.push(r);
    }
    return JSON.stringify({ log, view: m.view });
  };
  assert.equal(run(), run());
});

test('속성: 무작위 입력(NaN, 음수 dt, 큰 dt, null)에도 모든 값이 [0,1]이고 NaN이 없다', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const m = createMoodModel();
    const rnd = mulberry32(seed);
    const zones = ['head', 'chin', 'chest', 'belly', 'flank', 'paw', null, 'bogus'];
    let now = 0;
    for (let i = 0; i < 2000; i++) {
      const dtPick = [0, 0.016, 0.1, 5, -1, NaN, Infinity][Math.floor(rnd() * 7)];
      now += Number.isFinite(dtPick) && dtPick > 0 ? Math.min(dtPick, 0.1) : 0.016;
      const input = rnd() < 0.1 ? null : {
        stroking: rnd() > 0.3, zone: zones[Math.floor(rnd() * zones.length)],
        speedClass: ['slow', 'normal', 'fast', 'still', undefined][Math.floor(rnd() * 5)],
        holdSec: rnd() * 2, circle: rnd() > 0.8,
      };
      const r = m.step(dtPick, input, rnd() < 0.05 ? NaN : now);
      if (rnd() < 0.02) m.forgive('belly');
      if (rnd() < 0.01) m.bitten(now);
      for (const v of [r.purr, m.joy, m.view.tire]) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `seed ${seed} step ${i}: ${v}`);
    }
  }
});

test('step(dt, null)와 reset은 예외 없이 동작한다', () => {
  const m = createMoodModel();
  assert.doesNotThrow(() => m.step(0.1, null, 0));
  assert.doesNotThrow(() => m.step(0.1, {}, 0.1));
  drive(m, 3, stroke('belly'));
  m.reset();
  assert.equal(m.view.tire, 0);
});
