import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGesture } from '../web/js/clip/core/gesture.js';

const HZ = 60;

// 직선 왕복/원 등 궤적을 60Hz로 흘려 넣고 마지막 시각의 frame을 돌려준다.
function run(fn, seconds, g = createGesture()) {
  let last = 0;
  for (let i = 0; i <= seconds * HZ; i++) {
    const t = i / HZ;
    const p = fn(t);
    g.push(t, p.x, p.y);
    last = t;
  }
  return { g, t: last, f: g.frame(last) };
}

test('느린 직선(0.5/초)은 slow', () => {
  const { f } = run((t) => ({ x: 0.3, y: 0.2 + 0.5 * t }), 1);
  assert.equal(f.speedClass, 'slow');
  assert.ok(Math.abs(f.speed - 0.5) < 0.05, `speed ${f.speed}`);
});

test('보통 직선(1.2/초)은 normal, 빠른 직선(2.5/초)은 fast', () => {
  assert.equal(run((t) => ({ x: 0.3, y: 1.2 * t }), 1).f.speedClass, 'normal');
  assert.equal(run((t) => ({ x: 0.3, y: 2.5 * t }), 0.5).f.speedClass, 'fast');
});

test('정지 1.2초는 still이고 holdSec >= 1', () => {
  const { f } = run(() => ({ x: 0.5, y: 0.5 }), 1.2);
  assert.equal(f.speedClass, 'still');
  assert.ok(f.holdSec >= 1.0, `holdSec ${f.holdSec}`);
});

test('움직이다 멈추면 마지막 움직임 시각부터 holdSec를 센다 (샘플이 더 안 와도)', () => {
  const { g, t } = run((tt) => ({ x: 0.3, y: 0.2 + 0.5 * tt }), 1);
  const later = g.frame(t + 1.5);
  assert.equal(later.speedClass, 'still');
  assert.ok(Math.abs(later.holdSec - 1.5) < 0.1, `holdSec ${later.holdSec}`);
});

test('반지름 0.08 원을 1.2초에 한 바퀴 돌리면 circle', () => {
  const { f } = run((t) => ({ x: 0.5 + 0.08 * Math.cos((2 * Math.PI * t) / 1.2), y: 0.4 + 0.08 * Math.sin((2 * Math.PI * t) / 1.2) }), 1.5);
  assert.equal(f.circle, true);
});

test('반대 방향으로 돌려도 circle', () => {
  const { f } = run((t) => ({ x: 0.5 + 0.08 * Math.cos((-2 * Math.PI * t) / 1.2), y: 0.4 + 0.08 * Math.sin((-2 * Math.PI * t) / 1.2) }), 1.5);
  assert.equal(f.circle, true);
});

test('반지름 0.3 큰 원, 직선 왕복, 제자리 떨림은 circle이 아니다', () => {
  assert.equal(run((t) => ({ x: 0.5 + 0.3 * Math.cos((2 * Math.PI * t) / 1.2), y: 0.5 + 0.3 * Math.sin((2 * Math.PI * t) / 1.2) }), 1.5).f.circle, false);
  assert.equal(run((t) => ({ x: 0.5 + 0.08 * Math.sin((2 * Math.PI * t) / 0.6), y: 0.4 }), 1.5).f.circle, false);
  assert.equal(run((t) => ({ x: 0.5 + 0.002 * Math.sin(t * 90), y: 0.4 + 0.002 * Math.cos(t * 77) }), 1.5).f.circle, false);
});

test('reset 뒤에는 holdSec 0, circle false, 샘플 없이 frame만 불러도 still', () => {
  const { g, t } = run((tt) => ({ x: 0.5 + 0.08 * Math.cos((2 * Math.PI * tt) / 1.2), y: 0.4 + 0.08 * Math.sin((2 * Math.PI * tt) / 1.2) }), 1.5);
  g.reset();
  const f = g.frame(t);
  assert.equal(f.holdSec, 0);
  assert.equal(f.circle, false);
  assert.equal(f.speedClass, 'still');
  const fresh = createGesture();
  assert.doesNotThrow(() => fresh.frame(5));
  assert.equal(fresh.frame(5).speedClass, 'still');
});

test('비정상 샘플(NaN, 시간 역행)이 와도 예외 없이 유한한 값을 돌려준다', () => {
  const g = createGesture();
  g.push(1, 0.5, 0.5);
  g.push(NaN, 0.5, 0.5);
  g.push(0.5, 0.6, 0.6);
  g.push(1.1, NaN, 0.2);
  const f = g.frame(1.2);
  assert.ok(Number.isFinite(f.speed) && Number.isFinite(f.holdSec));
});
