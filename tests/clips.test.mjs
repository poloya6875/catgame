// clips.json의 모든 조각이 규격에 맞는 압축본으로 존재하는지 검사한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'web', 'art', 'video');
const cfg = JSON.parse(readFileSync(path.join(dir, 'clips.json'), 'utf8'));
// 게임이 반드시 쓰는 조각. 그 밖의 조각은 clips.json이 정한다(새 영상은 데이터만 추가).
const REQUIRED = ['room_idle', 'room_call', 'room_ball', 'room_churu', 'lap_idle', 'lap_watch', 'lap_bite', 'lap_enter', 'lap_exit'];

test('clips.json 형식과 필수 조각 9개', () => {
  assert.equal(cfg.width, 540);
  assert.equal(cfg.height, 960);
  for (const n of REQUIRED) assert.ok(cfg.clips[n], `필수 조각 없음: ${n}`);
  for (const [n, c] of Object.entries(cfg.clips)) {
    assert.equal(typeof c.src, 'string', n);
    assert.ok(c.end > c.start && c.start >= 0, n);
    assert.ok(c.cropX >= 0 && c.cropX <= 1, n);
    assert.equal(typeof c.loop, 'boolean', n);
  }
});

for (const [name, c] of Object.entries(cfg.clips)) {
  test(`clip_${name}.mp4`, () => {
    const f = path.join(dir, `clip_${name}.mp4`);
    assert.ok(existsSync(f), `없음: ${f}`);
    assert.ok(statSync(f).size <= 1_500_000, `크기 초과: ${statSync(f).size}`);
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', f], { encoding: 'utf8' }));
    const v = info.streams.find((s) => s.codec_type === 'video');
    assert.ok(v, '영상 스트림 없음');
    assert.equal(v.width, 540);
    assert.equal(v.height, 960);
    assert.ok(!info.streams.some((s) => s.codec_type === 'audio'), '오디오 스트림이 있음');
    const dur = parseFloat(info.format.duration);
    assert.ok(Math.abs(dur - (c.end - c.start)) <= 0.25, `길이 ${dur} vs ${c.end - c.start}`);
  });
}
