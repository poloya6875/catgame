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

// 0.1초씩 tick하며 state가 wanted가 될 때까지(최대 maxSec) 효과를 모은다.
function runUntil(m, wanted, maxSec, input) {
  const all = [];
  for (let i = 0; i < Math.round(maxSec / 0.1) && m.state !== wanted; i++) all.push(...m.tick(0.1, input).effects);
  return all;
}

// 거실 시작 → 부르기 → 점프 클립까지 끝낸 LAP_PETTING 머신
function lap(opts) {
  const m = createMachine(opts);
  m.handle('start');
  m.handle('call');
  m.handle('clipEnded'); // ROOM_CALL -> LAP_ENTER
  m.handle('clipEnded'); // LAP_ENTER -> LAP_PETTING
  assert.equal(m.state, 'LAP_PETTING');
  return m;
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('exports STATES and TUNING', () => {
  assert.ok(STATES.includes('LAP_PETTING') && STATES.includes('LAP_ENTER') && STATES.includes('LAP_EXIT') && STATES.includes('LAP_WARN'));
  assert.equal(TUNING.biteMaxSec, 7.5);
  assert.equal(TUNING.watchDelaySec, 10);
});

test('(a) start -> ROOM_IDLE with play room_idle loop first', () => {
  const m = createMachine();
  assert.equal(m.state, 'MENU');
  const fx = m.handle('start');
  assert.equal(m.state, 'ROOM_IDLE');
  assert.deepEqual(fx[0], { type: 'play', clip: 'room_idle', loop: true });
});

test('(b) call -> clipEnded -> LAP_ENTER(jump_launch + lap_enter) -> clipEnded -> LAP_PETTING(fade 200 + lap_idle loop)', () => {
  const m = createMachine();
  m.handle('start');
  const callFx = m.handle('call');
  assert.equal(m.state, 'ROOM_CALL');
  assert.ok(has(callFx, { type: 'play', clip: 'room_call', loop: false }));
  assert.ok(callFx.some((e) => e.type === 'speech' && e.text.length > 0), 'call 대사');
  const jumpFx = m.handle('clipEnded');
  assert.equal(m.state, 'LAP_ENTER');
  assert.ok(has(jumpFx, { type: 'fx', name: 'jump_launch' }));
  assert.ok(has(jumpFx, { type: 'play', clip: 'lap_enter', loop: false }));
  const fx = m.handle('clipEnded');
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'fade', ms: 200 }));
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
  assert.ok(has(fx, { type: 'bp', delta: 1, reason: 'arrive' }));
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

test('(f2) LAP_BITE: clipEnded returns to LAP_PETTING; tick fallback only after 7.5s', () => {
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
  m2.tick(6.0, IDLE); // lap_bite 클립 길이(6.0s)에서는 아직 폴백이 클립을 끊지 않는다
  assert.equal(m2.state, 'LAP_BITE');
  m2.tick(1.0, IDLE);
  assert.equal(m2.state, 'LAP_BITE'); // 7.0s
  const fx2 = m2.tick(0.6, IDLE).effects; // 7.6s
  assert.equal(m2.state, 'LAP_PETTING');
  assert.ok(has(fx2, { type: 'play', clip: 'lap_idle', loop: true }));
  assert.ok(has(fx2, { type: 'fade', ms: 200 }));
});

