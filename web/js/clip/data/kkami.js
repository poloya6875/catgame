// 까미 전용 데이터: 존 수치, 의도 → 클립 대체 순서, 대사, 튜닝.
// 새 고양이가 오면(M4) 이 모듈을 cat.json으로 옮긴다. 코드는 이 구조만 안다.

export const KKAMI = {
  // 존별: tireRate=싫증 속도(초당), gain=호감 배율, pet=쓰다듬으면 골골송이 나는 존
  zones: {
    head:  { tireRate: 0.07,  gain: 1.0, pet: true },
    chin:  { tireRate: 0.055, gain: 1.5, pet: true },
    chest: { tireRate: 0.07,  gain: 1.0, pet: true },
    belly: { tireRate: 0.20,  gain: 1.0, pet: true },
    flank: { tireRate: 0.5,   gain: 0.5, pet: false },
    paw:   { tireRate: 1.0,   gain: 0,   pet: false },
  },

  // 의도 → 클립 이름 대체 순서. clips 목록에 있는 첫 이름을 쓴다.
  intents: {
    IDLE_ROOM: ['room_idle'],
    CALL: ['room_call'],
    PLAY_BALL: ['room_ball'],
    TREAT: ['room_churu'],
    ENTER_LAP: ['lap_enter', 'lap_idle'],
    EXIT_LAP: ['lap_exit', 'room_idle'],
    IDLE_LAP: ['lap_idle'],
    WATCH: ['lap_watch'],
    WARN: ['lap_watch'],
    BITE: ['lap_bite'],
  },

  // 키별 대사. 머신이 키마다 순환 카운터로 고른다(난수 없음).
  lines: {
    watch: ['...냥? 왜 안 쓰다듬어 줘?', '…쓰다듬어줘. 지금. 당장. 😼'],
    warn: ['꼬리가 탁탁… 슬슬 그만이다냥 😾', '거긴 아니라고 했다냥!!', '그만그만! 간지럽다냥~ 💢'],
    forgive: ['휴~ 눈치 빠르다냥 😸', '흥, 이번만 봐준다냥~'],
    bite: ['앙!! 깨물었다냥! 배는 살살~ 💢', '앙! 거긴 안 된다고 했다냥!'],
    sigh: ['하아… 슬슬 질린다냥~', '으응~ 같은 데만 하면 질린다냥'],
    lock: ['으응~ 거기만 하지 마냥~ 다른 데도 해줘 🙄', '흥, 거긴 잠깐 쉴 거다냥'],
    call: ['냐앙~ 지금 갈게!', '무릎으로 간다냥~'],
    ball: ['털실공이다냥!'],
    churu: ['츄르다냥! 냠냠~'],
    land: ['짠! 무릎 도착이다냥!', '쿵! 착지 성공이다냥 😸'],
    levelup: ['우리 사이 한 단계 올라갔다냥! 💞'],
  },

  tuning: {
    // 기존 값
    watchDelaySec: 10,      // 쓰다듬지 않고 이만큼 지나면 고양이가 쳐다본다
    watchWindowSec: 6,      // 쳐다보는 동안 이 시간 안에 달래지 못하면 문다
    careRate: 0.25,         // LAP_WATCH에서 stroking 1초당 달래기 진행량 (1이 되면 복귀)
    petRate: 0.06,          // 쓰다듬기 1초당 호감도 증가(존 배율 전)
    biteAffectionLoss: 0.1, // 물릴 때 호감도 감소
    minAffection: 0,
    biteMaxSec: 7.5,        // 폴백: lap_bite 클립(6.0s)+로드/크로스페이드보다 길게
    // 새 값
    warnWindowSec: 1.5,         // 경고 뒤 같은 곳을 계속 만지면 이 시간 뒤 깨문다
    grumpyWarnWindowSec: 1.0,   // 까칠 상태의 경고 시간
    tireYellow: 0.7,            // 싫증이 이 값이면 노랑/경고
    lockSec: 8,                 // 싫증이 1.0이면 그 존을 이만큼 잠근다
    recoverRate: 0.12,          // 다른 곳을 만질 때 싫증 회복(초당)
    overstimRise: 0.4,          // 너무 빠른 문지르기의 과자극 증가(초당)
    overstimDecay: 0.2,
    landAtSec: 1.1,             // lap_enter 시작 후 착지 순간
    enterMaxSec: 7.0,           // lap_enter(5.3s) 폴백
    exitMaxSec: 4.5,            // lap_exit(3.6s) 폴백
    sulkSec: 20,
    grumpySec: 15,
    forgiveBp: 2,
  },
};
