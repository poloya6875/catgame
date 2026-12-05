# 까미 영상 게임 M1 "만지는 맛" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 터치 부위(6존)와 손동작(속도·정지·원)에 따라 까미가 다르게 반응하고, 너무 만지면 "경고 → 깨물기", 사과하면 용서하며, 점프로 올라오고 내려가는 영상 게임(M1)을 만든다.

**Architecture:** 순수(DOM 없음) 모듈 `web/js/clip/core/`(gesture, zones, bond, moodModel)와 데이터 `data/kkami.js`를 만들고, 기존 `clipMachine.js`는 방/무릎 흐름만 맡도록 줄여 그 위에서 `{effects, purr}`를 돌려준다. `clipGame.js`는 DOM 연결만 하고 새 `ui.js`·`captions.js`가 링, 손 커서, 자막, 점프 효과를 그린다.

**Tech Stack:** 번들러 없는 ES 모듈, Node 내장 test runner, puppeteer-core smoke, ffmpeg(`tools/make_clips.mjs`), Python fonttools(글꼴 부분집합).

**Spec:** `docs/superpowers/specs/2026-12-05-kkami-game-consolidated-design.md` (§5, §8의 M1). 상세 수치·대사 참고: `2026-12-02-gameplay-petting-events-design.md`.

## Global Constraints
- 번들러·패키지 추가 금지. `web/js/clip/core/*`와 `captions.js`, `save.js`는 DOM·`Date`·`setTimeout`·`Math.random`을 쓰지 않는다(시간은 인자로 받는다).
- 모든 클립은 540x960, 무음, 파일당 1,500,000바이트 이하(`tools/make_clips.mjs` 규칙 유지).
- 깨물기는 **반드시 경고 뒤에만** 나온다(불변식). 경고 중 손을 떼거나 다른 존으로 옮기면 용서한다. 유대감 점수(BP)는 절대 줄지 않는다.
- 기존 주소 불변: 수정 대상은 `web/clip.html`, `web/js/clip/**`, `web/art/video/**`, `web/fonts/**`, `tests/**`, `tools/**`뿐이다. `web/index.html`과 구 게임 파일은 수정 금지.
- 사진 교체(`kkami_annoy.jpg` 표시)는 제거한다. 파일 자체는 구 게임이 쓰므로 지우지 않는다.
- 테스트 실행은 파일을 하나씩 지정한다(`node --test tests/<파일>`; 디렉터리 지정 금지). smoke는 `cd tests && node smoke.mjs`.
- 글·대사는 한국어, 말투 "~다냥". 고양이에게 옷·모자 금지.
- 브랜치 `feat/clip-game-m1`(main에서 분기)에서 작업하고 작업마다 커밋한다. 커밋 메시지 끝에 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`와 `Claude-Session: https://claude.ai/code/session_01UeuDMRRKsH5R7xodqcEMK4`를 붙인다. **main 병합·푸시는 사용자에게 물어본 뒤에만** 한다.

## Review Focus (명세가 암시하지만 개별 태스크가 놓치기 쉬운 입력)
1. dt가 0, 음수, NaN, 0.1 초과로 들어오거나 입력 객체가 `null`/필드 누락일 때 게이지가 [0,1]을 벗어나거나 NaN이 되지 않는다 (Task 5, 6).
2. 경고 중에 `pointercancel`/화면 전환/`putDown`/`back`이 들어와도 상태가 막히지 않고 다음 입력에서 정상 복귀한다 (Task 6).
3. 저장소가 없거나(사생활 보호 모드) 값이 손상(JSON 아님, 음수 BP, 알 수 없는 버전)돼도 게임이 시작된다 (Task 4).
4. 캐시된 옛 `clips.json`에 `lap_enter`/`lap_exit`가 없으면 `lap_idle`/`room_idle`로 대체해 흐름이 멈추지 않는다 (Task 6, 9).
5. `clipEnded`가 오지 않아도(탭 숨김, 로드 실패) LAP_ENTER/LAP_EXIT/LAP_BITE가 폴백 타이머로 끝난다 (Task 6).

## File Structure
| 파일 | 역할 |
|---|---|
| `web/js/clip/core/gesture.js` (신규) | 터치 샘플 → 속도 등급, 정지 시간, 원 그리기 |
| `web/js/clip/core/zones.js` (신규) | 좌표 → 존 이름, 2프레임 히스테리시스 |
| `web/js/clip/core/bond.js` (신규) | BP → 레벨/진행률 |
| `web/js/clip/core/moodModel.js` (신규) | 존별 싫증, 과자극, 호감(joy), 기분, 링 색, 경고/잠금 신호 |
| `web/js/clip/data/kkami.js` (신규) | 존 경계·배율, 의도→클립 대체 순서, 대사, 튜닝 수치 |
| `web/js/clip/clipMachine.js` (수정) | 흐름 상태(LAP_ENTER/WARN/EXIT 포함), 효과 생성 |
| `web/js/clip/captions.js` (신규) | 자막 우선순위 큐(순수) |
| `web/js/clip/save.js` (신규) | `kkami.save` 저장/복구(저장소 주입) |
| `web/js/clip/ui.js` (신규) | 링, 손 커서, 자막 표시, 점프 효과 DOM |
| `web/js/clip/clipGame.js` (수정) | 입력 읽기·효과 실행 연결 |
| `web/clip.html`, `web/fonts/Jua-subset.v1.woff2` | 스타일, HUD, 글꼴 |
| `tools/make_font.py` (신규) | Jua 부분집합 생성 |
| `tests/*.test.mjs`, `tests/smoke.mjs` | 테스트 |

