// 저장: localStorage['kkami.save'] 한 칸(JSON, v:1). 저장소는 주입한다(null 허용 → 메모리만).
// 손상된 값은 'kkami.save.bak'에 보관하고 기본값으로 시작한다. 쓰기·읽기 예외는 삼킨다.
const KEY = 'kkami.save';
const BAK = 'kkami.save.bak';

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function defaults() {
  return { v: 1, settings: { sound: true }, cats: { kkami: { bp: 0, plays: 0, bites: 0, lastPlayed: 0 } } };
}

// 구조가 맞으면 정리된 데이터를, 구조가 틀리면 null을 돌려준다.
function normalize(raw) {
  if (!isObj(raw)) return null;
  if (raw.cats !== undefined && !isObj(raw.cats)) return null;
  if (raw.settings !== undefined && !isObj(raw.settings)) return null;
  const d = defaults();
  const k = isObj(raw.cats) && isObj(raw.cats.kkami) ? raw.cats.kkami : {};
  d.cats.kkami = { bp: num(k.bp), plays: Math.floor(num(k.plays)), bites: Math.floor(num(k.bites)), lastPlayed: num(k.lastPlayed) };
  if (isObj(raw.settings) && typeof raw.settings.sound === 'boolean') d.settings.sound = raw.settings.sound;
  return d;
}

export function createSave(storage) {
  let data = defaults();
  let text = null;
  try { text = storage ? storage.getItem(KEY) : null; } catch (_) { text = null; }
  if (typeof text === 'string') {
    let parsed = null;
    let ok = false;
    try { parsed = JSON.parse(text); ok = true; } catch (_) { ok = false; }
    const clean = ok ? normalize(parsed) : null;
    if (clean) data = clean;
    else { try { storage.setItem(BAK, text); } catch (_) { /* 보관 실패는 무시 */ } }
  }

  return {
    get data() { return data; },
    // fn은 복사본을 고치고, 예외 없이 끝나야 반영된다.
    update(fn) {
      const draft = JSON.parse(JSON.stringify(data));
      fn(draft);
      data = normalize(draft) || data;
    },
    flush() {
      try { if (storage) storage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* 저장 불가: 메모리로 계속 */ }
    },
  };
}
