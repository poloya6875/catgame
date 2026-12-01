import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMachine, STATES, TUNING } from '../web/js/clip/clipMachine.js';

const IDLE = { stroking: false, zone: null };
const has = (effects, expected) =>
  effects.some((e) => Object.keys(expected).every((k) => e[k] === expected[k]));

// 0.1초 단위로 sec초만큼 tick하고 모든 효과를 모아 돌려준다.
function run(m, sec, input) {
  const all = [];
  const steps = Math.round(sec / 0.1);
  for (let i = 0; i < steps; i++) all.push(...m.tick(0.1, input).effects);
  return all;
}

function lap() {
  const m = createMachine();
  m.handle('start');
  m.handle('call');
  m.handle('clipEnded');
  return m;
}

test('exports STATES and TUNING', () => {
  assert.ok(STATES.includes('LAP_PETTING') && STATES.includes('LAP_ENTER') && STATES.includes('LAP_EXIT'));
  assert.equal(TUNING.biteMaxSec, 5.0);
  assert.equal(TUNING.watchDelaySec, 10);
});

test('(a) start -> ROOM_IDLE with play room_idle loop first', () => {
  const m = createMachine();
  assert.equal(m.state, 'MENU');
  const fx = m.handle('start');
  assert.equal(m.state, 'ROOM_IDLE');
  assert.deepEqual(fx[0], { type: 'play', clip: 'room_idle', loop: true });
});

test('(b) call then clipEnded -> LAP_PETTING with fade 400 + play lap_idle loop', () => {
  const m = createMachine();
  m.handle('start');
  const callFx = m.handle('call');
  assert.equal(m.state, 'ROOM_CALL');
  assert.ok(has(callFx, { type: 'play', clip: 'room_call', loop: false }));
  const fx = m.handle('clipEnded');
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'fade', ms: 400 }));
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
});

test('ball/churu play clips and return to ROOM_IDLE on clipEnded', () => {
  for (const [ev, clip, st] of [['ball', 'room_ball', 'ROOM_BALL'], ['churu', 'room_churu', 'ROOM_CHURU']]) {
    const m = createMachine();
    m.handle('start');
    const fx = m.handle(ev);
    assert.equal(m.state, st);
    assert.ok(has(fx, { type: 'play', clip }));
    const back = m.handle('clipEnded');
    assert.equal(m.state, 'ROOM_IDLE');
    assert.ok(has(back, { type: 'play', clip: 'room_idle', loop: true }));
  }
});

test('(c) call during ROOM_BALL is ignored', () => {
  const m = createMachine();
  m.handle('start');
  m.handle('ball');
  assert.deepEqual(m.handle('call'), []);
  assert.equal(m.state, 'ROOM_BALL');
  assert.deepEqual(m.handle('bogus'), []);
  assert.equal(m.state, 'ROOM_BALL');
});

test('(d) belly stroking 2s raises affection by 0.12 and purr > 0.5', () => {
  const m = lap();
  const a0 = m.affection;
  let purr = 0;
  for (let i = 0; i < 20; i++) purr = m.tick(0.1, { stroking: true, zone: 'belly' }).purr;
  assert.ok(Math.abs(m.affection - a0 - 0.12) <= 0.01, `affection ${m.affection - a0}`);
  assert.ok(purr > 0.5, `purr ${purr}`);
  assert.equal(m.state, 'LAP_PETTING');
  // 멈추면 골골송이 줄어든다
  const after = m.tick(0.5, IDLE).purr;
  assert.ok(after < purr);
  assert.equal(m.tick(5, IDLE).purr, 0);
});

test('(e) no stroking tick(10.1) -> LAP_WATCH', () => {
  const m = lap();
  m.tick(10.1, IDLE);
  assert.equal(m.state, 'LAP_WATCH');
});

test('stroking resets the watch timer', () => {
  const m = lap();
  m.tick(9, IDLE);
  m.tick(0.5, { stroking: true, zone: 'head' });
  m.tick(9, IDLE);
  assert.equal(m.state, 'LAP_PETTING');
});

test('(f) LAP_WATCH entry effects; 6.1s idle -> LAP_BITE; affection drops, floors at 0', () => {
  const m = lap();
  const entry = m.tick(10.1, IDLE).effects;
  assert.equal(m.state, 'LAP_WATCH');
  assert.ok(has(entry, { type: 'play', clip: 'lap_watch', loop: false }));
  assert.ok(has(entry, { type: 'haptic', kind: 'watch' }));
  assert.ok(entry.some((e) => e.type === 'speech' && typeof e.text === 'string' && e.text.length > 0));
  assert.deepEqual(m.handle('clipEnded'), []); // 워치 클립 종료는 무시
  assert.equal(m.state, 'LAP_WATCH');

  const a0 = m.affection;
  const bite = m.tick(6.1, IDLE).effects;
  assert.equal(m.state, 'LAP_BITE');
  assert.ok(has(bite, { type: 'play', clip: 'lap_bite', loop: false }));
  assert.ok(has(bite, { type: 'haptic', kind: 'bite' }));
  assert.ok(has(bite, { type: 'sfx', name: 'bite_chomp' }));
  assert.ok(Math.abs(m.affection - (a0 - TUNING.biteAffectionLoss)) < 1e-9);

  // 하한 0
  for (let i = 0; i < 6; i++) {
    m.handle('clipEnded');
    m.tick(10.1, IDLE);
    m.tick(6.1, IDLE);
    assert.equal(m.state, 'LAP_BITE');
  }
  assert.equal(m.affection, 0);
});