---

### Task 1: 브랜치와 점프 클립(lap_enter, lap_exit)
**Files:**
- Modify: `web/art/video/clips.json`, `tests/clips.test.mjs`
- Create (도구 출력): `web/art/video/clip_lap_enter.mp4`, `clip_lap_exit.mp4`

**Interfaces:**
- Produces: `clips.json`의 새 조각 `lap_enter`(src `kkami_lap_jump`, 4.0~9.3, cropX 0.55, loop false)와 `lap_exit`(src `kkami_lap_jump`, 0.0~3.2, cropX 0.55, loop false).

- [ ] **Step 1: 브랜치** `git checkout -b feat/clip-game-m1`.
- [ ] **Step 2: 테스트 수정.** `tests/clips.test.mjs`의 `NAMES` 고정 목록(조각 7개)을 "필수 이름 포함 + 나머지는 clips.json에서 읽음" 방식으로 바꾼다: 필수 9개(`room_idle/call/ball/churu`, `lap_idle/watch/bite/enter/exit`)가 모두 있고, 각 조각이 기존 규격 검사를 통과해야 한다. Run: `node --test tests/clips.test.mjs` → `lap_enter`/`lap_exit` 때문에 FAIL.
- [ ] **Step 3: 클립 추가.** `clips.json`에 위 두 항목을 넣고 `node tools/make_clips.mjs lap_enter lap_exit` 실행. 출력된 크기가 1.5MB 이하인지 확인.
- [ ] **Step 4: 프레임 확인.** 각 mp4에서 첫·끝 프레임과 중간 3장을 뽑아 본다. `lap_exit`는 끝이 빈 이불, `lap_enter`는 처음이 빈 이불(귀가 올라오기 전)이고 끝이 눕는 자세여야 한다. 안 맞으면 start/end를 ±0.3초 조정해 다시 만든다.
- [ ] **Step 5: Run** `node --test tests/clips.test.mjs` → PASS. **Commit** `feat(clips): add lap_enter/lap_exit from jump video`.

---

### Task 2: gesture.js (손동작 분석)
**Files:** Create `web/js/clip/core/gesture.js`; Test `tests/gesture.test.mjs`

**Interfaces:**
- Produces: `createGesture() -> { push(t:number, x:number, y:number): void, frame(t:number): GestureFrame, reset(): void }`
  - `t`는 초, `x`/`y`는 **스테이지 높이를 1로 한 단위**(픽셀 / 스테이지 높이).
  - `GestureFrame = { speed:number, speedClass:'still'|'slow'|'normal'|'fast', holdSec:number, circle:boolean }`
  - 속도 = 최근 0.15초 안 샘플의 경로 길이 / 0.15. 샘플이 없으면 0. 등급: `<0.25` still, `0.25~0.9` slow, `0.9~1.8` normal, `>1.8` fast.
  - `holdSec` = `frame(t)`의 t − (마지막으로 속도 ≥0.25이던 시각). 한 번도 움직임이 없으면 첫 push 시각부터 센다.
  - `circle` = 최근 1.5초 샘플의 무게중심 기준 누적 회전각 절댓값 ≥ 3π/2 이고 중심에서 최대 거리 ≤ 0.12.

- [ ] **Step 1: 테스트** (합성 궤적):
  - `느린 직선`: 0.5/초로 1초 → `slow`. `빠른 직선` 2.5/초 → `fast`. `보통` 1.2/초 → `normal`.
  - `정지`: 같은 좌표를 1.2초 → `still`, `holdSec >= 1.0`.
  - `원`: 반지름 0.08, 1.2초에 한 바퀴를 60Hz로 → `circle === true`. 반지름 0.3 원은 false. 왕복 직선은 false.
  - `reset()` 뒤에는 `holdSec` 0, `circle` false. `frame`만 반복 호출해도(샘플 없음) 예외 없이 `still`.
- [ ] **Step 2: Run** `node --test tests/gesture.test.mjs` → FAIL.
- [ ] **Step 3: 구현.** 링 버퍼(최근 1.5초 유지). 회전각은 중심 기준 `atan2` 차이를 ±π로 정규화해 합산.
- [ ] **Step 4: Run** → PASS. **Commit** `feat(clip): add gesture analyzer`.

---

