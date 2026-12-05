// 실사 영상 조각 게임(web/clip.html) 종단 스모크 테스트.
// 사용: cd tests && npm i && node smoke.mjs
// 자체 정적 서버(Range 지원)를 띄우고, 헤드리스 Chrome으로 5개 세션을 동시에 돌린 뒤 서버를 끈다.
// 모든 검사가 통과해야 종료 코드 0.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { STATES } from '../web/js/clip/clipMachine.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, '../web');
const OUT = path.join(HERE, 'out');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ARGS = ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ───────── 정적 서버 (Range 지원) ─────────
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
};

function startServer() {
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith('/')) rel += 'index.html';
      const file = path.resolve(WEB, '.' + rel);
      if (file !== WEB && !file.startsWith(WEB + path.sep)) { res.writeHead(403).end(); return; }
      fs.stat(file, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404).end('not found'); return; }
        const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
        const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
        const range = req.headers.range;
        let start = 0; let end = st.size - 1; let status = 200;
        if (range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (m && (m[1] !== '' || m[2] !== '')) {
            if (m[1] === '') { start = Math.max(0, st.size - Number(m[2])); }
            else { start = Number(m[1]); if (m[2] !== '') end = Math.min(end, Number(m[2])); }
            if (start > end || start >= st.size) {
              res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
              return;
            }
            status = 206;
            headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`;
          }
        }
        headers['Content-Length'] = end - start + 1;
        res.writeHead(status, headers);
        if (req.method === 'HEAD') { res.end(); return; }
        const stream = fs.createReadStream(file, { start, end });
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        stream.pipe(res);
      });
    } catch (e) {
      res.writeHead(500).end(String(e));
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

// ───────── 검사 기록 ─────────
const ALL_SESSIONS = []; // 세션이 중간에 예외로 끝나도 그때까지의 결과를 잃지 않는다
function makeSession(name) {
  const s = { name, results: [], shots: [], notes: [] };
  ALL_SESSIONS.push(s);
  s.check = (label, ok, detail = '') => { s.results.push({ label: `[${name}] ${label}`, ok: !!ok, detail: String(detail) }); return !!ok; };
  // 알려진 제품 문제를 문서화하는 검사: 실패해도 XFAIL로 명시 출력하고 종료 코드는 0 (STRICT=1이면 FAIL로 취급).
  // 통과하면 XPASS(문제가 고쳐짐)로 출력한다. 조용히 건너뛰지 않는다.
  s.xcheck = (label, ok, detail = '') => { s.results.push({ label: `[${name}] ${label}`, ok: !!ok, xfail: true, detail: String(detail) }); return !!ok; };
  s.note = (t) => s.notes.push(`[${name}] ${t}`);
  return s;
}

async function waitFor(fn, timeoutMs, intervalMs = 100) {
  const t0 = Date.now();
  for (;;) {
    let v;
    try { v = await fn(); } catch (_) { v = false; }
    if (v) return { ok: true, v, ms: Date.now() - t0 };
    if (Date.now() - t0 >= timeoutMs) return { ok: false, v, ms: Date.now() - t0 };
    await sleep(intervalMs);
  }
}

// 페이지 에러 수집 (pageerror, console error, HTTP >= 400). 경고는 따로 모은다.
function trackErrors(page) {
  const t = { errors: [], warns: [] };
  page.on('pageerror', (e) => t.errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') t.errors.push('console.error: ' + m.text());
    else if (m.type() === 'warn' || m.type() === 'warning') t.warns.push(m.text());
  });
  page.on('response', (r) => { if (r.status() >= 400) t.errors.push(`HTTP ${r.status()} ${r.url()}`); });
  return t;
}

const getState = (page) => page.evaluate(() => window.__clipDebug.getState());
const stateName = async (page) => (await getState(page)).state;
const waitState = (page, wanted, timeoutMs) => {
  const list = Array.isArray(wanted) ? wanted : [wanted];
  return waitFor(async () => (list.includes(await stateName(page)) ? true : false), timeoutMs);
};

async function openGame(browser, base, { width, height, init } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1.5 });
  if (init) await page.evaluateOnNewDocument(init);
  const errs = trackErrors(page);
  await page.goto(`${base}/clip.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__clipDebug, { timeout: 10000 });
  return { page, errs };
}

async function shot(s, page, name) {
  const file = path.join(OUT, `${s.name}_${name}.png`);
  await page.screenshot({ path: file });
  s.shots.push(file);
}

const stageRect = (page) => page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });

// 실제 터치 경로(CDP touch)로 스테이지의 y 비율 부근을 좌우로 문지른다.
async function touchStroke(page, yFrac, ms, { onMid, xFrac = 0.5, amp = 0.15, stopWhen } = {}) {
  const r = await stageRect(page);
  const cdp = await page.createCDPSession();
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  // stopWhen은 별도 폴링으로 돌려 터치 이동 간격(<150ms)을 해치지 않는다
  const stopFlag = { v: false };
  const poller = stopWhen ? (async () => { while (!stopFlag.v && !stopFlag.done) { if (await stopWhen().catch(() => false)) stopFlag.v = true; await sleep(100); } })() : null;
  const cx = r.x + r.w * xFrac;
  const y0 = r.y + r.h * yFrac;
  await touch('touchStart', cx, y0);
  const t0 = Date.now();
  let i = 0; let midDone = false;
  while (Date.now() - t0 < ms) {
    if (stopFlag.v) break;
    i++;
    await touch('touchMove', cx + Math.sin(i / 3) * r.w * amp, y0 + Math.cos(i / 4) * r.h * 0.012);
    if (!midDone && onMid && Date.now() - t0 > ms / 2) { midDone = true; await onMid(); }
    await sleep(16);
  }
  await touch('touchEnd');
  stopFlag.done = true;
  if (poller) await poller;
  await cdp.detach().catch(() => {});
}

const clickDock = (page, event) => page.evaluate((ev) => {
  const b = document.querySelector(`.dock button[data-event="${ev}"]`);
  if (!b) throw new Error('no button ' + ev);
  b.click();
  return b.disabled;
}, event);

