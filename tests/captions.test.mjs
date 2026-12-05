import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCaptionQueue, durationMs } from '../web/js/clip/captions.js';

const cap = (text, priority = 1, mood = 'cozy') => ({ text, priority, mood });

test('표시 시간: 5글자→2000(하한), 40글자→4800, 100글자→5000(상한), 이모지는 1글자', () => {
  assert.equal(durationMs('가'.repeat(5)), 2000);
  assert.equal(durationMs('가'.repeat(40)), 4800);
  assert.equal(durationMs('가'.repeat(100)), 5000);
  assert.equal(durationMs('😾'.repeat(10)), 2100);
});

test('첫 자막은 다음 tick에 표시되고, 끝나면 hide가 정확히 한 번 나온다', () => {
  const q = createCaptionQueue();
  q.push(cap('안녕다냥', 1, 'happy'), 0);
  assert.deepEqual(q.tick(0), { show: { text: '안녕다냥', mood: 'happy' }, hide: false });
  assert.deepEqual(q.tick(1999), { show: null, hide: false });
  assert.deepEqual(q.tick(2000), { show: null, hide: true });
  assert.deepEqual(q.tick(2100), { show: null, hide: false });
});

test('높은 우선순위는 현재 자막을 즉시 교체한다', () => {
  const q = createCaptionQueue();
  q.push(cap('혼잣말', 0), 0);
  q.tick(0);
  q.push(cap('경고다냥', 3, 'grumpy'), 100);
  assert.deepEqual(q.tick(100).show, { text: '경고다냥', mood: 'grumpy' });
});

test('낮은 우선순위는 큐에 들어가 현재가 끝난 뒤 우선순위 순으로 나온다', () => {
  const q = createCaptionQueue();
  q.push(cap('현재', 2), 0);
  q.tick(0);
  q.push(cap('낮음1', 0), 100);
  q.push(cap('중간', 1), 200);
  assert.deepEqual(q.tick(500), { show: null, hide: false });
  assert.equal(q.tick(2000).show.text, '중간');
  assert.equal(q.tick(4000).show.text, '낮음1');
  assert.deepEqual(q.tick(6000), { show: null, hide: true });
});

test('같은 우선순위는 현재가 0.8초 이상 보인 뒤에야 교체한다', () => {
  const q = createCaptionQueue();
  q.push(cap('첫째', 1), 0);
  q.tick(0);
  q.push(cap('둘째', 1), 300);
  assert.equal(q.tick(500).show, null);
  assert.equal(q.tick(800).show.text, '둘째');
  const q2 = createCaptionQueue();
  q2.push(cap('첫째', 1), 0);
  q2.tick(0);
  q2.push(cap('둘째', 1), 900);
  assert.equal(q2.tick(900).show.text, '둘째');
});

test('큐는 최대 2개: 3번째가 오면 가장 낮은 우선순위(같으면 오래된 것)를 버린다', () => {
  const q = createCaptionQueue();
  q.push(cap('현재', 3), 0);
  q.tick(0);
  q.push(cap('a', 0), 10);
  q.push(cap('b', 1), 20);
  q.push(cap('c', 1), 30);   // a(0)가 버려진다
  assert.equal(q.tick(2000).show.text, 'b');
  assert.equal(q.tick(4000).show.text, 'c');
  assert.deepEqual(q.tick(6000), { show: null, hide: true });
});

test('clear는 현재와 큐를 비우고 hide를 한 번 낸다', () => {
  const q = createCaptionQueue();
  q.push(cap('현재', 1), 0);
  q.tick(0);
  q.push(cap('대기', 0), 10);
  q.clear();
  assert.deepEqual(q.tick(20), { show: null, hide: true });
  assert.deepEqual(q.tick(30), { show: null, hide: false });
});

test('잘못된 입력(빈 글, null, 숫자 우선순위 아님)은 무시하거나 안전하게 처리', () => {
  const q = createCaptionQueue();
  assert.doesNotThrow(() => { q.push(null, 0); q.push({ text: '' }, 0); q.push({ text: 5 }, 0); });
  assert.deepEqual(q.tick(0), { show: null, hide: false });
  q.push({ text: '기본값' }, 0);
  assert.equal(q.tick(0).show.text, '기본값');
  assert.doesNotThrow(() => q.tick(NaN));
});
