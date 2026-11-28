using System;
using UnityEngine;

namespace CatGame
{
    public enum PetZoneType
    {
        None,
        Head,
        Chin,
        Belly,
        FrontPaws,
        HindPaws,
        Tail
    }

    [Serializable]
    public struct NormalizedZone
    {
        public PetZoneType zoneType;
        // Normalized portrait coordinates: x in [0..1] left->right, y in [0..1] top->bottom
        public Rect rect;

        public NormalizedZone(PetZoneType type, float xMin, float yMin, float width, float height)
        {
            zoneType = type;
            rect = new Rect(xMin, yMin, width, height);
        }
    }

    [Serializable]
    public class CatBreedProfile
    {
        public string id;
        public string displayName;
        public string breedLabel;
        public string badgeText;
        public string shortDesc;
        public Color accentColor;
        public float purrPitch;
        public float meowPitch;
        public float watchIntervalMin;
        public float watchIntervalMax;
        public float watchDuration;
        public string[] happyLines;
        public string[] watchLines;
        public string[] passLines;
        public string[] annoyLines;
        public string[] biteLines;
        public NormalizedZone[] zones;
    }

    public static class CatDatabase
    {
        public static readonly CatBreedProfile[] AllCats = new CatBreedProfile[]
        {
            new CatBreedProfile
            {
                id = "kkami",
                displayName = "까미",
                breedLabel = "카오스 스핑크스 · 우리집 주인공",
                badgeText = "⭐ 우리집 까미",
                shortDesc = "코 위 주황 불꽃 무늬와 초록 눈동자! 통통하고 말랑한 분홍 배를 정성껏 문질러 주세요. 한눈팔면 바로 눈빛 레이저가 날아와요!",
                accentColor = new Color(0.96f, 0.58f, 0.30f),
                purrPitch = 0.98f,
                meowPitch = 1.02f,
                watchIntervalMin = 10.5f,
                watchIntervalMax = 15.0f,
                watchDuration = 4.5f,
                happyLines = new string[]
                {
                    "그르렁... 골골골... 까미 배가 말랑말랑 녹아요 💕",
                    "음~ 역시 이 손길이지냥... 계속 쓰다듬어라냥~",
                    "골골송 폭발!! 까미 기분 최고다냥 🐾"
                },
                watchLines = new string[]
                {
                    "👀 (찌릿!) 지금 손 멈췄냥?! 집중해서 제대로 케어해라!",
                    "👀 딴청 피우지 마라... 까미가 똑바로 지켜보고 있다냥!",
                    "👀 정성이 부족하다냥! 배랑 턱을 멈추지 말고 문질러!"
                },
                passLines = new string[]
                {
                    "음~ 합격이다냥! 계속 그렇게 모셔라 💕",
                    "골골골... 집중력 인정해 준다냥 😌"
                },
                annoyLines = new string[]
                {
                    "먀악!! 까미 뒷발 젤리랑 꼬리는 건드리지 마라냥! 💢",
                    "애옹! 거긴 간지럽다냥! 배를 쓰다듬으라구! 💢"
                },
                biteLines = new string[]
                {
                    "앙!! 💥 집중 안 해서 까미한테 손을 물렸어요!",
                    "하악—앙!! 💥 까미의 매운 송곳니 응징!! 딴청 금지!"
                },
                zones = new NormalizedZone[]
                {
                    new NormalizedZone(PetZoneType.Chin,      0.33f, 0.23f, 0.32f, 0.09f),
                    new NormalizedZone(PetZoneType.Head,      0.26f, 0.08f, 0.44f, 0.16f),
                    new NormalizedZone(PetZoneType.FrontPaws, 0.26f, 0.32f, 0.46f, 0.11f),
                    new NormalizedZone(PetZoneType.Belly,     0.24f, 0.41f, 0.58f, 0.30f),
                    new NormalizedZone(PetZoneType.HindPaws,  0.20f, 0.69f, 0.52f, 0.19f),
                    new NormalizedZone(PetZoneType.Tail,      0.48f, 0.72f, 0.40f, 0.24f),
                }
            },
            new CatBreedProfile
            {
                id = "ragdoll",
                displayName = "구름이",
                breedLabel = "렉돌 (Ragdoll)",
                badgeText = "💎 인기 품종",
                shortDesc = "구름처럼 폭신폭신한 하얀 배털과 호수 같은 파란 눈! 품에 안기면 인형처럼 축 늘어지는 순둥이 개냥이예요.",
                accentColor = new Color(0.42f, 0.66f, 0.94f),
                purrPitch = 0.92f,
                meowPitch = 1.08f,
                watchIntervalMin = 12.0f,
                watchIntervalMax = 16.5f,
                watchDuration = 4.8f,
                happyLines = new string[]
                {
                    "구름처럼 폭신폭신~ 골골송이 솔솔 나와요 ☁️💕",
                    "파란 눈이 스르륵... 너무 포근해서 잠이 온다냥~",
                    "폭신한 배털 문질문질 최고다냥 ♪"
                },
                watchLines = new string[]
                {
                    "👀 어라? 왜 손을 멈추냥? 구름이 삐진다냥!",
                    "👀 집중해서 폭신한 털을 제대로 쓰다듬어 줘!"
                },
                passLines = new string[]
                {
                    "헤헤~ 역시 내 집사 최고다냥 💙",
                    "골골골... 다시 스르륵 녹아내린다냥~"
                },
                annoyLines = new string[]
                {
                    "먀앙! 구름이 분홍 젤리랑 꼬리털 엉킨다냥! 💢",
                    "거기 말구 폭신한 가슴이랑 배를 만져줘! 💢"
                },
                biteLines = new string[]
                {
                    "앙!! 💥 순둥이 구름이도 무관심엔 깨문다냥!",
                    "아야!! 💥 집중 안 해서 구름이한테 앙 물렸어요!"
                },
                zones = new NormalizedZone[]
                {
                    new NormalizedZone(PetZoneType.Chin,      0.32f, 0.24f, 0.36f, 0.09f),
                    new NormalizedZone(PetZoneType.Head,      0.26f, 0.09f, 0.48f, 0.16f),
                    new NormalizedZone(PetZoneType.FrontPaws, 0.25f, 0.33f, 0.50f, 0.12f),
                    new NormalizedZone(PetZoneType.Belly,     0.22f, 0.44f, 0.56f, 0.28f),
                    new NormalizedZone(PetZoneType.HindPaws,  0.12f, 0.72f, 0.74f, 0.15f),
                    new NormalizedZone(PetZoneType.Tail,      0.45f, 0.74f, 0.48f, 0.23f),
                }
            },
            new CatBreedProfile
            {
                id = "sphynx",
                displayName = "모찌",
                breedLabel = "스핑크스 (Sphynx)",
                badgeText = "🍑 찹쌀떡 피부",
                shortDesc = "따끈따끈 말랑한 복숭아빛 피부와 커다란 귀! 체온이 높아서 쓰다듬으면 손바닥까지 따뜻해지는 애교쟁이예요.",
                accentColor = new Color(0.95f, 0.56f, 0.68f),
                purrPitch = 1.05f,
                meowPitch = 1.12f,
                watchIntervalMin = 11.0f,
                watchIntervalMax = 15.5f,
                watchDuration = 4.5f,
                happyLines = new string[]
                {
                    "따끈따끈 모찌 배~ 그르렁 진동이 손끝까지 전해져요 💕",
                    "골골골~ 따뜻한 손바닥 너무 좋다냥!",
                    "찹쌀떡처럼 말랑말랑~ 행복하다냥 ♪"
                },
                watchLines = new string[]
                {
                    "👀 모찌 추워진다냥!! 빨리 손 안 움직이냥?!",
                    "👀 미간 주름 팍!! 정성껏 쓰다듬는지 감시 중이다냥!"
                },
                passLines = new string[]
                {
                    "따뜻해졌다냥~ 골골골 합격! 🍑💕",
                    "역시 이 온기야냥~ 스르륵~"
                },
                annoyLines = new string[]
                {
                    "먀악! 모찌 꼬리랑 발바닥은 예민하다냥! 💢",
                    "애옹! 말랑한 배랑 턱만 만져달라냥! 💢"
                },
                biteLines = new string[]
                {
                    "앙!! 💥 모찌를 외롭게 해서 손가락을 물렸어요!",
                    "하악—앙!! 💥 제대로 케어 안 하면 또 깨문다냥!"
                },
                zones = new NormalizedZone[]
                {
                    new NormalizedZone(PetZoneType.Chin,      0.34f, 0.29f, 0.32f, 0.08f),
                    new NormalizedZone(PetZoneType.Head,      0.26f, 0.13f, 0.48f, 0.17f),
                    new NormalizedZone(PetZoneType.FrontPaws, 0.28f, 0.39f, 0.44f, 0.12f),
                    new NormalizedZone(PetZoneType.Belly,     0.26f, 0.50f, 0.48f, 0.24f),
                    new NormalizedZone(PetZoneType.HindPaws,  0.26f, 0.73f, 0.46f, 0.16f),
                    new NormalizedZone(PetZoneType.Tail,      0.46f, 0.66f, 0.30f, 0.24f),
                }
            },
            new CatBreedProfile
            {
                id = "ksh",
                displayName = "치즈",
                breedLabel = "코리안숏헤어 (치즈태비)",
                badgeText = "🧀 국민 애교냥",
                shortDesc = "친근하고 통통한 대한민국 대표 치즈냥이! 턱 밑과 하얀 배를 긁어주면 입꼬리가 씰룩 올라가며 녹아내려요.",
                accentColor = new Color(0.95f, 0.68f, 0.22f),
                purrPitch = 1.00f,
                meowPitch = 1.00f,
                watchIntervalMin = 11.5f,
                watchIntervalMax = 16.0f,
                watchDuration = 4.6f,
                happyLines = new string[]
                {
                    "골골골~ 치즈가 사르르 녹아서 치즈퐁듀가 됐어요 🧀💕",
                    "턱 밑 긁적긁적 너무 시원하다냥~",
                    "그르렁... 세상에서 내 집사 무릎이 제일 좋다냥!"
                },
                watchLines = new string[]
                {
                    "👀 집사야!! 왜 대충 쓰다듬냥?! 집중해라냥!",
                    "👀 눈 부릅!! 손 멈추면 치즈 맹수 출동한다냥!"
                },
                passLines = new string[]
                {
                    "냐하~ 성실한 쓰다듬기 아주 칭찬해! 🧀💕",
                    "골골골~ 다시 기분 좋아졌다냥~"
                },
                annoyLines = new string[]
                {
                    "애옹!! 하얀 양말 뒷발 건드리지 마라냥! 💢",
                    "먀악! 줄무늬 꼬리 잡지 마라냥! 💢"
                },
                biteLines = new string[]
                {
                    "앙!! 💥 치즈냥이 솜방망이+송곳니 콤보 작렬!!",
                    "아야!! 💥 딴청 피우다 치즈한테 손을 물렸어요!"
                },
                zones = new NormalizedZone[]
                {
                    new NormalizedZone(PetZoneType.Chin,      0.32f, 0.23f, 0.36f, 0.09f),
                    new NormalizedZone(PetZoneType.Head,      0.26f, 0.11f, 0.48f, 0.14f),
                    new NormalizedZone(PetZoneType.FrontPaws, 0.26f, 0.32f, 0.48f, 0.12f),
                    new NormalizedZone(PetZoneType.Belly,     0.22f, 0.43f, 0.56f, 0.29f),
                    new NormalizedZone(PetZoneType.HindPaws,  0.14f, 0.73f, 0.72f, 0.14f),
                    new NormalizedZone(PetZoneType.Tail,      0.46f, 0.74f, 0.46f, 0.22f),
                }
            },
            new CatBreedProfile
            {
                id = "persian",
                displayName = "설이",
                breedLabel = "페르시안 (Persian)",
                badgeText = "👑 도도 공주님",
                shortDesc = "눈송이처럼 새하얗고 풍성한 털과 호박색 눈동자! 기품 있고 도도해서 조금만 소홀히 케어해도 단호하게 응징해요!",
                accentColor = new Color(0.76f, 0.58f, 0.92f),
                purrPitch = 1.08f,
                meowPitch = 1.18f,
                watchIntervalMin = 9.5f,
                watchIntervalMax = 14.0f,
                watchDuration = 4.2f,
                happyLines = new string[]
                {
                    "그르렁~ 공주님 설이가 우아하게 골골송을 불러요 👑💕",
                    "보들보들 솜사탕 털~ 손길이 아주 마음에 든다냥~",
                    "골골골... 특별히 배 쓰다듬기를 허락하노라 ♪"
                },
                watchLines = new string[]
                {
                    "👀 감히 공주님 케어를 멈추다니?! 똑바로 집중해라냥!",
                    "👀 (매서운 눈빛!) 정성껏 안 쓰다듬으면 깨물 거다냥!"
                },
                passLines = new string[]
                {
                    "흥, 꽤 정성스럽군. 특별히 봐주겠다냥 👑💕",
                    "골골골... 계속 우아하게 쓰다듬도록 해라~"
                },
                annoyLines = new string[]
                {
                    "먀아악!! 공주님 풍성한 꼬리털 구겨진다냥!! 💢",
                    "무례하다냥! 뒷발바닥 만지지 마라냥! 💢"
                },
                biteLines = new string[]
                {
                    "앙!! 💥 설이 공주님의 단호한 송곳니 응징!!",
                    "아야!! 💥 집중 케어 실패! 공주님한테 물렸어요!"
                },
                zones = new NormalizedZone[]
                {
                    new NormalizedZone(PetZoneType.Chin,      0.32f, 0.22f, 0.36f, 0.08f),
                    new NormalizedZone(PetZoneType.Head,      0.26f, 0.11f, 0.48f, 0.13f),
                    new NormalizedZone(PetZoneType.FrontPaws, 0.26f, 0.31f, 0.48f, 0.13f),
                    new NormalizedZone(PetZoneType.Belly,     0.22f, 0.43f, 0.56f, 0.28f),
                    new NormalizedZone(PetZoneType.HindPaws,  0.12f, 0.70f, 0.72f, 0.14f),
                    new NormalizedZone(PetZoneType.Tail,      0.42f, 0.68f, 0.54f, 0.28f),
                }
            }
        };

        public static PetZoneType HitTestZone(CatBreedProfile cat, float normX, float normY)
        {
            if (cat == null || cat.zones == null) return PetZoneType.None;
            Vector2 pt = new Vector2(normX, normY);
            for (int i = 0; i < cat.zones.Length; i++)
            {
                if (cat.zones[i].rect.Contains(pt))
                {
                    return cat.zones[i].zoneType;
                }
            }
            return PetZoneType.None;
        }
    }
}