// ───────── 경고 → 깨물기 / 용서 ─────────
test('(g) paw 0.7초 → LAP_WARN(경고 효과·사진 없음), 계속 만지면 1.5초 뒤 LAP_BITE', () => {
  const m = lap();
  const paw = { stroking: true, zone: 'paw' };
  const warnFx = runUntil(m, 'LAP_WARN', 1.0, paw);
  assert.equal(m.state, 'LAP_WARN');
  assert.ok(has(warnFx, { type: 'play', clip: 'lap_watch', loop: false }));
  assert.ok(has(warnFx, { type: 'haptic', kind: 'watch' }));
  assert.ok(has(warnFx, { type: 'sfx', name: 'watch_alert' }));
  assert.ok(warnFx.some((e) => e.type === 'speech' && e.priority === 3 && e.mood === 'grumpy' && e.text.length > 0));
  assert.ok(!warnFx.some((e) => e.type === 'photo'), 'photo 효과는 없다');
  assert.deepEqual(m.handle('clipEnded'), []); // 경고 클립 종료는 무시
  assert.equal(m.state, 'LAP_WARN');
  const early = run(m, 1.3, paw);
  assert.equal(m.state, 'LAP_WARN', '경고 창(1.5초) 안에서는 깨물지 않는다');
  assert.ok(!has(early, { type: 'haptic', kind: 'bite' }));
  const biteFx = runUntil(m, 'LAP_BITE', 0.6, paw);
  assert.equal(m.state, 'LAP_BITE');
  assert.ok(has(biteFx, { type: 'play', clip: 'lap_bite', loop: false }));
  assert.ok(has(biteFx, { type: 'haptic', kind: 'bite' }));
  assert.ok(has(biteFx, { type: 'sfx', name: 'bite_chomp' }));
});

test('불변식: 무작위 입력·이벤트 500 tick에서도 LAP_BITE 직전 상태는 항상 LAP_WARN 또는 LAP_WATCH', () => {
  for (const seed of [11, 12, 13]) {
    const rnd = mulberry32(seed);
    const m = createMachine();
    m.handle('start');
    const zones = ['head', 'chin', 'chest', 'belly', 'flank', 'paw', null];
    const events = ['call', 'clipEnded', 'clipEnded', 'putDown', 'ball', 'churu'];
    let bites = 0;
    for (let i = 0; i < 500; i++) {
      const prev = m.state;
      if (rnd() < 0.08) m.handle(events[Math.floor(rnd() * events.length)]);
      else m.tick(0.05 + rnd() * 0.25, { stroking: rnd() > 0.3, zone: zones[Math.floor(rnd() * zones.length)], speedClass: rnd() > 0.7 ? 'fast' : 'slow' });
      if (m.state === 'LAP_BITE' && prev !== 'LAP_BITE') {
        bites++;
        assert.ok(['LAP_WARN', 'LAP_WATCH'].includes(prev), `seed ${seed} step ${i}: ${prev} -> LAP_BITE`);
      }
    }
    assert.ok(bites >= 0);
  }
});

test('경고 중 손을 0.3초 떼면 용서: LAP_PETTING, bp +2, 용서 자막, 깨물기 없음', () => {
  const m = lap();
  runUntil(m, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
  const bp0 = m.bp;
  const fx = run(m, 0.4, IDLE);
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'bp', delta: 2, reason: 'forgive' }));
  assert.equal(m.bp - bp0, 2);
  assert.ok(fx.some((e) => e.type === 'speech' && e.priority === 2 && e.mood === 'happy'));
  assert.ok(has(fx, { type: 'fade', ms: 400 }));
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
  assert.ok(!has(fx, { type: 'haptic', kind: 'bite' }));
});

