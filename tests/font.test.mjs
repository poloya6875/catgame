// 글꼴 파일과 clip.html의 정적 구성을 검사한다(브라우저 없이).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = (p) => path.join(root, 'web', p);
const html = readFileSync(web('clip.html'), 'utf8');

test('Jua 부분집합 woff2가 있고 700KB 이하이며 라이선스 파일이 함께 있다', () => {
  const f = web('fonts/Jua-subset.v1.woff2');
  assert.ok(existsSync(f), '글꼴 파일 없음');
  assert.ok(statSync(f).size <= 700_000, `크기 ${statSync(f).size}`);
  assert.equal(readFileSync(f).subarray(0, 4).toString('latin1'), 'wOF2');
  assert.ok(existsSync(web('fonts/Jua-OFL.txt')), 'OFL 라이선스 파일 없음');
});

test('clip.html: @font-face, 새 HUD 요소, 기분별 자막, 점프 효과 클래스가 있고 annoy 사진은 없다', () => {
  assert.match(html, /@font-face\s*{[^}]*font-family:\s*'Jua'[^}]*fonts\/Jua-subset\.v1\.woff2/s);
  for (const id of ['ring', 'hand', 'level', 'speech', 'bond-fill']) assert.match(html, new RegExp(`id="${id}"`), id);
  for (const m of ['cozy', 'happy', 'sulk', 'grumpy']) assert.match(html, new RegExp(`#speech\\[data-mood="${m}"\\]`), m);
  assert.match(html, /body\.fx-launch/);
  assert.match(html, /body\.fx-land/);
  assert.match(html, /prefers-reduced-motion/);
  assert.ok(!/lap-photo|kkami_annoy/.test(html), 'annoy 사진 요소가 남아 있다');
  assert.match(html, /hand_pet\.png/);
});

test('말풍선은 터치를 가로채지 않고 글자 크기가 22px 이상이다', () => {
  const rule = /#speech\s*{[^}]*}/s.exec(html)[0];
  assert.match(rule, /pointer-events:\s*none/);
  assert.match(rule, /clamp\(22px,\s*6\.4vw,\s*30px\)/);
});

test('움직임 줄이기: 까칠 자막 떨림을 끄는 규칙은 기본 규칙보다 뒤에 있어야 적용된다', () => {
  const base = html.indexOf('#speech[data-mood="grumpy"] { background');
  assert.ok(base > 0, '기본 까칠 규칙 없음');
  const reduced = [...html.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*{([^}]*{[^}]*}\s*)+}/g)];
  const off = reduced.find((m) => m[0].includes('#speech[data-mood="grumpy"]') && /animation:\s*none/.test(m[0]));
  assert.ok(off, '움직임 줄이기 블록에 까칠 자막 규칙이 없다');
  assert.ok(off.index > base, '움직임 줄이기 규칙이 기본 규칙보다 앞에 있어 덮어써진다');
});
