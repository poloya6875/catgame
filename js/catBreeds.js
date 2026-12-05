import * as THREE from '../vendor/three.module.min.js';

export const CAT_BREEDS = [
  {
    id: 'kkami',
    name: '까미',
    breed: '카오스 스핑크스 · 우리집 주인공',
    badge: '⭐ 우리집 까미',
    special: true,
    accent: '#f48c36',
    isHairless: true,
    fluffScale: 1.0,
    chubbyBelly: 1.22,
    earScale: 1.32,
    muzzleFlat: 0.95,
    tailThickness: 0.72,
    irisColor: '#98c978',
    noseColor: '#d97a38',
    innerEarColor: '#bca09c',
    pawPadColor: '#3a3538',
    purrPitch: 0.98,
    meowPitch: 1.02,
    watchMin: 11.0,
    watchMax: 15.5,
    watchDur: 4.8,
    avatar: 'art/kkami_avatar.jpg',
    desc: '코 위 주황 불꽃 무늬와 초록 눈동자! 방 안을 어슬렁거리다 부르면 무릎 위로 폴짝 올라와 통통한 분홍 배를 내어줘요.',
    roamLines: [
      '까미가 따스한 햇살 아래 거실을 어슬렁거리고 있어요 🐾',
      '까미가 앞발을 핥으며 단장 중이에요. "👋 이리 와"를 눌러 불러보세요!',
      '까미가 무릎 위에 올라올 타이밍을 재며 집사를 힐끔 쳐다봐요 👀'
    ],
    callLines: [
      '먀릉~! 💕 까미가 귀를 쫑긋 세우고 집사 무릎으로 총총 달려와요!',
      '골골~ 부르는 소리에 꼬리를 바짝 세우고 신나서 달려와요!'
    ],
    lapArriveLines: [
      '폴짝! 까미가 무릎 위에 올라와 발라당 배를 내밀었어요! 살살 문질러 주세요 💕',
      '따끈따끈 통통한 까미 배가 내 무릎 위에! 배와 턱 밑을 쓰다듬어 주세요 🐾'
    ],
    happyLines: [
      '그르렁... 골골골... 까미가 눈을 스르륵 감고 골골송을 불러요 💕',
      '턱이랑 통통한 배 문질문질 최고다냥~ 손끝이 따뜻해져요!',
      '골골송 폭발!! 까미가 무릎 위에서 사르르 녹아내려요 ♪'
    ],
    watchLines: [
      '👀 (찌릿!) 까미가 고개를 번쩍 들고 노려봐요! 멈추지 말고 집중해서 쓰다듬으세요!',
      '👀 "지금 손 멈췄냥?! 제대로 집중해서 배 안 문지르냥?!"'
    ],
    passLines: [
      '음~ 합격이다냥! 까미가 다시 만족스럽게 눈을 감고 드러누워요 💕',
      '골골골... 집중 케어 인정해 준다냥 😌'
    ],
    annoyLines: [
      '먀악!! 까미 뒷발 젤리랑 꼬리는 예민하다냥! 마징가귀 발동! 💢',
      '애옹! 거긴 만지지 마라냥! 꼬리 탁탁!! 💢'
    ],
    biteLines: [
      '하악—앙!! 💥 한눈팔다 까미한테 손을 물렸어요! 삐져서 바닥으로 폴짝 내려가요!',
      '앙!! 💥 까미의 매운 송곳니 응징!! 츄르나 부르기로 달래주세요!'
    ],
    treatLines: [
      '냠냠냠~ 츄르 맛있다냥!! 까미 기분이 단숨에 풀렸어요 🐟💕'
    ]
  },
  {
    id: 'ragdoll',
    name: '구름이',
    breed: '렉돌 (Ragdoll)',
    badge: '💎 인기 품종',
    special: false,
    accent: '#5c9ce6',
    isHairless: false,
    fluffScale: 1.24,
    chubbyBelly: 1.12,
    earScale: 0.96,
    muzzleFlat: 0.95,
    tailThickness: 1.48,
    irisColor: '#4fa3f7',
    noseColor: '#f7a1b0',
    innerEarColor: '#f2b8c4',
    pawPadColor: '#f5a8b8',
    purrPitch: 0.92,
    meowPitch: 1.08,
    watchMin: 12.0,
    watchMax: 16.5,
    watchDur: 5.0,
    avatar: 'art/ragdoll_avatar.jpg',
    desc: '구름처럼 폭신한 배털과 호수 같은 파란 눈! 부르면 복슬복슬 꼬리를 흔들며 무릎에 폭 안기는 개냥이예요.',
    roamLines: [
      '구름이가 복슬복슬 꼬리를 살랑이며 거실을 산책 중이에요 ☁️',
      '구름이가 러그 위에 앉아 파란 눈을 깜빡여요. 불러볼까요?'
    ],
    callLines: [
      '야옹~ 💙 구름이가 신나서 폭신한 털을 날리며 달려와요!'
    ],
    lapArriveLines: [
      '폭신! 구름이가 무릎 위에 인형처럼 발라당 누웠어요! ☁️💕'
    ],
    happyLines: [
      '골골골~ 구름처럼 포근한 배털! 구름이가 행복하게 눈을 감아요 💙',
      '턱 밑을 긁어주니 고개를 기분 좋게 갸우뚱 기대요 ♪'
    ],
    watchLines: [
      '👀 구름이가 동그란 파란 눈으로 빤히 쳐다봐요! "왜 손 멈추냥?!"',
      '👀 집중해서 폭신한 털을 계속 쓰다듬어 주세요!'
    ],
    passLines: [
      '헤헤~ 역시 내 집사 최고다냥 💙 다시 골골송 시작!'
    ],
    annoyLines: [
      '먀앙! 구름이 꼬리털이랑 뒷발 만지면 싫다냥! 💢'
    ],
    biteLines: [
      '앙!! 💥 순둥이 구름이도 무관심엔 깨문다냥! 삐져서 내려갔어요!'
    ],
    treatLines: [
      '할짝할짝~ 구름이가 츄르를 너무 맛있게 먹어요! 💙'
    ]
  },
  {
    id: 'sphynx',
    name: '모찌',
    breed: '스핑크스 (Sphynx)',
    badge: '🍑 찹쌀떡 피부',
    special: false,
    accent: '#ec7ca4',
    isHairless: true,
    fluffScale: 0.98,
    chubbyBelly: 1.15,
    earScale: 1.35,
    muzzleFlat: 0.95,
    tailThickness: 0.70,
    irisColor: '#56d8d2',
    noseColor: '#f29aa8',
    innerEarColor: '#f5b5c2',
    pawPadColor: '#f29eb0',
    purrPitch: 1.05,
    meowPitch: 1.12,
    watchMin: 11.5,
    watchMax: 15.5,
    watchDur: 4.6,
    avatar: 'art/sphynx_avatar.jpg',
    desc: '따끈따끈 복숭아빛 찹쌀떡 피부와 커다란 귀! 체온이 높아서 사람 무릎 위를 세상에서 제일 좋아해요.',
    roamLines: [
      '모찌가 따뜻한 햇볕 자리를 찾아 총총 걸어다녀요 🍑',
      '모찌가 커다란 귀를 쫑긋거리며 집사 무릎을 바라봐요!'
    ],
    callLines: [
      '먀릉! 🍑 따뜻한 무릎이다냥! 모찌가 신나서 달려와요!'
    ],
    lapArriveLines: [
      '폴짝! 따끈따끈 찹쌀떡 모찌가 무릎 위에 배를 깔고 누웠어요 💕'
    ],
    happyLines: [
      '그르렁~ 모찌의 따뜻한 체온과 골골송이 손끝으로 전해져요 🍑💕',
      '보들보들 찹쌀떡 배 문질문질 최고다냥 ♪'
    ],
    watchLines: [
      '👀 모찌가 미간을 찌푸리고 쳐다봐요! "손 떼면 추워진다냥! 집중해!"'
    ],
    passLines: [
      '따뜻해졌다냥~ 골골골 합격! 💕'
    ],
    annoyLines: [
      '먀악! 모찌 꼬리랑 뒷발바닥은 간지럽다냥! 💢'
    ],
    biteLines: [
      '하악—앙!! 💥 모찌를 외롭게 해서 물렸어요! 토라져서 내려갑니다!'
    ],
    treatLines: [
      '냠냠냠! 모찌가 눈을 반짝이며 츄르를 먹어요 🍑'
    ]
  },
  {
    id: 'ksh',
    name: '치즈',
    breed: '코리안숏헤어 (치즈태비)',
    badge: '🧀 국민 애교냥',
    special: false,
    accent: '#f0a632',
    isHairless: false,
    fluffScale: 1.08,
    chubbyBelly: 1.18,
    earScale: 1.0,
    muzzleFlat: 0.96,
    tailThickness: 1.05,
    irisColor: '#e8a238',
    noseColor: '#f5989c',
    innerEarColor: '#f5b8bc',
    pawPadColor: '#f5a2ac',
    purrPitch: 1.0,
    meowPitch: 1.0,
    watchMin: 11.5,
    watchMax: 16.0,
    watchDur: 4.7,
    avatar: 'art/ksh_avatar.jpg',
    desc: '장난기 넘치고 통통한 대한민국 대표 치즈냥이! 공놀이도 엄청 좋아하고 무릎 위 애교도 최고예요.',
    roamLines: [
      '치즈가 줄무늬 꼬리를 흔들며 신나게 방 안을 탐험해요 🧀',
      '치즈가 털실공을 톡톡 건드려 보고 있어요!'
    ],
    callLines: [
      '야옹~! 🧀 치즈가 하얀 양말 신은 발로 총총 달려와요!'
    ],
    lapArriveLines: [
      '폴짝! 애교쟁이 치즈가 무릎 위에서 발라당 녹아내렸어요 💕'
    ],
    happyLines: [
      '골골골~ 치즈가 사르르 녹아서 치즈퐁듀가 됐어요 🧀💕',
      '턱 밑 긁적긁적 너무 시원하다냥~'
    ],
    watchLines: [
      '👀 치즈가 두 눈을 동그랗게 뜨고 감시해요! "대충 만지지 말고 집중해라냥!"'
    ],
    passLines: [
      '냐하~ 성실한 쓰다듬기 아주 칭찬해! 🧀💕'
    ],
    annoyLines: [
      '애옹!! 하얀 양말 뒷발이랑 줄무늬 꼬리 잡지 마라냥! 💢'
    ],
    biteLines: [
      '앙!! 💥 치즈냥이 맹수 송곳니 콤보!! 삐져서 후다닥 내려가요!'
    ],
    treatLines: [
      '와구와구! 먹보 치즈가 츄르에 감동했어요 🧀💕'
    ]
  },
  {
    id: 'persian',
    name: '설이',
    breed: '페르시안 (Persian)',
    badge: '👑 도도 공주님',
    special: false,
    accent: '#b388eb',
    isHairless: false,
    fluffScale: 1.32,
    chubbyBelly: 1.14,
    earScale: 0.82,
    muzzleFlat: 0.72,
    tailThickness: 1.62,
    irisColor: '#de8e2c',
    noseColor: '#f6a4b4',
    innerEarColor: '#f7c2ce',
    pawPadColor: '#f6a8ba',
    purrPitch: 1.08,
    meowPitch: 1.18,
    watchMin: 10.0,
    watchMax: 14.5,
    watchDur: 4.3,
    avatar: 'art/persian_avatar.jpg',
    desc: '새하얀 솜사탕 털과 납작한 인형 코를 가진 도도 공주님! 조금만 소홀히 쓰다듬어도 단호하게 응징해요.',
    roamLines: [
      '설이 공주님이 풍성한 하얀 꼬리를 우아하게 흔들며 걸어가요 👑',
      '설이가 캣타워 근처에서 우아하게 그루밍 중이에요 ✨'
    ],
    callLines: [
      '야옹~ 👑 설이 공주님이 특별히 집사 무릎으로 발걸음을 옮겨요!'
    ],
    lapArriveLines: [
      '사뿐! 설이 공주님이 무릎 위에 올라왔어요. 정성껏 모셔주세요 👑💕'
    ],
    happyLines: [
      '그르렁~ 솜사탕처럼 풍성한 털! 설이가 우아하게 골골송을 불러요 👑💕',
      '골골골... 손길이 제법 마음에 든다냥 ♪'
    ],
    watchLines: [
      '👀 설이 공주님의 매서운 눈빛!! "감히 손을 멈추다니, 똑바로 집중해라냥!"'
    ],
    passLines: [
      '흥, 꽤 정성스럽군. 특별히 봐주겠다냥 👑💕'
    ],
    annoyLines: [
      '먀아악!! 공주님 풍성한 꼬리털 구겨진다냥!! 💢'
    ],
    biteLines: [
      '앙!! 💥 설이 공주님의 단호한 송곳니 응징!! 도도하게 내려가 버렸어요!'
    ],
    treatLines: [
      '할짝~ 공주님 입맛에 딱 맞는 츄르다냥 👑💕'
    ]
  }
];