test('경고 중 다른 존(head)으로 옮겨도 용서', () => {
  const m = lap();
  runUntil(m, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
  run(m, 0.4, { stroking: true, zone: 'head' });
  assert.equal(m.state, 'LAP_PETTING');
});

test('경고 중 putDown → LAP_EXIT → clipEnded → ROOM_IDLE, back → MENU', () => {
  const m = lap();
  runUntil(m, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
  const fx = m.handle('putDown');
  assert.equal(m.state, 'LAP_EXIT');
  assert.ok(has(fx, { type: 'play', clip: 'lap_exit', loop: false }));
  m.handle('clipEnded');
  assert.equal(m.state, 'ROOM_IDLE');
  const m2 = lap();
  runUntil(m2, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
  m2.handle('back');
  assert.equal(m2.state, 'MENU');
});

test('빠른 문지르기(과자극)도 경고로 이어진다', () => {
  const m = lap();
  runUntil(m, 'LAP_WARN', 3.5, { stroking: true, zone: 'head', speedClass: 'fast' });
  assert.equal(m.state, 'LAP_WARN');
});

// ───────── 점프 올라오기/내려놓기 ─────────
test('LAP_ENTER: landAtSec 뒤 fx land 정확히 1회, 입력 무시, putDown 무시, 폴백 7초', () => {
  const m = createMachine();
  m.handle('start'); m.handle('call'); m.handle('clipEnded');
  assert.equal(m.state, 'LAP_ENTER');
  const a0 = m.affection;
  const early = run(m, 1.0, { stroking: true, zone: 'chin' });
  assert.ok(!has(early, { type: 'fx', name: 'land' }));
  const land = run(m, 0.3, { stroking: true, zone: 'chin' });
  assert.equal(land.filter((e) => e.type === 'fx' && e.name === 'land').length, 1);
  assert.ok(land.some((e) => e.type === 'speech' && e.mood === 'happy'));
  assert.ok(has(land, { type: 'sfx', name: 'meow_happy' }));
  assert.equal(run(m, 0.5, IDLE).filter((e) => e.name === 'land').length, 0);
  assert.equal(m.affection, a0);
  assert.deepEqual(m.handle('putDown'), []);
  assert.equal(m.state, 'LAP_ENTER');
  const fx = m.tick(7.1, IDLE).effects; // clipEnded가 오지 않아도
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
});

test('LAP_EXIT: lap_exit 재생, 입력/putDown/call 무시, 폴백 4.5초에 ROOM_IDLE(fade 400 + room_idle)', () => {
  const m = lap();
  const fx = m.handle('putDown');
  assert.equal(m.state, 'LAP_EXIT');
  assert.ok(has(fx, { type: 'play', clip: 'lap_exit', loop: false }));
  assert.deepEqual(m.handle('putDown'), []);
  assert.deepEqual(m.handle('call'), []);
  const a0 = m.affection;
  run(m, 1, { stroking: true, zone: 'belly' });
  assert.equal(m.affection, a0);
  const end = m.tick(4.6, IDLE).effects;
  assert.equal(m.state, 'ROOM_IDLE');
  assert.ok(has(end, { type: 'fade', ms: 400 }));
  assert.ok(has(end, { type: 'play', clip: 'room_idle', loop: true }));
  const m2 = lap();
  m2.handle('putDown');
  const viaClip = m2.handle('clipEnded');
  assert.equal(m2.state, 'ROOM_IDLE');
  assert.ok(has(viaClip, { type: 'play', clip: 'room_idle', loop: true }));
});

test('점프 클립이 없는 옛 캐시(clips 목록에 lap_enter/lap_exit 없음): 바로 LAP_PETTING / ROOM_IDLE', () => {
  const m = createMachine({ clips: ['room_idle', 'room_call', 'lap_idle'] });
  m.handle('start'); m.handle('call');
  const fx = m.handle('clipEnded');
  assert.equal(m.state, 'LAP_PETTING');
  assert.ok(has(fx, { type: 'play', clip: 'lap_idle', loop: true }));
  assert.ok(!has(fx, { type: 'fx', name: 'jump_launch' }));
  const out = m.handle('putDown');
  assert.equal(m.state, 'ROOM_IDLE');
  assert.ok(has(out, { type: 'play', clip: 'room_idle', loop: true }));
});

test('(h) putDown from LAP_WATCH and LAP_BITE exits; back works anywhere', () => {
  const m = lap();
  m.tick(10.1, IDLE);
  m.handle('putDown');
  assert.equal(m.state, 'LAP_EXIT');
  m.handle('clipEnded');
  assert.equal(m.state, 'ROOM_IDLE');
  assert.deepEqual(m.handle('putDown'), []);
  const mb = lap();
  mb.tick(10.1, IDLE); mb.tick(6.1, IDLE);
  assert.equal(mb.state, 'LAP_BITE');
  mb.handle('putDown');
  assert.equal(mb.state, 'LAP_EXIT');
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

test('비정상 dt/입력에도 예외가 없고 affection은 [0,1]', () => {
  const m = lap();
  for (const dt of [NaN, -1, 5, 0, Infinity]) {
    for (const input of [null, undefined, {}, { stroking: true }, { stroking: true, zone: 'nope' }]) {
      assert.doesNotThrow(() => m.tick(dt, input));
      assert.ok(m.affection >= 0 && m.affection <= 1, `${dt} ${JSON.stringify(input)}`);
    }
  }
});

// ───────── 유대감 점수 ─────────
test('BP: 용서 두 번 → +4, 깨물려도 줄지 않고, 레벨업 효과와 자막', () => {
  const m = lap();
  const b0 = m.bp;
  for (let i = 0; i < 2; i++) {
    runUntil(m, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
    run(m, 0.4, IDLE);
  }
  assert.equal(m.bp - b0, 4);
  m.tick(10.1, IDLE); m.tick(6.1, IDLE);
  assert.equal(m.state, 'LAP_BITE');
  assert.equal(m.bp - b0, 4, '깨물림은 BP를 깎지 않는다');

  const up = createMachine({ bp: 28 });
  up.handle('start'); up.handle('call'); up.handle('clipEnded');
  const fx = up.handle('clipEnded'); // arrive +1 → 29
  assert.ok(!fx.some((e) => e.type === 'levelup'));
  runUntil(up, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
  const f2 = run(up, 0.4, IDLE); // forgive +2 → 31 → 레벨 2
  assert.ok(has(f2, { type: 'levelup', level: 2 }));
  assert.ok(f2.some((e) => e.type === 'speech' && e.mood === 'happy' && e.priority === 2));
  assert.equal(up.view.level, 2);
});

test('편안하게 5초 쓰다듬으면 BP +1 (happy)', () => {
  const m = lap();
  const fx = run(m, 5.2, { stroking: true, zone: 'head' });
  assert.ok(has(fx, { type: 'bp', delta: 1, reason: 'happy' }));
});

test('view: bp, level, levelProgress, ring, mood', () => {
  const m = createMachine({ bp: 40 });
  const v = m.view;
  assert.equal(v.bp, 40);
  assert.equal(v.level, 2);
  assert.ok(v.levelProgress > 0 && v.levelProgress < 1);
  assert.ok(['pink', 'yellow', 'orange', 'gray'].includes(v.ring));
  assert.ok(['cozy', 'sulk', 'grumpy'].includes(v.mood));
});

test('대사는 키별 순환(난수 없음): 두 번의 경고는 서로 다른 문장', () => {
  const m = lap();
  const texts = [];
  for (let i = 0; i < 2; i++) {
    const fx = runUntil(m, 'LAP_WARN', 1.0, { stroking: true, zone: 'paw' });
    texts.push(fx.find((e) => e.type === 'speech' && e.priority === 3).text);
    run(m, 0.4, IDLE);
  }
  assert.notEqual(texts[0], texts[1]);
});

test('(i) deterministic: same input sequence gives identical effects', () => {
  const script = (m) => {
    const log = [];
    log.push(m.handle('start'), m.handle('call'), m.handle('clipEnded'), m.handle('clipEnded'));
    for (let i = 0; i < 30; i++) log.push(m.tick(0.1, { stroking: true, zone: i < 15 ? 'head' : 'paw' }));
    log.push(m.tick(0.5, IDLE), m.handle('clipEnded'), m.tick(10.2, IDLE), m.tick(6.2, IDLE), m.handle('putDown'));
    return JSON.stringify({ log, s: m.state, a: m.affection, bp: m.bp });
  };
  assert.equal(script(createMachine()), script(createMachine()));
});
