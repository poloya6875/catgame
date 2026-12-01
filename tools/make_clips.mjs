// 원본 가로 영상(Assets/Video/<src>.mp4)에서 web/art/video/clips.json 의 조각을
// 540x960 세로 압축본(clip_<name>.mp4, 오디오 없음)으로 잘라 낸다.
// 사용: node tools/make_clips.mjs [조각이름 ...]   (이름이 없으면 전부)
import { readFileSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'Assets', 'Video');
const outDir = path.join(root, 'web', 'art', 'video');
const MAX_BYTES = 1_500_000;
const CRF_START = 26;
const CRF_MAX = 34;

const cfg = JSON.parse(readFileSync(path.join(outDir, 'clips.json'), 'utf8'));
const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(cfg.clips);
mkdirSync(outDir, { recursive: true });

function encode(name, clip, crf) {
  const input = path.join(srcDir, `${clip.src}.mp4`);
  if (!existsSync(input)) throw new Error(`원본 없음: ${input}`);
  const out = path.join(outDir, `clip_${name}.mp4`);
  const vf = `crop=ih*9/16:ih:(iw-ih*9/16)*${clip.cropX}:0,scale=${cfg.width}:${cfg.height}`;
  execFileSync('ffmpeg', [
    '-v', 'error', '-y',
    '-ss', String(clip.start), '-to', String(clip.end), '-i', input,
    '-vf', vf, '-an',
    '-c:v', 'libx264', '-crf', String(crf), '-preset', 'slow', '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', out,
  ], { stdio: ['ignore', 'inherit', 'inherit'] });
  return { out, size: statSync(out).size };
}

for (const name of names) {
  const clip = cfg.clips[name];
  if (!clip) throw new Error(`clips.json 에 없는 조각: ${name}`);
  let crf = CRF_START;
  let r = encode(name, clip, crf);
  while (r.size > MAX_BYTES && crf < CRF_MAX) {
    crf += 2;
    r = encode(name, clip, crf);
  }
  if (r.size > MAX_BYTES) throw new Error(`${name}: crf ${crf} 에서도 ${r.size} 바이트 (> ${MAX_BYTES})`);
  console.log(`${name}: ${clip.src} ${clip.start}-${clip.end}s cropX=${clip.cropX} crf=${crf} ${r.size} bytes`);
}
