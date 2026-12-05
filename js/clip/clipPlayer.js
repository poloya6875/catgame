// 영상 조각 플레이어: <video> 2개를 겹쳐 놓고 숨은 쪽에 다음 조각을 먼저 로드한 뒤
// 첫 프레임이 준비되면 200ms 크로스페이드로 교체한다.
//
// 규칙 요약
// - 새 play()는 이전 play()를 항상 대체한다(시퀀스 토큰). 대체된 play의 Promise는 'error'로
//   정리되고(= 정상 종료 아님), 대체된 조각에 대해서는 onEnded가 절대 호출되지 않는다.
//   (Promise가 'ended'가 되는 경우는 그 조각이 실제로 끝났을 때뿐이다.)
// - 비루프 조각이 끝나면 마지막 프레임에 머무른다(되감기/비우기 없음). 다음 play()까지 그대로.
// - 루프 조각은 크로스페이드를 시작하자마자 'looping'으로 resolve 한다.
// - 모르는 이름 / 로드 실패 / play() 거부(NotAllowedError 등)는 던지지 않고 'error'로 resolve 한다.
// - onEnded(name)는 "이 비루프 조각은 끝났으니 다음으로 넘어가라"는 진행 신호다. 정상 종료뿐 아니라
//   비루프 조각의 진짜 실패(로드 오류 / 준비 시간 초과 / play() 거부)에서도 현재 play에 대해 정확히
//   한 번 호출된다. 대체(supersede)된 play에서는 절대 호출되지 않는다. 루프 조각의 실패는 'error'만 반환.
// - play()의 Promise는 'error'가 실패와 대체(supersede)를 모두 뜻하므로, 호출자는 Promise 결과로
//   흐름을 제어하면 안 된다. 흐름 제어는 onEnded로만 한다.
// - pause()가 play() 진행 중에 끼어들어도(AbortError) 조각은 죽지 않고, resume() 때 재생이 시작된다.
// - 비루프 조각은 ended 이벤트가 안 와도 (end-start)+2초 뒤에 onEnded를 호출한다.
//
// import 시점에는 DOM을 건드리지 않는다. DOM은 생성자에서만 만진다.

const FADE_MS = 200;
const READY_TIMEOUT_MS = 8000;
const FALLBACK_EXTRA_SEC = 2;

export class ClipPlayer {
  /**
   * @param {HTMLElement} container  <video> 2개가 쌓일 요소
   * @param {{baseUrl?: string, manifestUrl?: string}} [opts]
   */
  constructor(container, opts = {}) {
    this.container = container;
    this.baseUrl = opts.baseUrl ?? 'art/video/';
    this.manifestUrl = opts.manifestUrl ?? 'art/video/clips.json';
    this.clips = null;
    this.width = 0;
    this.height = 0;
    /** 비루프 조각이 끝날 때 호출된다 (타임아웃 폴백 포함). */
    this.onEnded = () => {};

    this._loadPromise = null;
    this._seq = 0;
    this._cur = null; // 현재(가장 최근) play 상태
    this._paused = false;
    this._pauseCount = 0;
    this._fadeTimer = null;

    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(container) : null;
    if (cs && cs.position === 'static') container.style.position = 'relative';
    container.style.overflow = 'hidden';

    this.videos = [this._makeVideo(), this._makeVideo()];
    this._active = null; // 아직 아무 것도 보이지 않는다
  }

  _makeVideo() {
    const v = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.preload = 'auto';
    v.setAttribute('preload', 'auto');
    v.disablePictureInPicture = true;
    const s = v.style;
    s.position = 'absolute';
    s.left = '0';
    s.top = '0';
    s.width = '100%';
    s.height = '100%';
    s.objectFit = 'cover';
    s.opacity = '0';
    s.transition = `opacity ${FADE_MS}ms linear`;
    s.pointerEvents = 'none';
    this.container.appendChild(v);
    return v;
  }

