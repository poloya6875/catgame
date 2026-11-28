// Ultra-detailed Photorealistic 2.5D Live-Rendered Lap Stage (WebGL)
// Features: 32x48 anatomical mesh rig, breathing + live specular shading, front-paw kneading ("꾹꾹이"),
// independent ear twitches, tail swish, soft-body finger squish, slow-blinking, and seamless expression cross-fading.

export const LAP_RIG_CONFIG = {
  kkami: {
    headUv: [0.49, 0.78],
    earLUv: [0.28, 0.87],
    earRUv: [0.59, 0.93],
    pawLUv: [0.35, 0.65],
    pawRUv: [0.61, 0.67],
    bellyUv: [0.52, 0.43],
    tailUv: [0.70, 0.16],
    hasAnnoyTex: true,
    zones: [
      { type: 'chin',      x: 0.33, y: 0.23, w: 0.32, h: 0.09, label: '💕 턱 (최애)' },
      { type: 'head',      x: 0.25, y: 0.07, w: 0.46, h: 0.16, label: '💕 머리 · 귀' },
      { type: 'frontpaws', x: 0.26, y: 0.32, w: 0.46, h: 0.10, label: '🐾 앞발' },
      { type: 'belly',     x: 0.23, y: 0.42, w: 0.60, h: 0.29, label: '💖 통통 분홍 배 (최애!)' },
      { type: 'hindpaws',  x: 0.20, y: 0.70, w: 0.50, h: 0.18, label: '💢 뒷발 젤리 주의!' },
      { type: 'tail',      x: 0.48, y: 0.73, w: 0.40, h: 0.23, label: '💢 꼬리 주의!' }
    ]
  },
  ragdoll: {
    headUv: [0.50, 0.77],
    earLUv: [0.37, 0.90],
    earRUv: [0.69, 0.89],
    pawLUv: [0.38, 0.60],
    pawRUv: [0.63, 0.59],
    bellyUv: [0.50, 0.42],
    tailUv: [0.72, 0.16],
    hasAnnoyTex: false,
    zones: [
      { type: 'chin',      x: 0.32, y: 0.24, w: 0.36, h: 0.09, label: '💕 턱' },
      { type: 'head',      x: 0.26, y: 0.09, w: 0.48, h: 0.15, label: '💕 머리' },
      { type: 'frontpaws', x: 0.25, y: 0.33, w: 0.50, h: 0.11, label: '🐾 앞발' },
      { type: 'belly',     x: 0.22, y: 0.44, w: 0.56, h: 0.28, label: '💖 폭신 배' },
      { type: 'hindpaws',  x: 0.12, y: 0.72, w: 0.74, h: 0.15, label: '💢 뒷발 주의!' },
      { type: 'tail',      x: 0.45, y: 0.74, w: 0.48, h: 0.23, label: '💢 꼬리 주의!' }
    ]
  },
  sphynx: {
    headUv: [0.50, 0.71],
    earLUv: [0.32, 0.85],
    earRUv: [0.68, 0.86],
    pawLUv: [0.40, 0.53],
    pawRUv: [0.60, 0.53],
    bellyUv: [0.50, 0.36],
    tailUv: [0.60, 0.22],
    hasAnnoyTex: false,
    zones: [
      { type: 'chin',      x: 0.34, y: 0.29, w: 0.32, h: 0.08, label: '💕 턱' },
      { type: 'head',      x: 0.26, y: 0.13, w: 0.48, h: 0.16, label: '💕 머리' },
      { type: 'frontpaws', x: 0.28, y: 0.39, w: 0.44, h: 0.11, label: '🐾 앞발' },
      { type: 'belly',     x: 0.26, y: 0.50, w: 0.48, h: 0.23, label: '💖 찹쌀떡 배' },
      { type: 'hindpaws',  x: 0.26, y: 0.73, w: 0.46, h: 0.16, label: '💢 뒷발 주의!' },
      { type: 'tail',      x: 0.46, y: 0.66, w: 0.30, h: 0.24, label: '💢 꼬리 주의!' }
    ]
  },
  ksh: {
    headUv: [0.50, 0.76],
    earLUv: [0.35, 0.88],
    earRUv: [0.64, 0.89],
    pawLUv: [0.42, 0.62],
    pawRUv: [0.61, 0.62],
    bellyUv: [0.50, 0.42],
    tailUv: [0.68, 0.16],
    hasAnnoyTex: false,
    zones: [
      { type: 'chin',      x: 0.32, y: 0.23, w: 0.36, h: 0.09, label: '💕 턱' },
      { type: 'head',      x: 0.26, y: 0.11, w: 0.48, h: 0.13, label: '💕 머리' },
      { type: 'frontpaws', x: 0.26, y: 0.32, w: 0.48, h: 0.11, label: '🐾 앞발' },
      { type: 'belly',     x: 0.22, y: 0.43, w: 0.56, h: 0.29, label: '💖 치즈 배' },
      { type: 'hindpaws',  x: 0.14, y: 0.73, w: 0.72, h: 0.14, label: '💢 뒷발 주의!' },
      { type: 'tail',      x: 0.46, y: 0.74, w: 0.46, h: 0.22, label: '💢 꼬리 주의!' }
    ]
  },
  persian: {
    headUv: [0.51, 0.77],
    earLUv: [0.36, 0.87],
    earRUv: [0.66, 0.87],
    pawLUv: [0.41, 0.61],
    pawRUv: [0.61, 0.61],
    bellyUv: [0.50, 0.42],
    tailUv: [0.68, 0.18],
    hasAnnoyTex: false,
    zones: [
      { type: 'chin',      x: 0.32, y: 0.22, w: 0.36, h: 0.08, label: '💕 턱' },
      { type: 'head',      x: 0.26, y: 0.11, w: 0.48, h: 0.12, label: '💕 머리' },
      { type: 'frontpaws', x: 0.26, y: 0.31, w: 0.48, h: 0.12, label: '🐾 앞발' },
      { type: 'belly',     x: 0.22, y: 0.43, w: 0.56, h: 0.27, label: '💖 솜사탕 배' },
      { type: 'hindpaws',  x: 0.12, y: 0.70, w: 0.72, h: 0.14, label: '💢 뒷발 주의!' },
      { type: 'tail',      x: 0.42, y: 0.68, w: 0.54, h: 0.28, label: '💢 꼬리 주의!' }
    ]
  }
};