### Task 3: zones.js와 data/kkami.js
**Files:** Create `web/js/clip/core/zones.js`, `web/js/clip/data/kkami.js`; Test `tests/zones.test.mjs`

**Interfaces:**
- Produces (`data/kkami.js`): `export const KKAMI = { zones, intents, lines, tuning }`
  - `zones`: 이름 → `{ tireRate, gain, pet }`. 값: head `{0.07, 1.0, true}`, chin `{0.055, 1.5, true}`, chest `{0.07, 1.0, true}`, belly `{0.20, 1.0, true}`, flank `{0.5, 0.5, false}`, paw `{1.0, 0, false}`.
  - `intents`: 의도 → 대체 순서 배열. `IDLE_ROOM:['room_idle']`, `CALL:['room_call']`, `PLAY_BALL:['room_ball']`, `TREAT:['room_churu']`, `ENTER_LAP:['lap_enter','lap_idle']`, `EXIT_LAP:['lap_exit','room_idle']`, `IDLE_LAP:['lap_idle']`, `WATCH:['lap_watch']`, `WARN:['lap_watch']`, `BITE:['lap_bite']`.
  - `lines`: 키 → 문장 배열. 키: `watch`, `warn`, `forgive`, `bite`, `sigh`, `lock`, `call`, `ball`, `churu`, `land`, `levelup`. 대사는 gameplay 설계서 §4~§5의 문장을 쓴다(예: warn `꼬리가 탁탁… 슬슬 그만이다냥 😾`, forgive `휴~ 눈치 빠르다냥 😸`, bite `앙!! 깨물었다냥! 배는 살살~ 💢`, lock `으응~ 거기만 하지 마냥~ 다른 데도 해줘 🙄`, land `짠! 무릎 도착이다냥!`).
  - `tuning`: 기존 `TUNING` 값과 새 값. 새 값: `warnWindowSec 1.5`, `grumpyWarnWindowSec 1.0`, `tireYellow 0.7`, `lockSec 8`, `recoverRate 0.12`, `overstimRise 0.4`, `overstimDecay 0.2`, `landAtSec 1.1`, `enterMaxSec 7.0`, `exitMaxSec 4.5`, `sulkSec 20`, `grumpySec 15`, `forgiveBp 2`.
- Produces (`zones.js`): `zoneAt(relX:number, relY:number): 'head'|'chin'|'chest'|'belly'|'flank'|'paw'` (둘 다 0~1, 범위 밖은 clamp); `createZoneTracker(): { update(zone:string|null): string|null }` — 새 존이 **2프레임 연속** 같아야 바뀐다(`null`은 즉시 반영).
  - 경계: y<0.28 head, <0.40 chin, <0.50 chest, <0.84 → x가 0.25~0.75면 belly 아니면 flank, 그 이상 paw.

- [ ] **Step 1: 테스트:** `zoneAt`의 경계 값들(0.27→head, 0.28→chin, 0.39→chin, 0.40→chest, 0.50, 0.83/0.5→belly, 0.83/0.1→flank, 0.84→paw, 1.5/-1 clamp). 트래커: 한 프레임짜리 튀는 값 무시, 2프레임 연속은 반영, null 즉시.
- [ ] **Step 2: Run** `node --test tests/zones.test.mjs` → FAIL. **Step 3: 구현.** **Step 4: PASS → Commit** `feat(clip): add zones and kkami data`.

---

### Task 4: bond.js와 save.js
**Files:** Create `web/js/clip/core/bond.js`, `web/js/clip/save.js`; Test `tests/bondSave.test.mjs`

**Interfaces:**
- `bond.js`: `LEVEL_BP = [0,30,80,150,250,400,600,900]`; `levelForBp(bp:number): number`(1~8, 비정상 값은 1); `levelProgress(bp:number): number`(현재 레벨 안 진행률 0~1, 8레벨은 1).
- `save.js`: `createSave(storage: {getItem,setItem}|null): { data: SaveData, update(fn:(d:SaveData)=>void): void, flush(): void }`
  - `SaveData = { v:1, settings:{ sound:boolean }, cats:{ kkami:{ bp:number, plays:number, bites:number, lastPlayed:number } } }` 키는 `kkami.save`.
  - 로드: JSON이 아니거나 구조가 틀리면 원본을 `kkami.save.bak`에 보관하고 기본값으로 시작. `v`가 없으면 v1로 이전. `bp`가 음수·비수치면 0.
  - `update`는 메모리만 바꾸고, `flush`가 저장소에 쓴다(예외는 삼킴). `storage`가 null이거나 쓰기 예외여도 메모리로 동작.

- [ ] **Step 1: 테스트:** 레벨 경계(29→1, 30→2, 899→7, 900→8, -5·NaN→1), 진행률, 정상 저장·복원, 손상 JSON → 기본값 + `.bak`, 음수 bp → 0, `storage=null`, `setItem`이 throw해도 `flush` 무예외.
- [ ] **Step 2: Run** `node --test tests/bondSave.test.mjs` → FAIL. **Step 3: 구현. Step 4: PASS → Commit** `feat(clip): add bond levels and save`.