// ───────── 세션 A: 412x915 주 흐름 (a)~(f) ─────────
async function sessionA(browser, base, ctx) {
  const s = makeSession('A-412x915');
  const { page, errs } = await openGame(browser, base, { width: 412, height: 915 });
  await sleep(500);
  const overlayVisible = await page.evaluate(() => !document.getElementById('start-overlay').classList.contains('hidden'));
  s.check('(a) 시작 화면이 보인다', overlayVisible);
  await shot(s, page, '0_start');
  s.check('(a) 시작 전 상태는 MENU', (await stateName(page)) === 'MENU');

  await page.tap('#start-btn');
  const r1 = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('(a) 시작 탭 -> ROOM_IDLE', r1.ok, `${r1.ms}ms`);
  await sleep(1200);
  await shot(s, page, '1_room_idle');
  const layout = await page.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect();
    const vids = [...document.querySelectorAll('#video-layer video')];
    const act = vids.find((v) => parseFloat(v.style.opacity) > 0.5);
    const vr = act ? act.getBoundingClientRect() : null;
    return {
      overlayHidden: document.getElementById('start-overlay').classList.contains('hidden'),
      ratio: st.width / st.height,
      fill: vr ? Math.abs(vr.width - st.width) < 1.5 && Math.abs(vr.height - st.height) < 1.5 : false,
      vw: act ? act.videoWidth : 0, vh: act ? act.videoHeight : 0, playing: act ? !act.paused : false,
      dockRoom: document.getElementById('dock-room').classList.contains('show'),
    };
  });
  s.check('시작 화면이 사라진다', layout.overlayHidden);
  const lblHidden = await waitFor(() => page.evaluate(() => !document.getElementById('loading-label').classList.contains('show')), 4000);
  s.check('첫 영상이 looping이 되면 "불러오는 중..." 라벨이 사라진다', lblHidden.ok);
  const a915 = await page.evaluate(() => ({ pill: getComputedStyle(document.getElementById('putdown-pill')).display }));
  s.check('412x915(세로로 긴 화면): HUD 알약은 숨고 하단 도크 방식 유지', a915.pill === 'none', JSON.stringify(a915));
  s.check('스테이지 비율 9:16', Math.abs(layout.ratio - 9 / 16) < 0.01, layout.ratio.toFixed(4));
  s.check('활성 영상이 스테이지를 꽉 채운다 / 디코드됨 / 재생 중', layout.fill && layout.vw > 0 && layout.playing, JSON.stringify(layout));
  s.check('거실 도크 표시', layout.dockRoom);

  // 털실공, 츄르 (스크린샷용 + 거실 흐름)
  await clickDock(page, 'ball');
  const rb = await waitState(page, 'ROOM_BALL', 2000);
  s.check('ball 클릭 -> ROOM_BALL', rb.ok);
  await sleep(1800);
  await shot(s, page, '2_ball');
  const rbi = await waitState(page, 'ROOM_IDLE', 12000);
  s.check('ball 끝나면 ROOM_IDLE 복귀', rbi.ok, `${rbi.ms}ms`);
  await clickDock(page, 'churu');
  const rc = await waitState(page, 'ROOM_CHURU', 2000);
  s.check('churu 클릭 -> ROOM_CHURU', rc.ok);
  await sleep(1800);
  await shot(s, page, '3_churu');
  const rci = await waitState(page, 'ROOM_IDLE', 12000);
  s.check('churu 끝나면 ROOM_IDLE 복귀', rci.ok, `${rci.ms}ms`);

  // (b) call -> LAP_PETTING
  await page.evaluate(() => {
    window.__fxSeen = { launch: false, land: false };
    new MutationObserver(() => {
      if (document.body.classList.contains('fx-launch')) window.__fxSeen.launch = true;
      if (document.body.classList.contains('fx-land')) window.__fxSeen.land = true;
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  });
  await clickDock(page, 'call');
  const rcall = await waitState(page, 'ROOM_CALL', 2000);
  s.check('call 클릭 -> ROOM_CALL', rcall.ok);
  await sleep(2000);
  await shot(s, page, '4_call');
  const rl = await waitState(page, 'LAP_PETTING', 30000);
  s.check('(b) call -> 30초 안에 LAP_PETTING', rl.ok, `${rl.ms}ms`);
  const fxSeen = await page.evaluate(() => window.__fxSeen);
  s.check('(b) 점프 효과: fx-launch와 fx-land 클래스가 붙었다 떨어진다', fxSeen.launch && fxSeen.land, JSON.stringify(fxSeen));
  await sleep(800);
  await shot(s, page, '5_lap_petting');

  // (c) 디버그 stroke belly 3초 -> affection 증가
  const a0 = (await getState(page)).affection;
  let heartsSeen = 0;
  const strokeP = page.evaluate(() => window.__clipDebug.stroke('chin', 3));
  await sleep(1600);
  heartsSeen = await page.evaluate(() => document.querySelectorAll('.heart').length);
  await shot(s, page, '6_hearts');
  await strokeP;
  const a1 = (await getState(page)).affection;
  s.check('(c) stroke(chin,3) 후 affection 증가', a1 > a0 + 0.05, `${a0.toFixed(3)} -> ${a1.toFixed(3)}`);
  s.check('(c) 쓰다듬는 동안 하트가 뜬다', heartsSeen > 0, `hearts=${heartsSeen}`);
  s.check('(c) 쓰다듬은 뒤에도 LAP_PETTING', (await stateName(page)) === 'LAP_PETTING');

  // 기준값: 같은 3초를 실제 터치 경로로 (360x640 세션과 비교)
  let ringHand = null;
  const b0 = (await getState(page)).affection;
  await touchStroke(page, 0.34, 3000, { onMid: async () => { ringHand = await page.evaluate(() => ({ ring: document.getElementById('ring').classList.contains('show'), hand: document.getElementById('hand').classList.contains('show') })); } });
  const b1 = (await getState(page)).affection;
  ctx.refDelta = b1 - b0;
  s.check('실제 터치로 chin(0.34) 쓰다듬기 -> affection 증가', b1 > b0 + 0.03, `${b0.toFixed(3)} -> ${b1.toFixed(3)} (delta ${ctx.refDelta.toFixed(3)})`);

  s.check('쓰다듬는 동안 손가락 링과 손 커서가 보인다', ringHand && ringHand.ring && ringHand.hand, JSON.stringify(ringHand));
  const fontOk = await waitFor(() => page.evaluate(() => document.fonts.check('22px Jua')), 4000);
  s.check('Jua 글꼴이 로드된다', fontOk.ok);

  // 경고 -> 용서: 배를 4.4초 문지르면 경고, 손을 떼면 용서(BP +2)
  const bp0 = (await getState(page)).bp;
  const bellyP = page.evaluate(() => window.__clipDebug.stroke('belly', 4.4));
  const warnSeen = await waitState(page, 'LAP_WARN', 6000);
  await bellyP;
  const forgiven = await waitState(page, 'LAP_PETTING', 3000);
  const bp1 = (await getState(page)).bp;
  s.check('경고 -> 용서: 배를 문지르면 LAP_WARN', warnSeen.ok, `${warnSeen.ms}ms`);
  s.check('경고 뒤 손을 떼면 용서되어 LAP_PETTING, BP +2 이상', forgiven.ok && bp1 - bp0 >= 2, `bp ${bp0} -> ${bp1}`);

  // (d) 쓰다듬지 않고 기다리기: LAP_WATCH -> LAP_BITE -> LAP_PETTING
  const tNoStroke = Date.now();
  const rw = await waitState(page, 'LAP_WATCH', 14000);
  s.check('(d) 방치 시 LAP_WATCH', rw.ok, `${((Date.now() - tNoStroke) / 1000).toFixed(1)}s`);
  await sleep(600);
  // 말풍선은 3초 뒤 사라지므로 (부하로 느린) 스크린샷보다 먼저 읽는다
  const speech = await page.evaluate(() => { const e = document.getElementById('speech'); return { text: e.textContent, shown: e.classList.contains('show') }; });
  await shot(s, page, '7_watch');
  s.check('(d) LAP_WATCH 말풍선 표시', speech.shown && speech.text.length > 0, JSON.stringify(speech));
  const rbite = await waitState(page, 'LAP_BITE', 10000);
  s.check('(d) 계속 방치하면 LAP_BITE', rbite.ok, `${rbite.ms}ms`);
  await sleep(700);
  await shot(s, page, '8_bite');
  const rback = await waitState(page, 'LAP_PETTING', 8000);
  s.check('(d) 물기 끝나면 LAP_PETTING 복귀', rback.ok, `${rback.ms}ms`);

  // 발 쓰다듬기 -> 경고(LAP_WARN)와 까칠한 큰 자막(스크린샷), 호감도 증가 없음
  await sleep(300);
  const p0 = (await getState(page)).affection;
  const pawP = page.evaluate(() => window.__clipDebug.stroke('paw', 1.0));
  await sleep(900);
  const warnInfo = await page.evaluate(() => {
    const e = document.getElementById('speech');
    return { state: window.__clipDebug.getState().state, shown: e.classList.contains('show'), mood: e.dataset.mood, size: parseFloat(getComputedStyle(e).fontSize) };
  });
  await shot(s, page, '9_warn');
  await pawP;
  const p1 = (await getState(page)).affection;
  s.check('발 쓰다듬기 -> LAP_WARN과 까칠 자막(22px 이상)', warnInfo.state === 'LAP_WARN' && warnInfo.shown && warnInfo.mood === 'grumpy' && warnInfo.size >= 22, JSON.stringify(warnInfo));
  s.check('발 쓰다듬기로는 호감도가 오르지 않는다', p1 <= p0 + 1e-6, `${p0.toFixed(3)} -> ${p1.toFixed(3)}`);

  // (e) putDown -> ROOM_IDLE
  const st = await stateName(page);
  if (st === 'LAP_PETTING') {
    await page.tap('#dock-lap [data-event=putDown]');
  } else {
    await waitState(page, 'LAP_PETTING', 6000);
    await page.tap('#dock-lap [data-event=putDown]');
  }
  const rp = await waitState(page, 'ROOM_IDLE', 9000);
  s.check('(e) putDown -> LAP_EXIT -> ROOM_IDLE', rp.ok);
  await sleep(1300);
  await shot(s, page, '10_putdown');
  const dockOk = await page.evaluate(() => document.getElementById('dock-room').classList.contains('show') && !document.getElementById('dock-lap').classList.contains('show'));
  s.check('(e) 내려놓은 뒤 거실 도크 표시', dockOk);

  // 저장: BP가 localStorage에 쓰이고 새로고침 뒤에도 유지된다
  await page.evaluate(() => window.__clipDebug.flushSave());
  const savedBp = await page.evaluate(() => JSON.parse(localStorage.getItem('kkami.save')).cats.kkami.bp);
  const liveBp = (await getState(page)).bp;
  s.check('BP가 localStorage(kkami.save)에 저장된다', savedBp === liveBp && liveBp >= 3, `saved ${savedBp} live ${liveBp}`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__clipDebug, { timeout: 10000 });
  const reloaded = await getState(page);
  s.check('새로고침 뒤에도 BP와 레벨이 유지된다', reloaded.bp === liveBp && reloaded.level >= 1, JSON.stringify(reloaded));

  s.check('(f) 전 과정 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  s.note(`console warnings: ${errs.warns.length}${errs.warns.length ? ' -> ' + errs.warns.slice(0, 3).join(' | ') : ''}`);
  await page.close();
  return s;
}

// ───────── 세션 B: 신뢰성 (autoplay 거부 / 잘못된 이벤트 / 연타 / visibilitychange) ─────────
async function sessionB(browser, base) {
  const s = makeSession('B-reliability');
  const init = `(() => {
    window.__denyPlay = false; window.__playDenied = 0;
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (window.__denyPlay) { window.__playDenied++; return Promise.reject(new DOMException('mock autoplay denied', 'NotAllowedError')); }
      return orig.apply(this, arguments);
    };
  })();`;
  const { page, errs } = await openGame(browser, base, { width: 412, height: 915, init });

  // (1) autoplay 거부
  await page.evaluate(() => { window.__denyPlay = true; });
  await page.tap('#start-btn');
  const den = await waitFor(() => page.evaluate(() => window.__playDenied > 0), 15000);
  s.check('(1) play()가 실제로 거부됐다 (모의 동작 확인)', den.ok);
  const back = await waitFor(() => page.evaluate(() => {
    const ov = document.getElementById('start-overlay'); const b = document.getElementById('start-btn');
    return !ov.classList.contains('hidden') && !b.disabled && b.textContent.trim() === '시작하기';
  }), 5000);
  s.check('(1) 거부되면 시작 화면이 다시 보인다 (버튼 복구)', back.ok);
  const msg = await page.evaluate(() => ({ t: document.getElementById('start-msg').textContent, lbl: document.getElementById('loading-label').classList.contains('show') }));
  s.check('(1) 거부되면 안내 문구가 보이고 로딩 라벨은 사라진다', msg.t.includes('다시 눌러') && !msg.lbl, JSON.stringify(msg));
  s.check('(1) 거부 후 상태는 MENU', (await stateName(page)) === 'MENU', await stateName(page));
  s.check('(1) 거부 중 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  await page.evaluate(() => { window.__denyPlay = false; });
  await page.tap('#start-btn');
  const msgGone = await page.evaluate(() => document.getElementById('start-msg').textContent === '');
  s.check('(1) 다음 시작 시도에서 안내 문구가 지워진다', msgGone);
  const again = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('(1) 거부 해제 후 다시 시작하면 ROOM_IDLE', again.ok, `${again.ms}ms`);
  s.check('(1) 재시작 후 시작 화면이 사라진다', await page.evaluate(() => document.getElementById('start-overlay').classList.contains('hidden')));

  // (2) 존재하지 않는 이벤트
  const before = await getState(page);
  let threw = null;
  const sendRes = await Promise.race([
    page.evaluate(() => {
      const out = [];
      for (const ev of ['nonexistent', '', 'room_ball', 'LAP_PETTING', undefined, null, 123, '__proto__', 'constructor']) {
        try { window.__clipDebug.send(ev); out.push('ok'); } catch (e) { out.push('throw:' + e.message); }
      }
      return out;
    }).catch((e) => { threw = e; return null; }),
    sleep(5000).then(() => 'timeout'),
  ]);
  const after = await getState(page);
  s.check('(2) 잘못된 이벤트 send는 던지지 않고 멈추지 않는다', Array.isArray(sendRes) && sendRes.every((x) => x === 'ok') && !threw, JSON.stringify(sendRes));
  s.check('(2) 잘못된 이벤트로 상태가 바뀌지 않는다', after.state === before.state, `${before.state} -> ${after.state}`);
  s.check('(2) 상태 이름은 항상 STATES 안', STATES.includes(after.state));
  const ping = await Promise.race([stateName(page), sleep(3000).then(() => 'hang')]);
  s.check('(2) 이후에도 페이지가 응답한다', ping === after.state, ping);

  // (3)+(4) 연타 + visibilitychange: 라운드 1 (ball 먼저)
  const seen = new Set();
  const order = ['ball', 'call', 'churu'];
  for (let i = 0; i < 12; i++) {
    await clickDock(page, order[i % 3]);
    seen.add(await stateName(page));
    await sleep(100);
  }
  s.check('(3) 연타(ball 시작) 중 상태는 항상 STATES 안', [...seen].every((x) => STATES.includes(x)), [...seen].join(','));
  s.check('(3) 연타 첫 입력만 받아 ROOM_BALL로 간다', seen.has('ROOM_BALL') && !seen.has('ROOM_CALL') && !seen.has('ROOM_CHURU'), [...seen].join(','));
  // (4) 영상 재생 중 백그라운드 전환 (비루프 조각)
  const vis1 = await visibilityCycle(page);
  s.check('(4) ROOM_BALL 재생 중 hidden->visible 후 상태 유효', STATES.includes(vis1.state), vis1.state);
  const settle1 = await waitState(page, ['ROOM_IDLE', 'LAP_PETTING'], 20000);
  s.check('(3)(4) 연타+백그라운드 전환 후에도 20초 안에 ROOM_IDLE/LAP_PETTING으로 복귀', settle1.ok, `${settle1.ms}ms -> ${await stateName(page)}`);
  const playingNow = () => page.evaluate(() => [...document.querySelectorAll('#video-layer video')].some((v) => !v.paused && parseFloat(v.style.opacity) > 0.5));
  s.check('(4) 복귀 후 영상이 재생 중 (크로스페이드 대기 최대 3초)', (await waitFor(playingNow, 3000)).ok);

  // 라운드 2: call 먼저 -> LAP_PETTING
  await waitState(page, 'ROOM_IDLE', 8000);
  const seen2 = new Set();
  const order2 = ['call', 'ball', 'churu'];
  for (let i = 0; i < 12; i++) {
    await clickDock(page, order2[i % 3]);
    seen2.add(await stateName(page));
    await sleep(100);
  }
  s.check('(3) 연타(call 시작) 중 상태는 항상 STATES 안', [...seen2].every((x) => STATES.includes(x)), [...seen2].join(','));
  const settle2 = await waitState(page, 'LAP_PETTING', 30000);
  s.check('(3) 연타(call 시작) 후 30초 안에 LAP_PETTING', settle2.ok, `${settle2.ms}ms`);
  // 무릎에서의 visibilitychange + 이후 게임 진행(쓰다듬기)
  const vis2 = await visibilityCycle(page);
  s.check('(4) LAP_PETTING 중 hidden->visible 후 상태 유효', STATES.includes(vis2.state), vis2.state);
  const c0 = (await getState(page)).affection;
  await page.evaluate(() => window.__clipDebug.stroke('belly', 1.5));
  const c1 = (await getState(page)).affection;
  s.check('(4) 백그라운드 전환 뒤에도 게임 루프가 돌아 쓰다듬기가 반영된다', c1 > c0 + 0.02, `${c0.toFixed(3)} -> ${c1.toFixed(3)}`);
  s.check('(4) 백그라운드 전환 뒤에도 영상 재생 중', (await waitFor(playingNow, 3000)).ok);

  // (3b) 머신에 직접 send: 잘못된 상태의 이벤트는 머신이 무시해야 한다 (DOM disabled 가드와 무관)
  const send = (ev) => page.evaluate((e) => { window.__clipDebug.send(e); return window.__clipDebug.getState().state; }, ev);
  await page.tap('#dock-lap [data-event=putDown]');
  await waitState(page, 'ROOM_IDLE', 9000);
  await sleep(300);
  s.check('(3b) ROOM_IDLE에서 send(ball) -> ROOM_BALL', (await send('ball')) === 'ROOM_BALL');
  const ignored = [];
  for (const ev of ['call', 'churu', 'ball', 'putDown', 'start']) ignored.push(await send(ev));
  s.check('(3b) ROOM_BALL 중 call/churu/ball/putDown/start는 무시된다', ignored.every((x) => x === 'ROOM_BALL'), ignored.join(','));
  const ended = await waitState(page, 'ROOM_IDLE', 12000);
  s.check('(3b) 무시된 이벤트 뒤에도 ball 클립이 끝나 ROOM_IDLE', ended.ok, `${ended.ms}ms`);
  s.check('(3b) ROOM_IDLE에서 send(putDown)은 무시', (await send('putDown')) === 'ROOM_IDLE');
  s.check('(3b) ROOM_IDLE에서 send(clipEnded)는 무시', (await send('clipEnded')) === 'ROOM_IDLE');
  s.check('(3b) send(call) -> ROOM_CALL, 그 중 send(ball)/send(churu)는 무시', (await send('call')) === 'ROOM_CALL' && (await send('ball')) === 'ROOM_CALL' && (await send('churu')) === 'ROOM_CALL');
  const lapAgain = await waitState(page, 'LAP_PETTING', 30000);
  s.check('(3b) call 클립 끝 -> LAP_PETTING', lapAgain.ok, `${lapAgain.ms}ms`);
  const lapIgn = [];
  for (const ev of ['ball', 'call', 'churu', 'start']) lapIgn.push(await send(ev));
  s.check('(3b) LAP_PETTING 중 ball/call/churu/start는 무시된다', lapIgn.every((x) => x === 'LAP_PETTING'), lapIgn.join(','));
  s.check('(3b) send(putDown) -> LAP_EXIT (내려가는 영상)', (await send('putDown')) === 'LAP_EXIT');
  s.check('(3b) lap_exit가 끝나면 ROOM_IDLE', (await waitState(page, 'ROOM_IDLE', 9000)).ok);

  // (3c) 클립 끝 경계를 넘겨 send를 계속 연타 (100ms 간격, 6~12초; ball 클립은 약 4.6초)
  await sleep(300);
  const seq = [];
  const rot = ['ball', 'call', 'churu'];
  const tSpam = Date.now();
  const trans = [];
  // ball 클립 경계(ROOM_IDLE 관측)를 지나 최소 6초, 부하로 클립이 늦어지면 최대 12초까지 연타한다
  for (let i = 0; Date.now() - tSpam < 12000 && !(Date.now() - tSpam >= 6000 && seq.includes('ROOM_IDLE') && seq.indexOf('ROOM_IDLE') > seq.indexOf('ROOM_BALL') && seq.indexOf('ROOM_BALL') >= 0); i++) {
    const pre = await stateName(page); // 이벤트를 보내기 직전 상태: 클립이 끝났다면 ROOM_IDLE이 보인다
    const st = await send(rot[i % 3]);
    for (const x of [pre, st]) {
      if (seq.length === 0 || seq[seq.length - 1] !== x) trans.push(`${((Date.now() - tSpam) / 1000).toFixed(1)}s:${x}`);
      seq.push(x);
    }
    await sleep(100);
  }
  s.note(`(3c) transitions: ${trans.join(' ')} (n=${seq.length})`);
  const bad = seq.filter((x) => !STATES.includes(x));
  s.check('(3c) 클립 끝 경계를 넘는 send 연타 중 상태는 항상 STATES 안', bad.length === 0, `${seq.length}개 샘플, ${[...new Set(seq)].join(',')}`);
  const iBall = seq.indexOf('ROOM_BALL');
  const crossed = iBall >= 0 && seq.slice(iBall).some((x) => x === 'ROOM_IDLE'); // ball 클립이 끝나 ROOM_IDLE이 관측됨
  s.check('(3c) 연타 중 ball 클립이 끝나 다른 상태로 넘어갔다 (경계 통과)', crossed, [...new Set(seq)].join(','));
  const rest = await waitState(page, ['ROOM_IDLE', 'LAP_PETTING'], 20000);
  s.check('(3c) 연타 후 20초 안에 ROOM_IDLE/LAP_PETTING 휴식 상태', rest.ok, `${rest.ms}ms -> ${await stateName(page)}`);
  const alive = await Promise.race([stateName(page), sleep(3000).then(() => 'hang')]);
  s.check('(3c) 이후에도 페이지가 응답한다', STATES.includes(alive), alive);

  s.check('(1)~(4) 세션 전체 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  s.note(`console warnings: ${errs.warns.length}${errs.warns.length ? ' -> ' + [...new Set(errs.warns)].slice(0, 4).join(' | ') : ''}`);
  await page.close();
  return s;
}

// document.hidden을 true로 흉내 내고 visibilitychange를 보낸 뒤 원복한다.
async function visibilityCycle(page) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(1200);
  const hiddenState = await stateName(page);
  await page.evaluate(() => {
    delete document.hidden; // 프로토타입 getter로 복귀
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(500);
  return { hiddenState, state: await stateName(page) };
}

// ───────── 세션 C: 360x640 터치 영역 판정 (5) ─────────
async function sessionC(browser, base, ctx) {
  const s = makeSession('C-360x640');
  const { page, errs } = await openGame(browser, base, { width: 360, height: 640 });
  await sleep(400);
  await shot(s, page, '0_start');
  await page.tap('#start-btn');
  const r1 = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('360x640 시작 -> ROOM_IDLE', r1.ok, `${r1.ms}ms`);
  await sleep(1200);
  await shot(s, page, '1_room_idle');
  const dockInfo = await page.evaluate(() => {
    const d = document.getElementById('dock-room').getBoundingClientRect();
    const st = document.getElementById('stage').getBoundingClientRect();
    return { dockTop: d.top, dockBottom: d.bottom, stageBottom: st.bottom, vh: innerHeight, btnVisible: [...document.querySelectorAll('#dock-room button')].every((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.bottom <= innerHeight + 1 && r.top >= 0; }) };
  });
  s.check('360x640: 도크 버튼이 모두 화면 안에 있다', dockInfo.btnVisible, JSON.stringify(dockInfo));
  const roomBtn = await page.evaluate(() => [...document.querySelectorAll('#dock-room button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  s.check('360x640: 거실 도크 버튼이 모두 44px 이상', roomBtn.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(roomBtn));
  await page.tap('[data-event=call]'); // 실제 터치로 도크 버튼이 동작하는지
  const rl = await waitState(page, 'LAP_PETTING', 30000);
  s.check('360x640: call -> LAP_PETTING', rl.ok, `${rl.ms}ms`);
  await sleep(700);
  await shot(s, page, '2_lap');

  // belly(0.6)
  const a0 = (await getState(page)).affection;
  let hearts = 0;
  await touchStroke(page, 0.34, 3000, { onMid: async () => { hearts = await page.evaluate(() => document.querySelectorAll('.heart').length); await shot(s, page, '3_belly_hearts'); } });
  const a1 = (await getState(page)).affection;
  const dBelly = a1 - a0;
  s.check('(5) 360x640 chin(0.34) 터치 -> affection 증가', dBelly > 0.03, `${a0.toFixed(3)} -> ${a1.toFixed(3)} (delta ${dBelly.toFixed(3)})`);
  s.check('(5) chin 터치로 하트가 뜬다', hearts > 0, `hearts=${hearts}`);
  ctx.cDelta = dBelly;
  s.check('(5) chin 터치 중 상태 LAP_PETTING', (await stateName(page)) === 'LAP_PETTING');

  // head(0.1)
  const h0 = (await getState(page)).affection;
  await touchStroke(page, 0.1, 2500);
  const h1 = (await getState(page)).affection;
  s.check('(5) 360x640 head(0.1) 터치 -> affection 증가', h1 > h0 + 0.02, `${h0.toFixed(3)} -> ${h1.toFixed(3)}`);
  s.check('(5) head 터치 중 상태 LAP_PETTING', (await stateName(page)) === 'LAP_PETTING');

  // paw 구간(0.8~1.0). 오버레이 레이아웃(360x640, 412x800 등)에서는 내려놓기 버튼이 위쪽 HUD 알약이고
  // 하단 도크(#dock-lap)는 숨는다. 그래서 paw 구간 어디에도 버튼이 없어야 한다.
  await lapPawAndPill(page, s, { label: '360x640', xs: [0.5, 0.005, 0.995] });
  s.check('(5) 세션 전체 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  s.note(`console warnings: ${errs.warns.length}`);
  await page.close();
  return s;
}

// 오버레이 레이아웃 공통 검사: paw 구간에 버튼이 없고(hit-test), 실제 터치로 y=0.87/0.9/0.95를 문지르면 경고가 되며,
// HUD 알약 탭이 ROOM_IDLE로 내려놓는다. 호출 시점의 상태는 LAP_PETTING이어야 한다.
async function lapPawAndPill(page, s, { label, xs }) {
  const hitAt = (f, xf = 0.5) => page.evaluate((fr, x) => {
    const r = document.getElementById('stage').getBoundingClientRect();
    const e = document.elementFromPoint(r.left + r.width * x, r.top + r.height * fr);
    return e ? (e.closest('button') ? 'button:' + (e.closest('button').dataset.event || '') : (e.closest('.dock') ? 'dock:' + e.closest('.dock').id : (e.closest('#stage') ? 'stage' : e.tagName))) : null;
  }, f, xf);
  const hits = {};
  for (const f of [0.8, 0.84, 0.9, 0.95, 0.99]) for (const x of xs) hits[`${f}@${x}`] = await hitAt(f, x);
  s.note(`${label} hit-test: ${JSON.stringify(hits)}`);
  s.check(`(5) ${label}: paw 구간(y 0.8~0.99, 좌/중/우) 모든 지점을 #stage가 받는다 (버튼 없음)`, Object.values(hits).every((v) => v === 'stage'), JSON.stringify(hits));
  const ui = await page.evaluate(() => {
    const pill = document.getElementById('putdown-pill'); const pr = pill.getBoundingClientRect();
    const st = document.getElementById('stage').getBoundingClientRect(); const sp = document.getElementById('speech').getBoundingClientRect();
    return { pill: [Math.round(pr.width), Math.round(pr.height)], pillBottomRel: (pr.bottom - st.top) / st.height, pillVisible: getComputedStyle(pill).display !== 'none' && pr.width > 0, dockLap: getComputedStyle(document.getElementById('dock-lap')).display, sound: document.getElementById('sound-btn').getBoundingClientRect().left > pr.right - 1 };
  });
  s.check(`${label}: HUD "내려놓기" 알약이 보이고 44px 이상, 소리 버튼 왼쪽, 머리 영역(22%) 안에 있다`, ui.pillVisible && ui.pill[0] >= 44 && ui.pill[1] >= 44 && ui.sound && ui.pillBottomRel < 0.22, JSON.stringify(ui));
  s.check(`${label}: 하단 무릎 도크는 숨겨진다`, ui.dockLap === 'none', ui.dockLap);

  // 실제 터치: y=0.87 / 0.9 / 0.95. 경고(LAP_WARN)로 들어가고 호감도는 오르지 않으며, 계속 문지르면 LAP_BITE
  for (const [yf, xf, amp, untilBite] of [[0.87, 0.5, 0.15, true], [0.9, 0.5, 0.15, false], [0.95, 0.5, 0.15, false], [0.95, 0.005, 0, false]]) {
    await waitState(page, 'LAP_PETTING', 8000);
    await sleep(200);
    const v0 = (await getState(page)).affection;
    const ev = touchStroke(page, yf, untilBite ? 9000 : 1300, { xFrac: xf, amp, stopWhen: untilBite ? async () => (await stateName(page)) === 'LAP_BITE' : undefined });
    const warned = await waitFor(async () => ['LAP_WARN', 'LAP_BITE'].includes(await stateName(page)), 1500, 30);
    const sm = await page.evaluate(() => ({ s: window.__clipDebug.getState(), mood: document.getElementById('speech').dataset.mood }));
    if (yf === 0.9 || yf === 0.87) await shot(s, page, `paw_${String(yf).replace('.', '')}_warn`);
    s.check(`(5) ${label} 실제 터치 y=${yf}(x=${xf}): 경고(LAP_WARN)로 들어간다`, warned.ok, JSON.stringify(sm));
    s.check(`(5) ${label} 실제 터치 y=${yf}: affection이 오르지 않는다`, sm.s.affection <= v0 + 1e-6, `${v0.toFixed(3)} -> ${sm.s.affection.toFixed(3)}`);
    if (untilBite) {
      const bite = await waitState(page, 'LAP_BITE', 9000);
      s.check(`(5) ${label} paw(${yf})를 계속 문지르면 LAP_BITE`, bite.ok, `${bite.ms}ms`);
    }
    await ev;
    await sleep(300);
    s.check(`(5) ${label} y=${yf} 터치가 내려놓기로 처리되지 않았다 (상태가 ROOM_*이 아님)`, (await stateName(page)).startsWith('LAP_'), await stateName(page));
  }
  await waitState(page, 'LAP_PETTING', 8000);
  await sleep(300);
  await shot(s, page, 'lap_with_pill');
  await page.tap('#putdown-pill');
  const down = await waitState(page, 'ROOM_IDLE', 9000);
  s.check(`(5) ${label}: HUD 알약 탭 -> ROOM_IDLE`, down.ok, await stateName(page));
  const readAfter = () => page.evaluate(() => ({ pill: getComputedStyle(document.getElementById('putdown-pill')).display, room: document.getElementById('dock-room').classList.contains('show') }));
  await waitFor(async () => { const r = await readAfter(); return r.pill === 'none' && r.room; }, 2000); // UI는 다음 프레임에 갱신된다
  const after = await readAfter();
  s.check(`${label}: 내려놓은 뒤 알약은 숨고 거실 도크가 보인다`, after.pill === 'none' && after.room, JSON.stringify(after));
}

// ───────── 세션 E: 412x800 (실제 폰 Chrome 뷰포트 비율 ~0.515, 오버레이 레이아웃) ─────────
async function sessionE(browser, base) {
  const s = makeSession('E-412x800');
  const { page, errs } = await openGame(browser, base, { width: 412, height: 800 });
  await sleep(400);
  await page.tap('#start-btn');
  const r1 = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('412x800 시작 -> ROOM_IDLE', r1.ok, `${r1.ms}ms`);
  await sleep(1000);
  await shot(s, page, '1_room_idle');
  await page.tap('[data-event=call]');
  const rl = await waitState(page, 'LAP_PETTING', 30000);
  s.check('412x800: call -> LAP_PETTING', rl.ok, `${rl.ms}ms`);
  await sleep(700);
  await shot(s, page, '2_lap');

  const a0 = (await getState(page)).affection;
  let hearts = 0;
  await touchStroke(page, 0.34, 3000, { onMid: async () => { hearts = await page.evaluate(() => document.querySelectorAll('.heart').length); await shot(s, page, '3_belly_hearts'); } });
  const a1 = (await getState(page)).affection;
  s.check('(5) 412x800 chin(0.34) 터치 -> affection 증가', a1 > a0 + 0.03, `${a0.toFixed(3)} -> ${a1.toFixed(3)}`);
  s.check('(5) 412x800 chin 터치로 하트가 뜬다', hearts > 0, `hearts=${hearts}`);
  // 머리 영역: 알약 아래/옆을 문질러도 동작 (알약은 우측 상단, 문지르는 x는 중앙)
  const h0 = (await getState(page)).affection;
  await touchStroke(page, 0.1, 2500);
  const h1 = (await getState(page)).affection;
  s.check('(5) 412x800 head(0.1) 터치 -> affection 증가', h1 > h0 + 0.02, `${h0.toFixed(3)} -> ${h1.toFixed(3)}`);
  // 알약과 같은 높이(y=0.04)의 왼쪽(x=0.2)도 stage가 받는다
  const h2 = (await getState(page)).affection;
  await touchStroke(page, 0.09, 2000, { xFrac: 0.25, amp: 0.05 });
  const h3 = (await getState(page)).affection;
  s.check('(5) 412x800 head 왼쪽 영역(x=0.25) 터치도 affection 증가', h3 > h2 + 0.015, `${h2.toFixed(3)} -> ${h3.toFixed(3)}`);
  s.check('(5) 412x800 head/chin 터치 중 상태 LAP_PETTING', (await stateName(page)) === 'LAP_PETTING');

  await lapPawAndPill(page, s, { label: '412x800', xs: [0.5, 0.005, 0.995] });
  s.check('(5) 412x800 세션 전체 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  await page.close();
  return s;
}

// ───────── 세션 D: 매니페스트에 없는 조각 (2) ─────────
async function sessionD(browser, base) {
  const s = makeSession('D-unknown-clip');
  const page = await browser.newPage();
  await page.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const errs = trackErrors(page);
  const manifest = JSON.parse(fs.readFileSync(path.join(WEB, 'art/video/clips.json'), 'utf8'));
  delete manifest.clips.room_ball; // 머신은 room_ball을 재생하라고 하지만 플레이어는 모르는 조각
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    if (r.url().endsWith('/art/video/clips.json')) r.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(manifest) });
    else r.continue();
  });
  await page.goto(`${base}/clip.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__clipDebug, { timeout: 10000 });
  await page.tap('#start-btn');
  const r1 = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('(2) 조각 하나가 빠진 매니페스트로도 시작 -> ROOM_IDLE', r1.ok);
  await sleep(500);
  await clickDock(page, 'ball');
  const idle = await waitState(page, 'ROOM_IDLE', 3000);
  s.check('(2) 모르는 조각(room_ball)을 재생하라는 효과도 멈추지 않고 ROOM_IDLE로 돌아온다', idle.ok, await stateName(page));
  const warned = errs.warns.some((w) => w.includes('알 수 없는 조각'));
  s.check('(2) 경고만 남기고 pageerror/console error는 없다', warned && errs.errors.length === 0, `warned=${warned} errors=${errs.errors.join(' | ')}`);
  await clickDock(page, 'churu');
  const rc = await waitState(page, 'ROOM_CHURU', 2000);
  s.check('(2) 이후 다른 조각(churu)은 정상 재생', rc.ok);
  const rci = await waitState(page, 'ROOM_IDLE', 12000);
  s.check('(2) churu 종료 후 ROOM_IDLE', rci.ok, `${rci.ms}ms`);
  await page.close();
  return s;
}

// ───────── 세션 F: localStorage가 막힌 환경 ─────────
async function sessionF(browser, base) {
  const s = makeSession('F-no-storage');
  const init = `Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });`;
  const { page, errs } = await openGame(browser, base, { width: 412, height: 915, init });
  await page.tap('#start-btn');
  const r1 = await waitState(page, 'ROOM_IDLE', 15000);
  s.check('저장소가 막혀도 시작 -> ROOM_IDLE', r1.ok, `${r1.ms}ms`);
  await page.evaluate(() => window.__clipDebug.send('call'));
  const lap = await waitState(page, 'LAP_PETTING', 30000);
  s.check('저장소가 막혀도 부르기 -> LAP_PETTING', lap.ok, `${lap.ms}ms`);
  s.check('저장소가 막혀도 pageerror/console error 0건', errs.errors.length === 0, errs.errors.join(' | '));
  await page.close();
  return s;
}

// ───────── 실행 ─────────
async function main() {
  const t0 = Date.now();
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.png')) fs.unlinkSync(path.join(OUT, f));
  const { server, port } = await startServer();
  const base = `http://127.0.0.1:${port}`;
  console.log(`정적 서버: ${base} (root ${WEB})`);
  const browsers = [];
  const launch = async () => { const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ARGS }); browsers.push(b); return b; };
  const ctx = { refDelta: null, cDelta: null };
  const sessions = [];
  try {
    // 세션 A는 기준값(refDelta)을 만든다. C는 A의 기준값 없이도 증가 여부는 검사하고, 비교는 A가 끝난 뒤에 한다.
    const only = (process.env.SESSIONS || 'ABCDEF').toUpperCase(); // 디버그용: SESSIONS=C 처럼 일부만 실행
    const runners = [
      ['A', async () => sessionA(await launch(), base, ctx)],
      ['B', async () => sessionB(await launch(), base)],
      // E는 C가 끝난 뒤 이어서 돌린다: 터치 세션 둘을 동시에 돌리면 헤드리스 부하로 입력이 끊겨 검사가 불안정해진다.
      ['C', async () => { if (only.includes('C')) await sessionC(await launch(), base, ctx); if (only.includes('E')) await sessionE(await launch(), base); }],
      ['D', async () => sessionD(await launch(), base)],
      ['F', async () => sessionF(await launch(), base)],
    ];
    const results = await Promise.all(runners.filter(([n]) => only.includes(n) || (n === 'C' && only.includes('E'))).map(([name, fn]) => fn().catch((e) => {
      const s = makeSession(name + '-crash');
      s.check('세션이 예외 없이 끝난다', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' / ') : String(e));
      return s;
    })));
    // 세션 A(412x915)와 C(360x640)는 병렬이라 비교는 둘 다 끝난 뒤에 한다. 값이 없으면 명시적 FAIL.
    const x = makeSession('X-cross');
    if (ctx.refDelta == null || ctx.cDelta == null) {
      x.check('(5) chin 증가량 비교: 412x915 vs 360x640', false, `비교할 값이 없다 (ref=${ctx.refDelta}, c=${ctx.cDelta})`);
    } else {
      const ratio = ctx.cDelta / ctx.refDelta;
      x.check('(5) chin 증가량 비교: 360x640이 412x915와 비슷 (0.4~2.5배)', ratio > 0.4 && ratio < 2.5, `ref ${ctx.refDelta.toFixed(3)} vs ${ctx.cDelta.toFixed(3)} (x${ratio.toFixed(2)})`);
    }
  } finally {
    for (const b of browsers) await b.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }

  sessions.push(...ALL_SESSIONS);
  let pass = 0; let fail = 0; let xfail = 0;
  const strict = process.env.STRICT === '1';
  for (const s of sessions) {
    for (const r of s.results) {
      let tag = r.ok ? 'PASS' : 'FAIL';
      if (r.xfail) tag = r.ok ? 'XPASS' : (strict ? 'FAIL' : 'XFAIL');
      console.log(`${tag}  ${r.label}${r.detail ? '  :: ' + r.detail : ''}`);
      if (tag === 'XFAIL') xfail++; else if (r.ok) pass++; else fail++;
    }
    for (const n of s.notes) console.log(`NOTE  ${n}`);
  }
  console.log('\n스크린샷:');
  for (const s of sessions) for (const f of s.shots) console.log('  ' + f);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\n${pass}/${pass + fail} 검사 통과, 알려진 문제(XFAIL) ${xfail}건, ${secs}s`);
  console.log(fail === 0 ? (xfail ? 'ALL PASS (XFAIL 있음)' : 'ALL PASS') : `FAILED (${fail})`);
  process.exit(fail === 0 ? 0 : 1);
}

main().catch((e) => { console.error('FATAL', e); process.exit(2); });
