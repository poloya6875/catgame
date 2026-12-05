// 자막(말풍선) 우선순위 큐. 순수 모듈: 시간은 인자(ms)로만 받는다.
// 한 번에 1개만 보이고, 우선순위(0 혼잣말 < 1 동작 대사 < 2 쳐다봄/칭찬 < 3 경고·깨묾)로 끼어든다.
const MIN_MS = 2000;
const MAX_MS = 5000;
const BASE_MS = 1200;
const PER_CHAR_MS = 90;
const SAME_PRIORITY_MIN_SHOWN_MS = 800;
const MAX_QUEUE = 2;

export function durationMs(text) {
  const n = [...String(text)].length; // 이모지는 1글자
  return Math.min(MAX_MS, Math.max(MIN_MS, BASE_MS + PER_CHAR_MS * n));
}

export function createCaptionQueue() {
  let current = null;       // { text, mood, priority, shownAt, until }
  let queue = [];           // 대기 중인 자막(들어온 순서)
  let pendingShow = null;   // 다음 tick에서 알려 줄 새 표시
  let hideFlag = false;
  let lastNow = 0;

  const start = (c, now) => ({ ...c, shownAt: now, until: now + durationMs(c.text) });
  const show = (c, now) => { current = start(c, now); pendingShow = { text: c.text, mood: c.mood }; hideFlag = false; };

  // 가장 높은 우선순위, 같으면 먼저 들어온 것의 인덱스
  const bestIndex = () => {
    let bi = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].priority > queue[bi].priority) bi = i;
    return bi;
  };

  function push(c, nowMs) {
    if (!c || typeof c.text !== 'string' || c.text.length === 0) return;
    const now = Number.isFinite(nowMs) ? nowMs : lastNow;
    lastNow = now;
    const item = {
      text: c.text,
      mood: typeof c.mood === 'string' ? c.mood : 'cozy',
      priority: Number.isFinite(c.priority) ? Math.min(3, Math.max(0, c.priority)) : 1,
    };
    if (!current) { show(item, now); return; }
    if (item.priority > current.priority) { show(item, now); return; }
    if (item.priority === current.priority && now - current.shownAt >= SAME_PRIORITY_MIN_SHOWN_MS) { show(item, now); return; }
    queue.push(item);
    if (queue.length > MAX_QUEUE) {
      let drop = 0; // 가장 낮은 우선순위, 같으면 가장 오래된 것
      for (let i = 1; i < queue.length; i++) if (queue[i].priority < queue[drop].priority) drop = i;
      queue.splice(drop, 1);
    }
  }

  function tick(nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : lastNow;
    lastNow = now;
    if (current && now >= current.until) {
      current = null;
      if (queue.length) show(queue.splice(bestIndex(), 1)[0], now);
      else hideFlag = true;
    } else if (current && queue.length) {
      // 같은 우선순위로 대기 중인 자막은 현재가 0.8초 이상 보인 뒤 교체한다
      const bi = bestIndex();
      if (queue[bi].priority >= current.priority && now - current.shownAt >= SAME_PRIORITY_MIN_SHOWN_MS) show(queue.splice(bi, 1)[0], now);
    }
    if (pendingShow) {
      const s = pendingShow;
      pendingShow = null;
      return { show: s, hide: false };
    }
    if (hideFlag) {
      hideFlag = false;
      return { show: null, hide: true };
    }
    return { show: null, hide: false };
  }

  function clear() {
    current = null;
    queue = [];
    pendingShow = null;
    hideFlag = true;
  }

  return { push, tick, clear };
}