---

### Task 5: moodModel.js
**Files:** Create `web/js/clip/core/moodModel.js`; Test `tests/moodModel.test.mjs`

**Interfaces:**
- Consumes: `KKAMI`(Task 3).
- Produces: `createMoodModel(data = KKAMI): MoodModel`
  - `step(dt:number, input:{stroking:boolean, zone:string|null, speedClass?:string, holdSec?:number, circle?:boolean}|null, nowSec:number): { signals:Signal[], purr:number, happy:boolean }`
  - `Signal = {type:'warn', zone}` | `{type:'sigh', zone}` | `{type:'lock', zone}`
  - `view: { zone:string|null, tire:number, ring:'pink'|'yellow'|'orange'|'gray', mood:'cozy'|'sulk'|'grumpy', joy:number }`
  - `joy` 읽기/쓰기 속성, `forgive(zone)`(그 존 싫증 절반, 과자극 0), `bitten(nowSec)`(joy −`biteAffectionLoss`, 모든 싫증 0, mood sulk `sulkSec`초), `warnWindow(): number`(grumpy면 1.0 아니면 1.5), `reset()`.
- 규칙(모두 `dt`는 `[0, 0.1]`로 clamp, 비수치는 0):
  1. 존이 잠겨 있지 않고 `stroking`이면 그 존 싫증 += `tireRate × dt × tireMul`(`tireMul`: grumpy 1.8, 정지(holdSec≥1) 0.5, 아니면 1). 다른 모든 존은 `recoverRate × dt`만큼 줄고(0 하한), 손을 떼면 전부 줄어든다.
  2. 호감(joy) += `0.06 × gain × speedGain × circleMul × dt`. `speedGain`: slow 1.0, normal 0.6, fast 0, still(정지 누름) 0.4. `circleMul`: head·chin에서 circle이면 1.5. sulk 중 ×0.5. joy는 [0,1].
  3. 골골송 purr: pet 존이고 잠기지 않았고 `stroking`이면 초당 +2, 아니면 −1 (0~1).
  4. head/chin/chest는 싫증 ≥0.7에서 `sigh`(그 존에서 1회, 싫증이 0.5 아래로 내려가면 다시 가능), ≥1.0에서 `lock`: `lockSec`초 동안 그 존은 입력을 무시(호감·purr 없음), 링 gray.
  5. belly/flank/paw는 싫증 ≥0.7에서 `warn`(경고 중에는 중복 신호 없음, `forgive`/`bitten` 후 재무장).
  6. 과자극: `speedClass==='fast'`면 +0.4/s, 아니면 −0.2/s(0~1). ≥1이면 현재 존으로 `warn` 신호를 내고 과자극을 0.5로 되돌린다.
  7. 30초 안에 경고 2번이면 mood `grumpy`가 `grumpySec`초(우선순위: sulk가 이미 있으면 sulk 유지).
  8. 링 색: 잠김 gray, 싫증 <0.4 pink, <0.7 yellow, 그 이상 orange. `view.zone/tire`는 마지막으로 만진 존.
  9. `happy`: 이번 step에서 호감이 올랐으면 true(BP 계산용).

- [ ] **Step 1: 테스트(순수·결정성):**
  - belly 3.4초(slow) → `warn` 없음, 3.6초 → `warn(belly)` 정확히 1회(0.7/0.2=3.5초).
  - paw 0.7초 안에 `warn(paw)`; 경고 신호 후 `forgive('paw')` 호출 전에는 추가 `warn` 없음, 호출 뒤 다시 쓰다듬으면 다시 `warn`.
  - chin 15초 → `sigh` 1회, 20초 안에 `lock`; 잠금 중 chin 쓰다듬기는 joy 불변·purr 감소; 8초 뒤 해제.
  - belly 2초 slow → joy +0.12 (±0.01), purr > 0.5.
  - fast 쓰다듬기 2.5초 → `warn`(과자극), joy 증가 없음.
  - 같은 입력 열 두 번 실행 → `JSON.stringify` 동일.
  - 속성 테스트: 입력 200개를 시드 고정(mulberry32를 테스트 파일 안에 정의)으로 생성(zone 6종+null, dt는 -1~1, NaN 포함, speedClass 랜덤) → 모든 싫증·joy·purr·ring tire가 [0,1], NaN 없음. `step(dt, null, t)`도 예외 없음.
  - 경고 2번(30초 이내) → `view.mood==='grumpy'`, `warnWindow()===1.0`.
- [ ] **Step 2: Run** `node --test tests/moodModel.test.mjs` → FAIL. **Step 3: 구현. Step 4: PASS → Commit** `feat(clip): add mood model`.

---

### Task 6: clipMachine.js 리팩터링
**Files:** Modify `web/js/clip/clipMachine.js`; Modify `tests/clipMachine.test.mjs`

