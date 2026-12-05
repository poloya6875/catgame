export const Haptics = {
  enabled: true,
  lastPurrMs: 0,
  tickPurr(intensity, breathSwell) {
    if (!this.enabled || intensity < 0.08) return;
    const now = performance.now();
    if (now - this.lastPurrMs < 46) return;
    this.lastPurrMs = now;
    const amp = Math.max(12, Math.min(85, Math.round((18 + 48 * intensity) * (0.55 + 0.45 * breathSwell))));
    if (window.AndroidBridge && window.AndroidBridge.purrPulse) {
      window.AndroidBridge.purrPulse(26, amp);
    } else if (navigator.vibrate) {
      navigator.vibrate(14);
    }
  },
  watchAlert() {
    if (!this.enabled) return;
    if (window.AndroidBridge && window.AndroidBridge.watchAlert) {
      window.AndroidBridge.watchAlert();
    } else if (navigator.vibrate) {
      navigator.vibrate([45, 65, 60]);
    }
  },
  annoyTick() {
    if (!this.enabled) return;
    if (window.AndroidBridge && window.AndroidBridge.annoyTick) {
      window.AndroidBridge.annoyTick();
    } else if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  },
  biteImpact() {
    if (!this.enabled) return;
    if (window.AndroidBridge && window.AndroidBridge.biteImpact) {
      window.AndroidBridge.biteImpact();
    } else if (navigator.vibrate) {
      navigator.vibrate([95, 45, 130]);
    }
  }
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.bgmGain = null;
    this.purrGain = null;
    this.purrSource = null;
    this.enabled = true;
    this.purrPitch = 1.0;
    this.meowPitch = 1.0;
    this.initialized = false;
  }

  async unlockAndLoad() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (this.initialized) return;
    this.initialized = true;

    const files = ['bgm_cozy', 'purr_loop', 'meow_happy', 'trill_select', 'watch_alert', 'annoy_meow', 'bite_chomp', 'ui_tap'];
    await Promise.all(files.map(async (name) => {
      try {
        const res = await fetch(`audio/${name}.wav`);
        const arr = await res.arrayBuffer();
        this.buffers[name] = await this.ctx.decodeAudioData(arr);
      } catch (e) { console.warn('Audio load warn:', name, e); }
    }));

    if (this.buffers['bgm_cozy']) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.buffers['bgm_cozy'];
      src.loop = true;
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.enabled ? 0.26 : 0;
      src.connect(this.bgmGain).connect(this.ctx.destination);
      src.start(0);
    }

    if (this.buffers['purr_loop']) {
      this.purrSource = this.ctx.createBufferSource();
      this.purrSource.buffer = this.buffers['purr_loop'];
      this.purrSource.loop = true;
      this.purrGain = this.ctx.createGain();
      this.purrGain.gain.value = 0;
      this.purrSource.connect(this.purrGain).connect(this.ctx.destination);
      this.purrSource.start(0);
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.bgmGain) this.bgmGain.gain.value = on ? 0.26 : 0;
    if (!on && this.purrGain) this.purrGain.gain.value = 0;
  }

  updatePurr(intensity, dt) {
    if (!this.purrGain || !this.purrSource) return;
    const target = this.enabled ? Math.min(1, Math.max(0, intensity)) * 0.95 : 0;
    const cur = this.purrGain.gain.value;
    this.purrGain.gain.value = cur + (target - cur) * Math.min(1, dt * 6);
    this.purrSource.playbackRate.value = this.purrPitch * (0.94 + 0.12 * intensity);
  }

  stopPurr() {
    if (this.purrGain) this.purrGain.gain.value = 0;
  }

  playSfx(name, pitch = 1.0, vol = 0.85) {
    if (!this.enabled || !this.ctx || !this.buffers[name]) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    src.playbackRate.value = pitch;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.ctx.destination);
    src.start(0);
  }
}