export class PhotorealLapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: true });
    this.gridX = 32;
    this.gridY = 48;
    this.texCache = {};
    this.baseTex = null;
    this.blendTex = null;
    this.blendAlpha = 0;
    this.displayedExpr = 'idle';
    this.catId = 'kkami';

    // Independent organic micro-animation timers
    this.time = 0;
    this.earTwitchL = 0;
    this.earTwitchR = 0;
    this._nextEarTwitch = 2.4;

    this._initGl();
  }

  _initGl() {
    const gl = this.gl;
    if (!gl) return;

    const vs = `
      attribute vec2 a_pos;
      attribute vec2 a_uv;
      attribute float a_shade;
      varying vec2 v_uv;
      varying float v_shade;
      void main() {
        gl_Position = vec4(a_pos * 2.0 - 1.0, 0.0, 1.0);
        v_uv = vec2(a_uv.x, 1.0 - a_uv.y);
        v_shade = a_shade;
      }
    `;
    const fs = `
      precision mediump float;
      varying vec2 v_uv;
      varying float v_shade;
      uniform sampler2D u_tex0;
      uniform sampler2D u_tex1;
      uniform float u_blend;
      uniform float u_warmth;
      void main() {
        vec4 c0 = texture2D(u_tex0, v_uv);
        vec4 c1 = texture2D(u_tex1, v_uv);
        vec4 col = mix(c0, c1, u_blend);
        // Subtle organic 3D surface lighting shift from breathing & soft-body finger indentation!
        col.rgb *= (1.0 + v_shade * 0.16);
        // Subtle warm purring golden-pink glow when blissful
        col.rgb += vec3(0.032, 0.016, 0.008) * u_warmth;
        gl_FragColor = vec4(col.rgb, 1.0);
      }
    `;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;

    this.posBuf = gl.createBuffer();
    this.uvBuf = gl.createBuffer();
    this.shadeBuf = gl.createBuffer();
    this.idxBuf = gl.createBuffer();

    const indices = [];
    const stride = this.gridX + 1;
    for (let y = 0; y < this.gridY; y++) {
      for (let x = 0; x < this.gridX; x++) {
        const i0 = y * stride + x;
        const i1 = i0 + 1;
        const i2 = i0 + stride;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
    }
    this.indexCount = indices.length;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    const vCount = (this.gridX + 1) * (this.gridY + 1);
    this.verts = new Float32Array(vCount * 2);
    this.uvs = new Float32Array(vCount * 2);
    this.shades = new Float32Array(vCount);

    this.aPos = gl.getAttribLocation(prog, 'a_pos');
    this.aUv = gl.getAttribLocation(prog, 'a_uv');
    this.aShade = gl.getAttribLocation(prog, 'a_shade');
    this.uTex0 = gl.getUniformLocation(prog, 'u_tex0');
    this.uTex1 = gl.getUniformLocation(prog, 'u_tex1');
    this.uBlend = gl.getUniformLocation(prog, 'u_blend');
    this.uWarmth = gl.getUniformLocation(prog, 'u_warmth');
  }

  loadTexture(url) {
    if (this.texCache[url]) return Promise.resolve(this.texCache[url]);
    const gl = this.gl;
    if (!gl) return Promise.resolve(null);
    return new Promise((resolve) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([42, 32, 28, 255]));
      const img = new Image();
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        this.texCache[url] = tex;
        resolve(tex);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async preloadCat(catId) {
    this.catId = catId;
    const cfg = LAP_RIG_CONFIG[catId] || LAP_RIG_CONFIG.kkami;
    const states = cfg.hasAnnoyTex ? ['idle', 'happy', 'watch', 'annoy', 'bite'] : ['idle', 'happy', 'watch', 'bite'];
    await Promise.all(states.map((s) => this.loadTexture(`art/lap/${catId}_${s}.jpg`)));
    this.baseTex = this.texCache[`art/lap/${catId}_idle.jpg`];
    this.blendTex = this.baseTex;
    this.blendAlpha = 0;
    this.displayedExpr = 'idle';
  }

  setExpression(expr) {
    const cfg = LAP_RIG_CONFIG[this.catId] || LAP_RIG_CONFIG.kkami;
    const resolved = (expr === 'annoy' && !cfg.hasAnnoyTex) ? 'watch' : expr;
    if (this.displayedExpr === resolved) return;
    const nextT = this.texCache[`art/lap/${this.catId}_${resolved}.jpg`];
    if (!nextT) return;
    this.baseTex = this.texCache[`art/lap/${this.catId}_${this.displayedExpr}.jpg`] || this.baseTex;
    this.blendTex = nextT;
    this.blendAlpha = 0;
    this.displayedExpr = resolved;
  }

  triggerEarTwitch(side = 0) {
    if (side <= 0) this.earTwitchL = 1.0;
    if (side >= 0) this.earTwitchR = 1.0;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
    if (w > 0 && h > 0 && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      if (this.gl) this.gl.viewport(0, 0, w, h);
    }
  }

  getCoverCrop() {
    const texAspect = 768 / 1376;
    const scrAspect = (this.canvas.clientWidth || 1) / (this.canvas.clientHeight || 1);
    let uMin = 0, uMax = 1, vMin = 0, vMax = 1;
    if (scrAspect > texAspect) {
      const visH = texAspect / scrAspect;
      vMin = (1 - visH) * 0.5;
      vMax = 1 - vMin;
    } else {
      const visW = scrAspect / texAspect;
      uMin = (1 - visW) * 0.5;
      uMax = 1 - uMin;
    }
    return { uMin, uMax, vMin, vMax };
  }

  hitTestZone(localX, localY, w, h) {
    const cfg = LAP_RIG_CONFIG[this.catId] || LAP_RIG_CONFIG.kkami;
    const { uMin, uMax, vMin, vMax } = this.getCoverCrop();
    const texX = uMin + (localX / Math.max(1, w)) * (uMax - uMin);
    const texY = vMin + (localY / Math.max(1, h)) * (vMax - vMin);
    for (const z of cfg.zones) {
      if (texX >= z.x && texX <= z.x + z.w && texY >= z.y && texY <= z.y + z.h) {
        return z.type;
      }
    }
    return 'none';
  }

  render(dt, params) {
    const gl = this.gl;
    if (!gl || !this.baseTex) return;
    this.resize();
    this.time += dt;

    // Crossfade transition speed (crisp & fluid ~0.14s)
    if (this.blendAlpha < 1) {
      this.blendAlpha = Math.min(1, this.blendAlpha + dt * 7.2);
      if (this.blendAlpha >= 1) {
        this.baseTex = this.blendTex;
        this.blendAlpha = 0;
      }
    }

    // Autonomous subtle feline ear twitches!
    this._nextEarTwitch -= dt;
    if (this._nextEarTwitch <= 0) {
      this._nextEarTwitch = 2.6 + Math.random() * 4.2;
      if (Math.random() < 0.5) this.earTwitchL = 1.0;
      else this.earTwitchR = 1.0;
    }
    this.earTwitchL = Math.max(0, this.earTwitchL - dt * 4.2);
    this.earTwitchR = Math.max(0, this.earTwitchR - dt * 4.2);

    const cfg = LAP_RIG_CONFIG[this.catId] || LAP_RIG_CONFIG.kkami;
    const { uMin, uMax, vMin, vMax } = this.getCoverCrop();
    const breath = Math.sin(params.breathPhase);
    const purr = params.purrAmount || 0;
    const kneadL = Math.sin(this.time * 4.6) * (0.004 + 0.011 * purr);
    const kneadR = -Math.sin(this.time * 4.6) * (0.004 + 0.011 * purr);
    const tailFreq = 2.0 + (params.annoyAmount || 0) * 7.5 + (params.watchZoom || 0) * 5.0;
    const tailAmp = 0.008 + (params.annoyAmount || 0) * 0.022 + (params.watchZoom || 0) * 0.014;
    const tailSway = Math.sin(this.time * tailFreq) * tailAmp;

    const eLKick = Math.sin(this.earTwitchL * Math.PI * 2.5) * this.earTwitchL * 0.014;
    const eRKick = Math.sin(this.earTwitchR * Math.PI * 2.5) * this.earTwitchR * 0.014;

    let ptr = 0;
    let sPtr = 0;
    for (let iy = 0; iy <= this.gridY; iy++) {
      const ny = iy / this.gridY; // 0 = bottom, 1 = top
      for (let ix = 0; ix <= this.gridX; ix++) {
        const nx = ix / this.gridX;
        const edgePin = Math.min(1, Math.sin(nx * Math.PI) * Math.sin(ny * Math.PI) * 1.65);

        let dx = 0, dy = 0, shade = 0;

        // 1. Organic Belly Breathing + subtle real-time specular rise
        const bx = (nx - cfg.bellyUv[0]) / 0.29;
        const by = (ny - cfg.bellyUv[1]) / 0.22;
        const bDist2 = bx * bx + by * by;
        if (bDist2 < 2.6) {
          const bw = Math.exp(-1.35 * bDist2) * params.breathAmp * breath;
          dx += (nx - cfg.bellyUv[0]) * bw * 1.45;
          dy += (ny - cfg.bellyUv[1]) * bw * 1.15 + bw * 0.22;
          shade += bw * 9.0; // subtle warm light rise on belly inhale!
        }

        // 2. Front-Paw Alternating Kneading ("꾹꾹이"!)
        for (const [pUv, kAmt] of [[cfg.pawLUv, kneadL], [cfg.pawRUv, kneadR]]) {
          const px = (nx - pUv[0]) / 0.12;
          const py = (ny - pUv[1]) / 0.09;
          const pDist2 = px * px + py * py;
          if (pDist2 < 2.2) {
            const pw = Math.exp(-1.8 * pDist2);
            dy += kAmt * pw;
            dx += (nx - pUv[0]) * kAmt * 2.5 * pw;
          }
        }

        // 3. Independent Realistic Ear Twitches ("귀 쫑긋/움찔")
        if (Math.abs(eLKick) > 0.0002) {
          const ex = (nx - cfg.earLUv[0]) / 0.11;
          const ey = (ny - cfg.earLUv[1]) / 0.10;
          const ed2 = ex * ex + ey * ey;
          if (ed2 < 2.0) {
            const ew = Math.exp(-2.0 * ed2);
            dx -= eLKick * ew;
            dy -= eLKick * 0.65 * ew;
          }
        }
        if (Math.abs(eRKick) > 0.0002) {
          const ex = (nx - cfg.earRUv[0]) / 0.11;
          const ey = (ny - cfg.earRUv[1]) / 0.10;
          const ed2 = ex * ex + ey * ey;
          if (ed2 < 2.0) {
            const ew = Math.exp(-2.0 * ed2);
            dx += eRKick * ew;
            dy -= eRKick * 0.65 * ew;
          }
        }

        // 4. Tail Swish (gentle when happy, sharp whip when annoyed/watching!)
        {
          const tx = (nx - cfg.tailUv[0]) / 0.22;
          const ty = (ny - cfg.tailUv[1]) / 0.15;
          const td2 = tx * tx + ty * ty;
          if (td2 < 2.4) {
            const tw = Math.exp(-1.6 * td2);
            dx += tailSway * tw;
            dy += Math.abs(tailSway) * 0.35 * tw;
          }
        }

        // 5. Head Lean into Chin/Ear Scratches + Watch Mode Intense Forward Zoom!
        {
          const hx = (nx - cfg.headUv[0]) / 0.30;
          const hy = (ny - cfg.headUv[1]) / 0.22;
          const hDist2 = hx * hx + hy * hy;
          if (hDist2 < 2.6) {
            const hw = Math.exp(-1.2 * hDist2);
            dx += params.headTiltX * hw;
            dy += params.headTiltY * hw;
            if (params.watchZoom > 0.001) {
              dx += (nx - cfg.headUv[0]) * 0.048 * params.watchZoom * hw;
              dy += (ny - cfg.headUv[1]) * 0.048 * params.watchZoom * hw;
            }
          }
        }

        // 6. Soft-Body Finger Petting Squish & Ripple + Finger Contact Shadow!
        if (params.rippleStr > 0.001) {
          const tx = (nx - params.touchUvX) / 0.18;
          const ty = (ny - params.touchUvY) / 0.14;
          const tDist2 = tx * tx + ty * ty;
          if (tDist2 < 3.2) {
            const tw = Math.exp(-1.45 * tDist2) * params.rippleStr;
            const wave = Math.sin(Math.sqrt(tDist2) * 5.2 - params.ripplePhase) * 0.0048 * tw;
            dx += params.dragOffX * tw + (nx - params.touchUvX) * wave * 4.2;
            dy += params.dragOffY * tw + (ny - params.touchUvY) * wave * 4.2;
            shade -= tw * 0.35; // gentle soft shadow right under petting fingertips!
          }
        }

        // 7. Rapid Feisty Bite Lunge Toward Hand!
        if (params.biteLunge > 0.001) {
          const ux = (nx - cfg.headUv[0]) / 0.40;
          const uy = (ny - (cfg.headUv[1] - 0.06)) / 0.36;
          const uDist2 = ux * ux + uy * uy;
          if (uDist2 < 2.8) {
            const lw = Math.exp(-1.05 * uDist2) * params.biteLunge;
            const toHandX = (params.biteUvX - cfg.headUv[0]) * 0.28;
            const toHandY = (params.biteUvY - cfg.headUv[1]) * 0.28;
            dx += ((nx - cfg.headUv[0]) * 0.16 + toHandX) * lw;
            dy += ((ny - cfg.headUv[1]) * 0.16 + toHandY) * lw;
          }
        }

        this.verts[ptr] = Math.min(1, Math.max(0, nx + dx * edgePin));
        this.verts[ptr + 1] = Math.min(1, Math.max(0, ny + dy * edgePin));
        this.uvs[ptr] = uMin + (uMax - uMin) * nx;
        this.uvs[ptr + 1] = vMin + (vMax - vMin) * ny;
        this.shades[sPtr++] = shade;
        ptr += 2;
      }
    }

    gl.useProgram(this.prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.verts, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.uvs, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.aUv);
    gl.vertexAttribPointer(this.aUv, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.shadeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.shades, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.aShade);
    gl.vertexAttribPointer(this.aShade, 1, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.baseTex);
    gl.uniform1i(this.uTex0, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blendTex || this.baseTex);
    gl.uniform1i(this.uTex1, 1);

    gl.uniform1f(this.uBlend, this.blendAlpha);
    gl.uniform1f(this.uWarmth, purr);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
  }
}