**Interfaces:**
- Consumes: `KKAMI`, `createMoodModel`, `levelForBp`.
- Produces: `createMachine(opts?: { data?:typeof KKAMI, clips?:string[]|null, bp?:number })` — `handle(event)`, `tick(dt, input)`, `state`, `affection`(= mood.joy)은 기존 그대로. 새 속성: `bp:number`, `view:{ ...mood.view, bp, level, levelProgress }`.
  - `STATES`에 `'LAP_WARN'` 추가(기존 목록 유지). `export const TUNING = KKAMI.tuning`(기존 키 유지).
  - 효과 타입: `play{clip,loop}`(clip은 `intents` 대체 순서에서 `opts.clips`에 있는 첫 이름; `clips`가 null이면 첫 이름), `fade{ms}`, `sfx{name}`, `haptic{kind}`, `speech{text, mood:'cozy'|'happy'|'sulk'|'grumpy', priority:0~3}`, `fx{name:'jump_launch'|'land'}`, `bp{delta, reason}`, `levelup{level}`. **`photo` 효과는 삭제.**
  - `tick`의 `input`은 `{stroking, zone, speedClass?, holdSec?, circle?}`; 누락 필드는 기본값(`speedClass 'slow'`, `holdSec 0`, `circle false`), `null`이면 `{stroking:false, zone:null}`.
- 상태 규칙(기존 규칙은 유지하고 아래만 바뀐다):
  - `ROOM_CALL`에서 `clipEnded` → `LAP_ENTER`: 효과 `[fx jump_launch, play ENTER_LAP(loop false), speech call 줄]`. `LAP_ENTER`에서는 입력 무시, `enterSec`가 `landAtSec`에 닿으면 `fx land`와 `speech land`를 한 번, `sfx meow_happy`. `clipEnded` 또는 `enterSec ≥ enterMaxSec` → `LAP_PETTING`(fade 200 + `lap_idle` loop, `bp +1 'arrive'`).
  - 대체: `lap_enter`가 없으면(`clips`에 없음) `ENTER_LAP`이 `lap_idle`로 풀려, `LAP_ENTER`는 즉시 `LAP_PETTING`으로 간다(예외 없이).
  - 무릎 상태(`LAP_PETTING/WATCH/WARN/BITE`)에서 `putDown` → `LAP_EXIT`: 효과 `[play EXIT_LAP(loop false)]`. `LAP_EXIT`에서는 입력·`putDown`·`call` 등 무시. `clipEnded` 또는 `exitSec ≥ exitMaxSec` → `ROOM_IDLE`(fade 400 + `room_idle` loop). `exit` 대체로 `room_idle`이 선택되면(클립 없음) 곧바로 `ROOM_IDLE`.
  - `LAP_PETTING`: `moodModel.step` 결과를 사용한다. `warn` 신호 → `LAP_WARN`: 효과 `[play WARN(false), haptic 'watch', sfx 'watch_alert', speech warn(priority 3, mood grumpy)]`, `warnSec=0`, `warnZone=신호 존`. `sigh`/`lock` 신호 → `speech`(priority 1, mood sulk) 한 번.
  - `LAP_WARN`: 매 tick `warnSec += dt`. 손을 뗐거나(`stroking` false가 0.25초 이상) 존이 `warnZone`과 다르면 → **용서**: `moodModel.forgive`, `bp +forgiveBp 'forgive'`, 효과 `[fade 400, play IDLE_LAP(loop true), speech forgive(priority 2, mood happy), sfx 'trill_select']`, `LAP_PETTING`. `warnSec ≥ warnWindow()`이고 계속 같은 존을 만지는 중이면 → `enterBite`(기존 효과 + `moodModel.bitten`). `LAP_WARN`의 `clipEnded`는 무시.
  - 기존 `LAP_WATCH`(10초 무반응 → 쳐다보기 → 6초 뒤 깨물기)는 그대로 유지한다. `LAP_BITE`의 `clipEnded` → `LAP_PETTING`, 폴백 `biteMaxSec 7.5`.
  - 호감 변화는 `moodModel`이 한다(`affection` getter가 `joy`를 돌려줌). `happy`가 누적 5초마다 `bp +1 'happy'`. BP는 `Math.max(0, …)`로 줄지 않으며 `levelForBp`가 올라가면 `levelup` 효과와 `speech levelup(priority 2, mood happy)`.
  - `speech` 대사는 `data.lines[key]`를 **키별 순환 카운터**로 고른다(난수 없음).
- 테스트 갱신: 기존 25개 중 동작이 바뀐 것만 수정한다. 헬퍼 `lap()`은 `start, call, clipEnded(→LAP_ENTER), clipEnded(→LAP_PETTING)` 순. `(b)`는 `call → clipEnded → LAP_ENTER`에 `fx jump_launch`와 `play lap_enter`, 다시 `clipEnded → LAP_PETTING`에 `fade 200`·`lap_idle` loop. `(g)`·"paw stroking that stops"는 삭제하고 아래 새 테스트로 대체. `(h)` putDown은 `LAP_EXIT` → `clipEnded` → `ROOM_IDLE`로 바꾼다. 나머지(d, e, f, f2, LAP_WATCH 달래기, 결정성)는 값 그대로 통과해야 한다.

