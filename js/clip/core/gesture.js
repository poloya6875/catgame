// 터치 샘플 → 쓰다듬기 손동작(속도 등급, 정지 시간, 원 그리기). 순수 모듈: DOM·Date 없음.
// 좌표는 "스테이지 높이를 1로 한 단위", 시간은 초.

const SPEED_WINDOW = 0.15;   // 속도는 최근 이 시간의 경로 길이로 잰다
const CIRCLE_WINDOW = 1.5;   // 원 판정 창
const STILL_BELOW = 0.25;
const SLOW_BELOW = 0.9;
const NORMAL_BELOW = 1.8;
const CIRCLE_SWEEP = (3 * Math.PI) / 2;
const CIRCLE_MAX_R = 0.12;
const CIRCLE_MIN_R = 0.03;   // 제자리 떨림을 원으로 보지 않는다
const CIRCLE_RING = 0.4;     // 최소 반지름/최대 반지름: 중심을 지나는 왕복 직선을 거른다

export function createGesture() {
  let samples = [];
  let firstT = null;
  let lastMoveT = null;

  const speedAt = (t) => {
    const lo = t - SPEED_WINDOW;
    let i = samples.length - 1;
    while (i >= 0 && samples[i].t > t) i--;     // 미래 샘플은 무시
    let len = 0;
    let prev = null;
    let span = 0;
    for (let k = i; k >= 0; k--) {
      const s = samples[k];
      if (prev) { len += Math.hypot(prev.x - s.x, prev.y - s.y); span = prev.t - s.t + span; }
      prev = s;
      if (s.t < lo) break;                      // 창 바로 앞의 샘플까지만 쓴다
    }
    return span > 0 ? len / span : 0;           // 실제 걸친 시간으로 나눠 샘플 간격에 둔감하게
  };

  function push(t, x, y) {
    if (![t, x, y].every(Number.isFinite)) return;
    const last = samples[samples.length - 1];
    if (last && t < last.t) return;             // 시간 역행은 버린다
    samples.push({ t, x, y });
    if (firstT === null) firstT = t;
    const cut = t - CIRCLE_WINDOW - SPEED_WINDOW;
    while (samples.length > 2 && samples[1].t < cut) samples.shift();
    if (speedAt(t) >= STILL_BELOW) lastMoveT = t;
  }

  function isCircle(t) {
    const pts = samples.filter((s) => s.t >= t - CIRCLE_WINDOW && s.t <= t);
    if (pts.length < 8) return false;
    const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    let minR = Infinity;
    let maxR = 0;
    for (const p of pts) {
      const r = Math.hypot(p.x - cx, p.y - cy);
      minR = Math.min(minR, r);
      maxR = Math.max(maxR, r);
    }
    if (maxR > CIRCLE_MAX_R || maxR < CIRCLE_MIN_R || minR < CIRCLE_RING * maxR) return false;
    let sweep = 0;
    let prev = Math.atan2(pts[0].y - cy, pts[0].x - cx);
    for (let i = 1; i < pts.length; i++) {
      const a = Math.atan2(pts[i].y - cy, pts[i].x - cx);
      let d = a - prev;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      sweep += d;
      prev = a;
    }
    return Math.abs(sweep) >= CIRCLE_SWEEP;
  }

  function frame(t) {
    if (!Number.isFinite(t)) t = lastMoveT ?? firstT ?? 0;
    const speed = speedAt(t);
    let speedClass = 'still';
    if (speed >= NORMAL_BELOW) speedClass = 'fast';
    else if (speed >= SLOW_BELOW) speedClass = 'normal';
    else if (speed >= STILL_BELOW) speedClass = 'slow';
    let holdSec = 0;
    if (speedClass === 'still' && firstT !== null) holdSec = Math.max(0, t - (lastMoveT ?? firstT));
    return { speed, speedClass, holdSec, circle: isCircle(t) };
  }

  function reset() {
    samples = [];
    firstT = null;
    lastMoveT = null;
  }

  return { push, frame, reset };
}
