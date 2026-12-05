// 화면 그리기(링, 손 커서, 자막, 점프 효과, 하트). DOM은 createUi 안에서만 만진다(import 시점에는 접근 없음).
import { createCaptionQueue } from './captions.js';

const MAX_HEARTS = 12;
const LAUNCH_HOLD_MS = 350;
const LAND_MS = 300;

export function createUi(els) {
  const { stage, speech, ring, hand, level, bondFill, vfxLayer } = els;
  const queue = createCaptionQueue();
  let handShown = null;   // 'pet' | 'bitten'
  let launchTimer = 0;
  let landTimer = 0;

  function showCaption(c, nowMs = performance.now()) {
    queue.push(c, nowMs);
  }

  // 매 프레임 호출: 큐가 알려 주는 대로 자막을 바꾸거나 숨긴다.
  function update(nowMs = performance.now()) {
    const r = queue.tick(nowMs);
    if (r.show) {
      speech.textContent = r.show.text;
      speech.dataset.mood = r.show.mood;
      speech.style.animation = 'none';   // 같은 기분이 다시 와도 떨림 애니메이션을 다시 돌린다
      void speech.offsetWidth;
      speech.style.animation = '';
      speech.classList.add('show');
    } else if (r.hide) {
      speech.classList.remove('show');
    }
  }

  function setRing(view, x, y, visible) {
    ring.classList.toggle('show', !!visible);
    if (!visible) return;
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    ring.dataset.ring = view.ring;
    ring.style.setProperty('--fill', String(Math.max(0.08, Math.min(1, view.tire))));
  }

  function setHand(x, y, visible, bitten) {
    hand.classList.toggle('show', !!visible);
    if (!visible) return;
    hand.style.left = `${x}px`;
    hand.style.top = `${y}px`;
    const want = bitten ? 'bitten' : 'pet';
    if (handShown !== want) {
      handShown = want;
      hand.src = bitten ? 'art/hand_bitten.png' : 'art/hand_pet.png';
    }
  }

  const setLevel = (lv) => { level.textContent = `Lv.${lv}`; };
  const setJoy = (v) => { bondFill.style.width = `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`; };

  function heart(x, y) {
    if (vfxLayer.childElementCount >= MAX_HEARTS) return;
    const h = document.createElement('div');
    h.className = 'heart';
    h.textContent = '❤';
    h.style.color = Math.random() < 0.5 ? '#ff6b81' : '#ff8fa3';
    h.style.left = `${x + (Math.random() - 0.5) * 24}px`;
    h.style.top = `${y}px`;
    h.style.setProperty('--dx', `${(Math.random() - 0.5) * 50}px`);
    h.addEventListener('animationend', () => h.remove());
    vfxLayer.appendChild(h);
  }

  function burstHearts(n) {
    const rect = stage.getBoundingClientRect();
    for (let i = 0; i < n; i++) heart(rect.width * (0.3 + Math.random() * 0.4), rect.height * (0.5 + Math.random() * 0.2));
  }

  function fx(name) {
    const body = document.body;
    if (name === 'jump_launch') {
      body.classList.add('fx-launch');
      clearTimeout(launchTimer);
      launchTimer = setTimeout(() => body.classList.remove('fx-launch'), LAUNCH_HOLD_MS);
    } else if (name === 'land') {
      body.classList.remove('fx-land');
      void body.offsetWidth;
      body.classList.add('fx-land');
      clearTimeout(landTimer);
      landTimer = setTimeout(() => body.classList.remove('fx-land'), LAND_MS);
    }
  }

  return { showCaption, update, setRing, setHand, setLevel, setJoy, heart, burstHearts, fx };
}
