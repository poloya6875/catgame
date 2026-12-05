import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneAt, createZoneTracker } from '../web/js/clip/core/zones.js';
import { KKAMI } from '../web/js/clip/data/kkami.js';

test('zoneAt 경계: y 구간별 존', () => {
  assert.equal(zoneAt(0.5, 0.27), 'head');
  assert.equal(zoneAt(0.5, 0.28), 'chin');
  assert.equal(zoneAt(0.5, 0.39), 'chin');
  assert.equal(zoneAt(0.5, 0.40), 'chest');
  assert.equal(zoneAt(0.5, 0.49), 'chest');
  assert.equal(zoneAt(0.5, 0.50), 'belly');
  assert.equal(zoneAt(0.5, 0.83), 'belly');
  assert.equal(zoneAt(0.5, 0.84), 'paw');
  assert.equal(zoneAt(0.5, 1), 'paw');
});

test('배 높이에서 x가 0.25~0.75 밖이면 옆구리(flank)', () => {
  assert.equal(zoneAt(0.1, 0.6), 'flank');
  assert.equal(zoneAt(0.9, 0.83), 'flank');
  assert.equal(zoneAt(0.25, 0.6), 'belly');
  assert.equal(zoneAt(0.75, 0.6), 'belly');
  assert.equal(zoneAt(0.1, 0.3), 'chin'); // 위쪽 존은 x와 무관
  assert.equal(zoneAt(0.1, 0.9), 'paw');
});

test('범위 밖 좌표는 clamp, 비수치는 null 대신 paw가 아니라 안전한 존을 돌려준다', () => {
  assert.equal(zoneAt(0.5, -3), 'head');
  assert.equal(zoneAt(0.5, 4), 'paw');
  assert.equal(zoneAt(-1, 0.6), 'flank');
  assert.ok(['head', 'chin', 'chest', 'belly', 'flank', 'paw'].includes(zoneAt(NaN, NaN)));
});

test('트래커: 한 프레임 튀는 값은 무시, 2프레임 연속이면 반영, null은 즉시', () => {
  const t = createZoneTracker();
  assert.equal(t.update('head'), null); // 첫 프레임은 아직 확정 전
  assert.equal(t.update('head'), 'head');
  assert.equal(t.update('chin'), 'head'); // 튀는 1프레임
  assert.equal(t.update('head'), 'head');
  assert.equal(t.update('chin'), 'head');
  assert.equal(t.update('chin'), 'chin');
  assert.equal(t.update(null), null);
  assert.equal(t.update('chin'), null);
  assert.equal(t.update('chin'), 'chin');
});

test('KKAMI 데이터: 6존 수치, 의도 대체 순서, 대사, 튜닝', () => {
  assert.deepEqual(Object.keys(KKAMI.zones).sort(), ['belly', 'chest', 'chin', 'flank', 'head', 'paw']);
  assert.equal(KKAMI.zones.belly.tireRate, 0.2);
  assert.equal(KKAMI.zones.chin.gain, 1.5);
  assert.equal(KKAMI.zones.paw.gain, 0);
  assert.equal(KKAMI.zones.belly.pet, true);
  assert.equal(KKAMI.zones.flank.pet, false);
  for (const k of ['IDLE_ROOM', 'CALL', 'PLAY_BALL', 'TREAT', 'ENTER_LAP', 'EXIT_LAP', 'IDLE_LAP', 'WATCH', 'WARN', 'BITE']) {
    assert.ok(Array.isArray(KKAMI.intents[k]) && KKAMI.intents[k].length > 0, k);
  }
  assert.deepEqual(KKAMI.intents.ENTER_LAP, ['lap_enter', 'lap_idle']);
  assert.deepEqual(KKAMI.intents.EXIT_LAP, ['lap_exit', 'room_idle']);
  for (const k of ['watch', 'warn', 'forgive', 'bite', 'sigh', 'lock', 'call', 'ball', 'churu', 'land', 'levelup']) {
    assert.ok(Array.isArray(KKAMI.lines[k]) && KKAMI.lines[k].every((s) => typeof s === 'string' && s.length > 0), k);
  }
  for (const [k, v] of Object.entries(KKAMI.tuning)) assert.ok(Number.isFinite(v), k);
  assert.equal(KKAMI.tuning.biteMaxSec, 7.5);
  assert.equal(KKAMI.tuning.watchDelaySec, 10);
  assert.equal(KKAMI.tuning.warnWindowSec, 1.5);
  assert.equal(KKAMI.tuning.grumpyWarnWindowSec, 1.0);
  assert.equal(KKAMI.tuning.lockSec, 8);
  assert.equal(KKAMI.tuning.landAtSec, 1.1);
});