- [ ] **Step 1: 새 테스트 작성(먼저 FAIL):**
  - paw 0.7초 → `LAP_WARN`, `speech`(priority 3), 효과에 `photo` 없음. 계속 만지면 `warnSec 1.5` 직후 `LAP_BITE`(`play lap_bite`, `haptic bite`, `sfx bite_chomp`).
  - **불변식:** 입력 열을 무작위(시드 고정, 500 tick)로 돌려도 `LAP_BITE`로 가기 직전 상태는 항상 `LAP_WARN` 또는 `LAP_WATCH`.
  - 경고 중 손을 0.3초 떼면 `LAP_PETTING`, `bp` 효과 `+2 forgive`, `speech forgive`, 깨물기 없음. 경고 중 다른 존(head)으로 옮겨도 용서.
  - 경고 중 `putDown` → `LAP_EXIT`, 이어 `clipEnded` → `ROOM_IDLE`. 경고 중 `back` → `MENU`.
  - `LAP_ENTER`: `landAtSec` 후 `fx land` 정확히 1회, `enterMaxSec`에 `clipEnded` 없이도 `LAP_PETTING`. 입력(stroking)은 호감을 올리지 않는다. `LAP_ENTER` 중 `putDown`은 무시.
  - `LAP_EXIT`: `exitMaxSec`에 `clipEnded` 없이 `ROOM_IDLE`.
  - `clips:['room_idle','room_call','lap_idle']`(점프 클립 없음)로 만든 머신: `call → clipEnded`가 곧바로 `LAP_PETTING`, `putDown`이 곧바로 `ROOM_IDLE`.
  - `tick(NaN|-1|5|0, null|{})` 예외 없음, `affection` ∈[0,1].
  - BP: `forgive` 두 번 → `bp===4`; 레벨 경계(`bp:29`로 시작해 +2 → `levelup` 효과 레벨 2); BP는 `bite`로 줄지 않음.
- [ ] **Step 2: Run** `node --test tests/clipMachine.test.mjs` → FAIL.
- [ ] **Step 3: 구현.** `clipMachine.js`를 위 규칙대로 개편(이름 유지: `createMachine`, `STATES`, `TUNING`). 클립 이름은 `resolve(intent)` 하나로 풀고, 중복 코드(`enterPetting`, `enterBite` 등)는 재사용.
- [ ] **Step 4: Run** `node --test tests/clipMachine.test.mjs tests/moodModel.test.mjs` → 전부 PASS. **Commit** `feat(clip): intent-based machine with warn, jump enter/exit and bond points`.

---

### Task 7: captions.js (자막 큐)
**Files:** Create `web/js/clip/captions.js`; Test `tests/captions.test.mjs`

**Interfaces:**
- `createCaptionQueue(): { push(c:{text,mood,priority}, nowMs:number): void, tick(nowMs:number): { show:{text,mood}|null, hide:boolean } , clear(): void }`
  - 표시 시간 `clamp(1200 + 90 × 글자수, 2000, 5000)`ms. 한 번에 1개.
  - 새 자막 우선순위가 현재보다 **높으면** 즉시 교체, **낮으면** 큐(최대 2개, 가득 차면 가장 낮은 것을 버림). **같으면** 현재가 0.8초 이상 보인 뒤 교체. 현재가 끝나면 큐에서 우선순위 높은 것을 꺼낸다.
  - `tick`은 `show`가 바뀔 때만 값을 돌려주고 그 외는 `{show:null, hide:false}`; 표시가 끝나고 큐가 비면 `hide:true`를 한 번.

- [ ] **Step 1: 테스트:** 시간 계산(5글자→1650→2000 하한, 40글자→4800, 100글자→5000), 높은 우선순위 선점, 낮은 것은 큐잉 후 순서대로, 같은 우선순위는 0.8초 규칙, 큐 3개째는 낮은 것 폐기, `clear`, `hide` 1회.
- [ ] **Step 2: FAIL → Step 3: 구현 → Step 4: PASS.** **Commit** `feat(clip): add caption queue`.

---

### Task 8: 글꼴(Jua)과 화면 스타일
**Files:** Create `tools/make_font.py`, `web/fonts/Jua-subset.v1.woff2`, `web/fonts/Jua-OFL.txt`; Modify `web/clip.html`

**Interfaces:**
- Produces: CSS `@font-face { font-family:'Jua'; src:url('fonts/Jua-subset.v1.woff2') format('woff2'); font-display:swap }`; 요소 id/클래스: `#ring`, `#hand`, `#level`(HUD의 `Lv.N`), `#speech[data-mood="cozy|happy|sulk|grumpy"]`, 점프 효과용 body 클래스 `fx-launch`, `fx-land`.