  /** clips.json 읽기. 동시 호출은 한 번만 fetch 한다. */
  load() {
    if (this.clips) return Promise.resolve();
    if (!this._loadPromise) {
      this._loadPromise = (async () => {
        const res = await fetch(this.manifestUrl);
        if (!res.ok) throw new Error(`clips.json HTTP ${res.status}`);
        const json = await res.json();
        this.clips = json.clips || {};
        this.width = json.width || 0;
        this.height = json.height || 0;
      })();
      this._loadPromise.catch(() => { this._loadPromise = null; }); // 실패하면 재시도 가능
    }
    return this._loadPromise;
  }

  /** 파일을 fetch 해서 브라우저 캐시에 올린다. 실패해도 resolve (콘솔 경고만). */
  async preload(names) {
    await Promise.all((names || []).map(async (name) => {
      const url = this._url(name);
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await res.blob(); // 본문을 끝까지 받아야 HTTP 캐시에 저장된다 (blob URL은 만들지 않는다)
      } catch (e) {
        console.warn(`[ClipPlayer] preload 실패: ${name}`, e);
      }
    }));
  }

  _url(name) {
    return `${this.baseUrl}clip_${name}.mp4`;
  }

  /**
   * @param {string} name
   * @param {{loop?: boolean}} [opts]  loop 생략 시 clips.json의 loop 값을 쓴다
   * @returns {Promise<'ended'|'looping'|'error'>}
   */
  async play(name, opts = {}) {
    if (!this.clips) {
      try {
        await this.load();
      } catch (e) {
        console.warn('[ClipPlayer] clips.json 로드 실패', e);
        return 'error';
      }
    }
    const def = this.clips[name];
    if (!def) {
      console.warn(`[ClipPlayer] 알 수 없는 조각: ${name}`);
      return 'error'; // 현재 재생 중인 조각은 건드리지 않는다
    }
    const loop = opts.loop ?? !!def.loop;

    // 이전 play 대체: 아직 끝나지 않았다면 'error'로 정리하고 타이머를 끈다.
    if (this._cur) this._settle(this._cur, 'error');

    const cur = { token: ++this._seq, name, loop, def, done: false, started: false, timer: null, video: null, resolve: null };
    cur.promise = new Promise((r) => { cur.resolve = r; });
    this._cur = cur;
    this._start(cur).catch((e) => {
      console.warn(`[ClipPlayer] ${name} 재생 실패`, e);
      this._fail(cur);
    });
    return cur.promise;
  }

  _isCurrent(cur) {
    return this._cur === cur && !cur.done;
  }

  /** 한 번만 정리한다. 처음 정리될 때만 true. */
  _settle(cur, result) {
    if (cur.done) return false;
    cur.done = true;
    clearTimeout(cur.timer);
    cur.timer = null;
    cur.resolve(result);
    return true;
  }

  /** 현재 play의 진짜 실패. 'error'로 정리하고, 비루프 조각이면 onEnded(진행 신호)도 한 번 호출한다. */
  _fail(cur) {
    if (this._settle(cur, 'error') && !cur.loop) this._fireEnded(cur.name);
  }

  async _start(cur) {
    const incoming = this.videos[0] === this._active ? this.videos[1] : this.videos[0];
    const outgoing = incoming === this.videos[0] ? this.videos[1] : this.videos[0];
    cur.video = incoming;

    // 숨은 쪽을 비운다 (이전 크로스페이드의 정리 타이머가 이 영상을 멈추지 못하게 끈다).
    clearTimeout(this._fadeTimer);
    incoming.onended = null;
    incoming.onerror = null;
    incoming.pause();
    incoming.style.transition = 'none';
    incoming.style.opacity = '0';
    void incoming.offsetWidth; // 리플로우로 즉시 반영
    incoming.style.transition = `opacity ${FADE_MS}ms linear`;
    incoming.loop = cur.loop;

    // 첫 프레임이 준비될 때까지 로드
    const ready = await this._waitReady(incoming, this._url(cur.name));
    if (!this._isCurrent(cur)) return; // 그 사이 대체됨 — 이 영상은 새 play가 가져갔을 수 있으니 건드리지 않는다
    if (!ready) {
      console.warn(`[ClipPlayer] 로드 실패/시간 초과: ${cur.name}`);
      this._fail(cur);
      return;
    }

    incoming.currentTime = 0;
    if (!cur.loop) incoming.onended = () => this._onVideoEnded(cur);

    // pause()가 진행 중인 play()를 끊으면 AbortError가 난다. 이는 실패가 아니므로,
    // 일시정지 상태면 재생 없이 크로스페이드까지 진행하고(resume()이 재생+타이머를 맡는다),
    // 이미 resume 되었다면 다시 play()를 시도한다.
    for (let attempt = 0; !this._paused; attempt++) {
      const pauseCount = this._pauseCount;
      try {
        await incoming.play();
        if (!this._isCurrent(cur)) return;
        break;
      } catch (e) {
        if (!this._isCurrent(cur)) return;
        if (e && e.name === 'AbortError' && this._pauseCount !== pauseCount && attempt < 3) continue;
        console.warn(`[ClipPlayer] play() 거부: ${cur.name}`, e && e.name);
        incoming.pause();
        this._fail(cur); // 숨은 채로 두고, 다음 play()는 정상 동작한다
        return;
      }
    }

    // 크로스페이드
    incoming.style.opacity = '1';
    outgoing.style.opacity = '0';
    this._active = incoming;
    this._fadeTimer = setTimeout(() => {
      this._fadeTimer = null;
      if (outgoing !== this._active) outgoing.pause();
    }, FADE_MS + 50);
    cur.started = true;

    if (cur.loop) {
      this._settle(cur, 'looping');
    } else if (!this._paused) {
      this._arm(cur);
    }
  }

  /** 첫 프레임(readyState>=2)이 준비되면 true, 오류/시간 초과면 false. */
  _waitReady(video, url) {
    return new Promise((resolve) => {
      let t = null;
      const finish = (ok) => {
        clearTimeout(t);
        video.removeEventListener('loadeddata', onOk);
        video.removeEventListener('canplay', onOk);
        video.removeEventListener('error', onErr);
        resolve(ok);
      };
      const onOk = () => finish(true);
      const onErr = () => finish(false);
      video.addEventListener('loadeddata', onOk);
      video.addEventListener('canplay', onOk);
      video.addEventListener('error', onErr);
      t = setTimeout(() => finish(false), READY_TIMEOUT_MS);
      video.src = url; // 새 src 할당은 항상 로드 알고리즘을 다시 돌린다
    });
  }

  _onVideoEnded(cur) {
    // 마지막 프레임에 머문다: 아무 것도 하지 않는다 (되감기 X). ended 상태의 video는 그대로 마지막 프레임을 보여준다.
    if (this._settle(cur, 'ended')) this._fireEnded(cur.name);
  }

  /** 폴백 타이머: 남은 길이 + 2초 뒤에도 ended가 안 오면 onEnded를 호출한다. */
  _arm(cur) {
    clearTimeout(cur.timer);
    if (cur.done || cur.loop) return;
    const dur = Math.max(0, cur.def.end - cur.def.start);
    const pos = cur.video && Number.isFinite(cur.video.currentTime) ? cur.video.currentTime : 0;
    const ms = (Math.max(0, dur - pos) + FALLBACK_EXTRA_SEC) * 1000;
    cur.timer = setTimeout(() => {
      cur.timer = null;
      if (this._settle(cur, 'ended')) {
        if (cur.video) cur.video.pause(); // 마지막 프레임 근처에서 정지
        this._fireEnded(cur.name);
      }
    }, ms);
  }

  _fireEnded(name) {
    try {
      this.onEnded(name);
    } catch (e) {
      console.error('[ClipPlayer] onEnded 핸들러 오류', e);
    }
  }

  pause() {
    this._paused = true;
    this._pauseCount++;
    for (const v of this.videos) v.pause();
    const cur = this._cur;
    if (cur && !cur.done) {
      clearTimeout(cur.timer);
      cur.timer = null;
    }
  }

  resume() {
    if (!this._paused) return;
    this._paused = false;
    const cur = this._cur;
    const v = this._active;
    // 끝나서 마지막 프레임에 머문 영상(ended)은 다시 재생하지 않는다 (play()하면 처음부터 재생되어 버린다)
    if (v && !v.ended) {
      const p = v.play();
      if (p && p.catch) p.catch((e) => console.warn('[ClipPlayer] resume 거부', e && e.name));
    }
    if (cur && !cur.done && cur.started && !cur.loop && cur.video === v) this._arm(cur);
  }
}
