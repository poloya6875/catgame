// 유대감 점수(BP) → 레벨. 순수 모듈. BP는 절대 줄지 않는다(줄이는 코드는 여기에 없다).
export const LEVEL_BP = [0, 30, 80, 150, 250, 400, 600, 900];

const safeBp = (bp) => (typeof bp === 'number' && Number.isFinite(bp) && bp > 0 ? bp : 0);

export function levelForBp(bp) {
  const v = safeBp(bp);
  let level = 1;
  for (let i = 1; i < LEVEL_BP.length; i++) if (v >= LEVEL_BP[i]) level = i + 1;
  return level;
}

// 현재 레벨 안에서의 진행률 0~1. 만렙은 1.
export function levelProgress(bp) {
  const v = safeBp(bp);
  const level = levelForBp(v);
  if (level >= LEVEL_BP.length) return 1;
  const lo = LEVEL_BP[level - 1];
  const hi = LEVEL_BP[level];
  return (v - lo) / (hi - lo);
}