// Procedural coat & face texture cache
const _texCache = new Map();

export function getCatTextures(breed) {
  if (_texCache.has(breed.id)) return _texCache.get(breed.id);

  const bodyTex = buildBodyCoatTexture(breed);
  const headTex = buildHeadCoatTexture(breed);
  const bumpTex = buildSurfaceBumpTexture(breed.isHairless);
  const irisNormal = buildIrisTexture(breed.irisColor, 0.34);
  const irisWatch = buildIrisTexture(breed.irisColor, 0.11);
  const irisHappy = buildIrisTexture(breed.irisColor, 0.50);

  const bundle = { bodyTex, headTex, bumpTex, irisNormal, irisWatch, irisHappy };
  _texCache.set(breed.id, bundle);
  return bundle;
}

function buildBodyCoatTexture(breed) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');

  // u = 0..1 around body circumference (u=0.5 is bottom belly centerline; u=0 or 1 is top spine!)
  // v = 0..1 from rump (0) to neck (1)
  if (breed.id === 'kkami') {
    // Charcoal-slate tortoiseshell mottled skin + soft pinkish-grey round belly at u ~ 0.5!
    ctx.fillStyle = '#555258';
    ctx.fillRect(0, 0, S, S);

    // Organic tortoiseshell patches (dark charcoal + warm amber-peach speckles)
    let seed = 42;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 420; i++) {
      const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 34;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      const col = rnd() < 0.62 ? 'rgba(54,52,58,0.52)' : (rnd() < 0.7 ? 'rgba(198,136,86,0.34)' : 'rgba(222,188,162,0.30)');
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    // Soft pale pinkish-grey chubby hairless belly centered at u = 0.5, v = 0.22..0.82
    const bellyG = ctx.createRadialGradient(S * 0.5, S * 0.52, S * 0.06, S * 0.5, S * 0.52, S * 0.34);
    bellyG.addColorStop(0, 'rgba(238, 214, 216, 0.96)');
    bellyG.addColorStop(0.62, 'rgba(224, 202, 204, 0.82)');
    bellyG.addColorStop(1, 'rgba(140, 128, 132, 0)');
    ctx.fillStyle = bellyG;
    ctx.fillRect(0, 0, S, S);
  } else if (breed.id === 'ragdoll') {
    // Silky cream-white belly & chest, soft cool grey-taupe back saddle near u=0 and u=1
    ctx.fillStyle = '#faf6f0';
    ctx.fillRect(0, 0, S, S);
    for (const edgeX of [0, S]) {
      const g = ctx.createRadialGradient(edgeX, S * 0.45, 10, edgeX, S * 0.45, S * 0.38);
      g.addColorStop(0, 'rgba(150, 136, 124, 0.85)');
      g.addColorStop(0.65, 'rgba(186, 172, 158, 0.45)');
      g.addColorStop(1, 'rgba(250, 246, 240, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    }
  } else if (breed.id === 'sphynx') {
    ctx.fillStyle = '#f5cfc3';
    ctx.fillRect(0, 0, S, S);
    const bellyG = ctx.createRadialGradient(S * 0.5, S * 0.52, 20, S * 0.5, S * 0.52, S * 0.34);
    bellyG.addColorStop(0, 'rgba(255, 226, 220, 0.92)');
    bellyG.addColorStop(1, 'rgba(245, 207, 195, 0)');
    ctx.fillStyle = bellyG;
    ctx.fillRect(0, 0, S, S);
  } else if (breed.id === 'ksh') {
    // Ginger mackerel tabby stripes + snowy white belly & chest!
    ctx.fillStyle = '#eda044';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = 'rgba(194, 102, 24, 0.62)';
    ctx.lineWidth = 14;
    for (let y = 24; y < S; y += 36) {
      ctx.beginPath();
      for (let x = 0; x <= S; x += 16) {
        const wy = y + Math.sin(x * 0.04 + y * 0.1) * 8;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // White chest & tummy bib along u = 0.5
    const bib = ctx.createRadialGradient(S * 0.5, S * 0.55, S * 0.05, S * 0.5, S * 0.55, S * 0.28);
    bib.addColorStop(0, 'rgba(255, 252, 246, 0.98)');
    bib.addColorStop(0.7, 'rgba(255, 250, 242, 0.85)');
    bib.addColorStop(1, 'rgba(237, 160, 68, 0)');
    ctx.fillStyle = bib;
    ctx.fillRect(0, 0, S, S);
  } else {
    // Persian snowy white
    ctx.fillStyle = '#fcfbfd';
    ctx.fillRect(0, 0, S, S);
    const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 20, S * 0.5, S * 0.5, S * 0.45);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#f1eef5');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function buildHeadCoatTexture(breed) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');

  // Spherical UV on head where u = 0.5 is the front nose/forehead centerline, v = 0.5 is eye/nose equator!
  if (breed.id === 'kkami') {
    ctx.fillStyle = '#3f3e44';
    ctx.fillRect(0, 0, S, S);

    // Mottled tortie speckles on cheeks & crown
    let seed = 99;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 280; i++) {
      const x = rnd() * S, y = rnd() * S, r = 6 + rnd() * 20;
      ctx.fillStyle = rnd() < 0.55 ? 'rgba(38,36,40,0.65)' : 'rgba(214,132,58,0.36)';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }

    // KKAMI'S SIGNATURE VERTICAL ORANGE FLAME STRIPE right down forehead & nose bridge (u = 0.5, v = 0.25..0.68)!
    const blaze = ctx.createLinearGradient(S * 0.44, 0, S * 0.56, 0);
    blaze.addColorStop(0, 'rgba(235, 134, 44, 0)');
    blaze.addColorStop(0.28, 'rgba(242, 142, 48, 0.95)');
    blaze.addColorStop(0.5, 'rgba(248, 158, 58, 1.0)');
    blaze.addColorStop(0.72, 'rgba(242, 142, 48, 0.95)');
    blaze.addColorStop(1, 'rgba(235, 134, 44, 0)');
    ctx.fillStyle = blaze;
    ctx.beginPath();
    ctx.ellipse(S * 0.5, S * 0.46, S * 0.048, S * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (breed.id === 'ragdoll') {
    // Grey-taupe upper mask + snowy white inverted-V muzzle & chin!
    ctx.fillStyle = '#8b7e75';
    ctx.fillRect(0, 0, S, S);
    // White back of neck/cheeks + inverted V on front face (u=0.5, v > 0.46)
    ctx.fillStyle = '#fcfaf7';
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.30);
    ctx.lineTo(S * 0.34, S * 0.72);
    ctx.lineTo(S * 0.66, S * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(0, S * 0.66, S, S * 0.34);
  } else if (breed.id === 'sphynx') {
    ctx.fillStyle = '#f5cfc3';
    ctx.fillRect(0, 0, S, S);
    // Subtle warm muzzle highlight
    const g = ctx.createRadialGradient(S * 0.5, S * 0.55, 8, S * 0.5, S * 0.55, S * 0.18);
    g.addColorStop(0, '#ffe3da');
    g.addColorStop(1, 'rgba(245,207,195,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  } else if (breed.id === 'ksh') {
    ctx.fillStyle = '#eda044';
    ctx.fillRect(0, 0, S, S);
    // Tabby forehead stripes & cheek stripes
    ctx.strokeStyle = 'rgba(188, 94, 18, 0.72)';
    ctx.lineWidth = 8;
    for (const dx of [-28, -10, 10, 28]) {
      ctx.beginPath();
      ctx.moveTo(S * 0.5 + dx, S * 0.18);
      ctx.lineTo(S * 0.5 + dx * 0.65, S * 0.40);
      ctx.stroke();
    }
    // Cute white chin & whisker pads!
    const chin = ctx.createRadialGradient(S * 0.5, S * 0.64, 10, S * 0.5, S * 0.64, S * 0.16);
    chin.addColorStop(0, '#fffdf9');
    chin.addColorStop(0.75, 'rgba(255,252,246,0.9)');
    chin.addColorStop(1, 'rgba(237,160,68,0)');
    ctx.fillStyle = chin;
    ctx.fillRect(0, 0, S, S);
  } else {
    ctx.fillStyle = '#fcfbfd';
    ctx.fillRect(0, 0, S, S);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSurfaceBumpTexture(isHairless) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, S, S);

  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  if (isHairless) {
    // Soft velvety skin grain
    for (let i = 0; i < 1800; i++) {
      const v = Math.floor(116 + rnd() * 24);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
    }
  } else {
    // Fine directional plush fur strands
    for (let i = 0; i < 2600; i++) {
      const v = Math.floor(96 + rnd() * 64);
      ctx.strokeStyle = `rgba(${v},${v},${v},0.45)`;
      ctx.lineWidth = 1.3;
      const x = rnd() * S, y = rnd() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 3, y + 7 + rnd() * 6);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function buildIrisTexture(irisHex, pupilWidthRatio) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2, R = S * 0.46;

  // Outer sclera / dark limbal ring
  ctx.fillStyle = '#1d1918';
  ctx.fillRect(0, 0, S, S);

  const grad = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
  grad.addColorStop(0, irisHex);
  grad.addColorStop(0.76, irisHex);
  grad.addColorStop(1, '#1c1817');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

  // Radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 72; i++) {
    ctx.rotate((Math.PI * 2) / 72);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(R * 0.2, 0);
    ctx.lineTo(R * 0.92, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Vertical cat pupil (wide cute almond-oval normally, sharp slit when glaring!)
  ctx.fillStyle = '#090808';
  ctx.beginPath();
  ctx.ellipse(cx, cy, R * pupilWidthRatio, R * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Big Nintendogs-style glossy white catchlights!
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath(); ctx.arc(cx - R * 0.28, cy - R * 0.28, R * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(cx + R * 0.26, cy + R * 0.26, R * 0.09, 0, Math.PI * 2); ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