- [ ] **Step 1: 글꼴 받기.** `curl -L -o <scratch>/Jua-Regular.ttf https://github.com/google/fonts/raw/main/ofl/jua/Jua-Regular.ttf`, 같은 경로의 `OFL.txt`를 `web/fonts/Jua-OFL.txt`로 받는다. 받기에 실패하면 멈추고 사용자에게 알린다.
- [ ] **Step 2: `tools/make_font.py`.** KS X 1001 한글 2,350자(`euc-kr`로 0xB0A1~0xC8FE 디코드) + ASCII + 문장부호(`…·~♪`)로 `fontTools.subset`을 돌려 woff2를 만든다. `pip install brotli`가 필요하다(없을 때만 설치). 출력 크기를 보고 700KB를 넘으면 더 줄이는 방법을 정해 사용자에게 알린다.
- [ ] **Step 3: `clip.html` 수정.** (a) `@font-face` 추가, 말풍선·버튼·HUD 이름의 `font-family`를 `'Jua','Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif`로. (b) `#speech`: 글자 `clamp(22px,6.4vw,30px)` 굵게, 최대 2줄, 기분별 색(포근 `#fff3e6/#f4b183`, 신남 `#fff6c9/#ffc83d`, 삐짐 `#e8eafb/#8e96e8`, 까칠 `#ffe1dc/#ff6b5b`, 글자 `#4a3326`·삐짐 `#3a3f7a`·까칠 `#7a1f14`), 까칠은 0.3초 좌우 떨림, `pointer-events:none`, 무릎 상태(`body.in-lap`)에서는 아래(`bottom`), 거실에서는 위(`top:96px`)에 둔다. (c) HUD에 `<span id="level">Lv.1</span>` 추가, 버튼 글씨 18px 이상. (d) `#ring`(56px 원, conic-gradient로 싫증 비율 표시, 색은 data 속성 `data-ring`)과 `#hand`(`art/hand_pet.png`, 96px, `pointer-events:none`) 추가. (e) 점프 효과 CSS: `fx-launch`는 `#video-layer`를 0.25초에 `scale(1.12) blur(6px)`, `fx-land`는 0.25초 `scale(1.04)→1`과 `translateY(10px)→0`. `prefers-reduced-motion: reduce`이면 확대·블러 없이 투명도만. (f) `#lap-photo` `<img>`와 관련 CSS 삭제.
- [ ] **Step 4: 확인.** 로컬에서 `python -m http.server`로 `web/`을 띄워(작업 후 종료) `clip.html`이 콘솔 오류 없이 열리고 `document.fonts.check('22px Jua')`가 true인지 puppeteer 또는 브라우저로 확인. **Commit** `feat(clip): add Jua font and caption/HUD styles`.

---

### Task 9: ui.js와 clipGame.js 연결
**Files:** Create `web/js/clip/ui.js`; Modify `web/js/clip/clipGame.js`

**Interfaces:**
- `ui.js`: `createUi(els:{stage, speech, ring, hand, level, bondFill, videoLayer, vfxLayer}): { showCaption(c), setRing(view, x:number, y:number, visible:boolean), setHand(x, y, visible, bitten:boolean), setLevel(level), setJoy(v), fx(name:'jump_launch'|'land'), burstHearts(n) }`. 자막은 `captions.js` 큐를 requestAnimationFrame 쪽에서 `tick(performance.now())`로 구동하는 `update(nowMs)`도 노출.
- `clipGame.js`가 하는 일(바뀌는 부분):
  - `createMachine({ clips: Object.keys(player.clips), bp: save.data.cats.kkami.bp })`. 영상 목록(`player.load()`) 이후에 머신을 만든다(`start` 전에). `PRELOAD`에 `lap_enter`, `lap_exit` 추가.
  - 입력: `pointermove`마다 `gesture.push(performance.now()/1000, x/rect.height, y/rect.height)`, `pointerdown`/`up`/`cancel`에서 `gesture.reset()`. 프레임마다 `zoneTracker.update(zoneAt(relX, relY))`와 `gesture.frame(...)`으로 `{stroking, zone, speedClass, holdSec, circle}`를 만든다. 기존 `zoneFromY`와 `PET_ZONES` 삭제.
  - 효과 실행: `speech` → `ui.showCaption`, `fx` → `ui.fx`(launch는 `sfx trill_select`, land는 `ui.burstHearts(5)` + `navigator.vibrate?.(30)`), `bp`/`levelup` → 저장·`ui.setLevel`, `photo`는 삭제.
  - 저장: `createSave(localStorage 접근 가능하면 그것, 아니면 null)`; BP 변화·`visibilitychange`(hidden)·10초 주기·`back` 시 `flush`. `plays`는 `start`마다 +1, `bites`는 깨물기마다 +1, `lastPlayed` 갱신.
  - HUD: 호감 게이지는 `machine.affection`, `#level`은 `Lv.${view.level}`. 링은 무릎 상태에서 손가락 위치에 `ui.setRing(view, x, y, pointer.down)`, 손 커서는 `ui.setHand`(깨물리면 600ms 동안 `hand_bitten.png`).
  - 디버그: `window.__clipDebug.stroke(zone, seconds, opts?)`에 `opts.speedClass`를 추가하고 입력에 반영. `getState()`는 `{state, affection, bp, level, mood}`를 돌려준다.
