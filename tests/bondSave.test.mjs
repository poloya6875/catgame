import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL_BP, levelForBp, levelProgress } from '../web/js/clip/core/bond.js';
import { createSave } from '../web/js/clip/save.js';

const memStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, _m: m };
};

test('레벨 경계: 29→1, 30→2, 899→7, 900→8, 비정상 값은 1', () => {
  assert.deepEqual(LEVEL_BP, [0, 30, 80, 150, 250, 400, 600, 900]);
  assert.equal(levelForBp(0), 1);
  assert.equal(levelForBp(29), 1);
  assert.equal(levelForBp(30), 2);
  assert.equal(levelForBp(899), 7);
  assert.equal(levelForBp(900), 8);
  assert.equal(levelForBp(99999), 8);
  for (const bad of [-5, NaN, undefined, null, 'x', Infinity * -1]) assert.equal(levelForBp(bad), 1);
});

test('레벨 진행률: 레벨 안 0~1, 8레벨은 1', () => {
  assert.equal(levelProgress(0), 0);
  assert.equal(levelProgress(15), 0.5);
  assert.equal(levelProgress(30), 0);
  assert.equal(levelProgress(900), 1);
  assert.equal(levelProgress(NaN), 0);
});

test('정상 저장 후 새 인스턴스에서 복원', () => {
  const st = memStorage();
  const a = createSave(st);
  assert.equal(a.data.v, 1);
  assert.equal(a.data.cats.kkami.bp, 0);
  a.update((d) => { d.cats.kkami.bp = 12; d.cats.kkami.plays = 3; d.settings.sound = false; });
  a.flush();
  const b = createSave(st);
  assert.equal(b.data.cats.kkami.bp, 12);
  assert.equal(b.data.cats.kkami.plays, 3);
  assert.equal(b.data.settings.sound, false);
});

test('손상된 JSON은 .bak에 보관하고 기본값으로 시작', () => {
  const st = memStorage();
  st.setItem('kkami.save', '{not json');
  const s = createSave(st);
  assert.equal(s.data.cats.kkami.bp, 0);
  assert.equal(st.getItem('kkami.save.bak'), '{not json');
});

test('구조가 틀린 값(배열, 숫자)도 기본값으로 시작하고 .bak에 보관', () => {
  for (const raw of ['[]', '42', 'null', '{"v":1,"cats":5}']) {
    const st = memStorage();
    st.setItem('kkami.save', raw);
    const s = createSave(st);
    assert.equal(s.data.cats.kkami.bp, 0, raw);
    assert.equal(st.getItem('kkami.save.bak'), raw, raw);
  }
});

test('v가 없는 옛 값은 v1로 이전하고 값은 유지', () => {
  const st = memStorage();
  st.setItem('kkami.save', JSON.stringify({ cats: { kkami: { bp: 7 } } }));
  const s = createSave(st);
  assert.equal(s.data.v, 1);
  assert.equal(s.data.cats.kkami.bp, 7);
  assert.equal(s.data.cats.kkami.plays, 0);
});

test('음수·비수치 bp는 0, 알 수 없는 미래 버전도 시작은 된다', () => {
  for (const bp of [-3, 'abc', null, NaN]) {
    const st = memStorage();
    st.setItem('kkami.save', JSON.stringify({ v: 1, cats: { kkami: { bp } } }));
    assert.equal(createSave(st).data.cats.kkami.bp, 0, String(bp));
  }
  const st2 = memStorage();
  st2.setItem('kkami.save', JSON.stringify({ v: 99, cats: { kkami: { bp: 40 } } }));
  assert.doesNotThrow(() => createSave(st2));
  assert.equal(createSave(st2).data.cats.kkami.bp, 40);
});

test('저장소가 null이거나 쓰기/읽기가 throw해도 메모리로 동작', () => {
  const none = createSave(null);
  none.update((d) => { d.cats.kkami.bp = 5; });
  assert.doesNotThrow(() => none.flush());
  assert.equal(none.data.cats.kkami.bp, 5);
  const bad = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const s = createSave(bad);
  s.update((d) => { d.cats.kkami.bp = 9; });
  assert.doesNotThrow(() => s.flush());
  assert.equal(s.data.cats.kkami.bp, 9);
});

test('update 중 던진 예외는 데이터를 깨뜨리지 않는다', () => {
  const s = createSave(memStorage());
  assert.throws(() => s.update(() => { throw new Error('x'); }));
  assert.equal(s.data.cats.kkami.bp, 0);
});
