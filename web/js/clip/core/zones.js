// 스테이지 좌표(0~1) → 존 이름. 순수 모듈.
// 초기 경계값은 새 전신 영상 기준(머리 y≈0.10~0.33, 앞발 0.43~0.53, 배 0.50~0.85, 뒷발 0.86~0.94). 영상이 바뀌면 여기만 고친다.

const HEAD_BELOW = 0.28;
const CHIN_BELOW = 0.40;
const CHEST_BELOW = 0.50;
const BELLY_BELOW = 0.84;
const BELLY_X_MIN = 0.25;
const BELLY_X_MAX = 0.75;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export function zoneAt(relX, relY) {
  const x = clamp01(Number.isFinite(relX) ? relX : 0.5);
  const y = clamp01(Number.isFinite(relY) ? relY : 0.5);
  if (y < HEAD_BELOW) return 'head';
  if (y < CHIN_BELOW) return 'chin';
  if (y < CHEST_BELOW) return 'chest';
  if (y < BELLY_BELOW) return x >= BELLY_X_MIN && x <= BELLY_X_MAX ? 'belly' : 'flank';
  return 'paw';
}

// 새 존이 2프레임 연속 같아야 바뀐다(경계에서 깜빡임 방지). null(손 뗌)은 즉시 반영한다.
export function createZoneTracker() {
  let confirmed = null;
  let pending = null;
  let count = 0;
  return {
    update(zone) {
      if (zone === null || zone === undefined) {
        confirmed = null; pending = null; count = 0;
        return null;
      }
      if (zone === confirmed) { pending = null; count = 0; return confirmed; }
      if (zone === pending) count++;
      else { pending = zone; count = 1; }
      if (count >= 2) { confirmed = zone; pending = null; count = 0; }
      return confirmed;
    },
  };
}