- [ ] **Step 1: ui.js 구현**(DOM 접근은 `createUi` 안에서만; import 시점에 DOM 접근 금지).
- [ ] **Step 2: clipGame.js 수정.** 위 항목대로. 로드된 `clips.json`에 `lap_enter`가 없는 경우(옛 캐시)를 만들기 위해 `clips` 목록을 일부러 뺀 머신으로 Task 6 테스트가 이미 보장함을 확인한다.
- [ ] **Step 3: 수동 확인.** 로컬 서버로 `clip.html`을 열어 시작 → 부르기 → 점프 효과 → 문지르기(링 색 변화, 손 커서, 자막) → 배를 4초 문질러 경고 → 손 떼서 용서 → 계속 문질러 깨물기 → 내려놓기(`lap_exit`)를 확인하고 스크린샷을 `tests/out/`에 남긴다.
- [ ] **Step 4: Commit** `feat(clip): wire gesture, zones, ring, captions, jump fx and save`.

---

### Task 10: smoke 테스트 갱신, 전체 검증, 마무리
**Files:** Modify `tests/smoke.mjs`; Modify memory `project-kkami-clip-game.md`

- [ ] **Step 1: smoke 수정.**
  - `(b)`/`call → LAP_PETTING` 대기 시간: `LAP_ENTER` 포함해 최대 25초로 늘린다(`room_call` 5초 + `lap_enter` 5.3초).
  - annoy 사진 검사(`9_annoy`, `lap-photo`)는 삭제하고 "paw 1.0초 → 상태 `LAP_WARN`, `#speech`가 보임, 스크린샷 `9_warn`"으로 바꾼다. 같은 방식으로 오버레이 레이아웃 공통 검사(paw 실터치 y=0.87/0.9/0.95)의 기대를 `LAP_WARN` 진입으로 바꾼다.
  - `putDown` 검사는 `send('putDown')`가 `LAP_EXIT`이고 최대 8초 안에 `ROOM_IDLE`이 되는 것으로 바꾼다. `ROOM_IDLE`에서의 무시 이벤트 검사는 그대로.
  - 새 검사: (1) 시작 후 `document.fonts.check('22px Jua')`; (2) 무릎에서 `stroke('belly', 4.5)` → `LAP_WARN` → 손을 뗀 뒤 `LAP_PETTING`과 `bp` ≥ 2; (3) `localStorage['kkami.save']`가 저장되고 새로고침 후 `bp`가 유지; (4) `localStorage`를 막은 컨텍스트(`Object.defineProperty`)에서도 시작; (5) `fx-launch`가 call 직후 body에 붙었다 떨어짐.
- [ ] **Step 2: 전체 실행.** 아래를 차례로 실행하고 결과(통과 수)를 기록한다. 하나라도 실패하면 원인을 고친 뒤 다시 전부 실행한다.
  `node --test tests/clipMachine.test.mjs`, `tests/clips.test.mjs`, `tests/gesture.test.mjs`, `tests/zones.test.mjs`, `tests/bondSave.test.mjs`, `tests/moodModel.test.mjs`, `tests/captions.test.mjs` (각각 한 번에 하나), 그리고 `cd tests && node smoke.mjs`.
- [ ] **Step 3: 스크린샷 검토.** `tests/out/`의 경고·점프·자막 화면을 직접 보고 자막이 얼굴을 가리지 않는지, 링과 손 커서 위치가 맞는지 확인한다.
- [ ] **Step 4: 마무리.** 메모리 `project-kkami-clip-game.md`의 현재 상태를 M1 완료로 갱신하고 커밋(`chore: finish M1`). 그 뒤 `superpowers:finishing-a-development-branch`를 따라 사용자에게 병합/푸시 여부를 묻는다(자동 병합 금지). 사용자가 휴대폰으로 확인할 목록을 함께 준다: 문지르는 느낌, 링 색, 자막 크기, 점프 이음새, 소리·진동.

## Deferred (M2 이후, 이 계획에서 하지 않는다)
rng/이벤트 감독, 기분 신남·졸림, 최애 스팟, 도감, 미션, `lap_chin/calm/yawn` 편입, 콘텐츠 해시 파일명과 `clips.json` 버전 쿼리, 두 손가락·콤보, `/v2/` 셸, `cat.json`. M1에서는 설계서의 "점프 직전 0.8초 확대"와 "발자국 4개"를 생략하고 `jump_launch`(확대+블러)와 `land`만 구현한다.