test('LAP_WATCH: stroking 4s (careRate 0.25) -> LAP_PETTING with fade 200 + lap_idle', () => {
  const m = lap();
  m.tick(10.1, IDLE);
  const fx = [];
  for (let i = 0; i < 41 && m.state === 'LAP_WATCH'; i++) fx.push(...m.tick(0.1, { stroking: true, zone: 'head' }).effects);
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'fade', ms: 200 }));
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
});

test('(f2) LAP_BITE: clipEnded returns to LAP_PETTING; tick fallback only after 5.0s', () => {
  const toBite = () => {
    const m = lap();
    m.tick(10.1, IDLE);
    m.tick(6.1, IDLE);
    assert.equal(m.state, 'LAP_BITE');
    return m;
  };
  const m1 = toBite();
  const fx1 = m1.handle('clipEnded');
  assert.equal(m1.state, 'LAP_PETTING');
  assert.ok(has(fx1, { type: 'fade', ms: 200 }));
  assert.ok(has(fx1, { type: 'play', clip: 'lap_idle', loop: true }));

  const m2 = toBite();
  m2.tick(3.6, IDLE); // lap_bite 클립 길이(3.6s)에서는 아직 폴백이 클립을 끊지 않는다
  assert.equal(m2.state, 'LAP_BITE');
  m2.tick(1.0, IDLE);
  assert.equal(m2.state, 'LAP_BITE'); // 4.6s
  const fx2 = m2.tick(0.5, IDLE).effects; // 5.1s
  assert.equal(m2.state, 'LAP_PETTING');
  assert.ok(has(fx2, { type: 'play', clip: 'lap_idle', loop: true }));
  assert.ok(has(fx2, { type: 'fade', ms: 200 }));
});

test('(g) paw stroking 2.1s -> annoy photo first, then LAP_BITE with photo null', () => {
  const m = lap();
  const first = m.tick(0.1, { stroking: true, zone: 'paw' }).effects;
  assert.ok(has(first, { type: 'photo', name: 'annoy' }));
  assert.ok(has(first, { type: 'haptic', kind: 'annoy' }));
  const second = m.tick(0.1, { stroking: true, zone: 'paw' }).effects;
  assert.ok(!has(second, { type: 'photo', name: 'annoy' }), 'annoy emitted only once');
  const rest = run(m, 1.9, { stroking: true, zone: 'paw' });
  assert.equal(m.state, 'LAP_BITE');
  assert.ok(has(rest, { type: 'photo', name: null }));
  assert.ok(has(rest, { type: 'play', clip: 'lap_bite', loop: false }));
});

test('paw stroking that stops emits photo null once and does not bite', () => {
  const m = lap();
  m.tick(0.5, { stroking: true, zone: 'paw' });
  const fx = m.tick(0.1, IDLE).effects;
  assert.equal(fx.filter((e) => e.type === 'photo' && e.name === null).length, 1);
  const later = run(m, 3, IDLE);
  assert.ok(!later.some((e) => e.type === 'photo'));
  assert.equal(m.state, 'LAP_PETTING');
});

test('(h) putDown -> ROOM_IDLE immediately with fade 400 + room_idle loop', () => {
  const m = lap();
  const fx = m.handle('putDown');
  assert.equal(m.state, 'ROOM_IDLE');
  assert.ok(has(fx, { type: 'fade', ms: 400 }));
  assert.ok(has(fx, { type: 'play', clip: 'room_idle', loop: true }));
  assert.deepEqual(m.handle('putDown'), []);
});

test('putDown works from LAP_WATCH and LAP_BITE; back works anywhere', () => {
  const m = lap();
  m.tick(10.1, IDLE);
  m.handle('putDown');
  assert.equal(m.state, 'ROOM_IDLE');
  const m2 = lap();
  m2.handle('back');
  assert.equal(m2.state, 'MENU');
  const m3 = createMachine();
  m3.handle('start');
  m3.handle('ball');
  m3.handle('back');
  assert.equal(m3.state, 'MENU');
});

test('tick outside lap is inert', () => {
  const m = createMachine();
  m.handle('start');
  const r = m.tick(30, { stroking: true, zone: 'belly' });
  assert.deepEqual(r.effects, []);
  assert.equal(r.purr, 0);
  assert.equal(m.state, 'ROOM_IDLE');
});

test('(i) deterministic: same input sequence gives identical effects', () => {
  const script = (m) => {
    const log = [];
    log.push(m.handle('start'), m.handle('call'), m.handle('clipEnded'));
    for (let i = 0; i < 30; i++) log.push(m.tick(0.1, { stroking: true, zone: i < 15 ? 'head' : 'paw' }));
    log.push(m.tick(0.5, IDLE), m.handle('clipEnded'), m.tick(10.2, IDLE), m.tick(6.2, IDLE), m.handle('putDown'));
    return JSON.stringify({ log, s: m.state, a: m.affection });
  };
  assert.equal(script(createMachine()), script(createMachine()));
});
