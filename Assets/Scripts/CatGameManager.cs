using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace CatGame
{
    public enum CatMoodState
    {
        Idle,
        Happy,
        Watching,
        Biting
    }

    public class CatGameManager : MonoBehaviour
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        private static void AutoBootstrap()
        {
            if (FindAnyObjectByType<CatGameManager>() != null) return;
            var go = new GameObject("CatGameManager");
            DontDestroyOnLoad(go);
            go.AddComponent<CatGameManager>();
        }

        private Font _krFont;
        private AudioDirector _audio;
        private Canvas _canvas;
        private RectTransform _rootShakeRect;

        // Screens
        private GameObject _menuScreen;
        private GameObject _playScreen;

        // Play Screen visuals
        private DeformableCatGraphic _catBase;
        private DeformableCatGraphic _catBlend;
        private Image _watchVignette;
        private Image _biteFlash;
        private RectTransform _particleLayer;
        private RectTransform _handRect;
        private Image _handImage;

        // Play HUD
        private Text _catHeaderTitle;
        private Text _moodBadgeText;
        private Image _moodBadgeBg;
        private Image _affectionFill;
        private Text _affectionRankText;
        private GameObject _watchPanel;
        private Image _watchProgressFill;
        private Image _watchTimeFill;
        private Text _watchPromptText;
        private Text _speechText;
        private Text _soundBtnLabel;

        // Cached Resources
        private Sprite _handPetSprite;
        private Sprite _handBittenSprite;
        private Sprite _heartSprite;
        private Sprite _noteSprite;
        private Sprite _angerSprite;

        private readonly Dictionary<string, Texture2D> _texCache = new Dictionary<string, Texture2D>();

        // Gameplay State
        private CatBreedProfile _currentCat;
        private CatMoodState _mood = CatMoodState.Idle;
        private string _displayedExpr = "idle";
        private float _blendAlpha = 1f;

        private bool _isPointerDown;
        private Vector2 _pointerScreenPos;
        private Vector2 _lastPointerScreenPos;
        private Vector2 _smoothedHandPos;
        private float _strokeEnergy;       // 0..1 active rubbing motion on liked zones
        private float _affection = 0.15f;  // 0..1 overall happiness
        private int _butlerLevel = 1;
        private float _annoyance;          // 0..1 builds up if poking tail/hind paws

        // Timers
        private float _breathPhase;
        private float _ripplePhase;
        private Vector2 _dragOffsetUv;
        private Vector2 _headTiltUv;
        private float _watchZoom01;
        private float _biteLunge01;
        private Vector2 _biteTargetUv = new Vector2(0.5f, 0.5f);

        private float _nextWatchTimer = 12f;
        private float _watchRemaining;
        private float _watchCareEarned;    // needs >= 1.0f before _watchRemaining hits 0!
        private float _biteRecoveryTimer;
        private float _nextBlinkTime = 3.5f;
        private float _blinkTimer;
        private float _nextParticleTime;
        private float _nextHappyMeowTime;
        private float _shakeIntensity;

        private struct FloatingVfx
        {
            public RectTransform rt;
            public Image img;
            public Vector2 vel;
            public float life;
            public float maxLife;
        }
        private readonly List<FloatingVfx> _activeVfx = new List<FloatingVfx>();

        private void Awake()
        {
            Application.targetFrameRate = 60;
            Screen.sleepTimeout = SleepTimeout.NeverSleep;

            _krFont = LoadKoreanFont();
            _audio = gameObject.AddComponent<AudioDirector>();
            _audio.Initialize();

            LoadCommonSprites();
            EnsureEventSystem();
            BuildUserInterface();
            ShowMenu();
        }

        private Font LoadKoreanFont()
        {
            string[] candidates = new string[]
            {
                "Malgun Gothic", "맑은 고딕", "Noto Sans CJK KR", "SamsungOneKorean",
                "Apple SD Gothic Neo", "Roboto", "SansSerif", "Arial"
            };
            Font f = Font.CreateDynamicFontFromOSFont(candidates, 34);
            if (f == null)
            {
                f = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            }
            return f;
        }

        private Texture2D GetArtTex(string name)
        {
            if (_texCache.TryGetValue(name, out Texture2D cached) && cached != null)
                return cached;
            Texture2D tex = Resources.Load<Texture2D>("Art/" + name);
            if (tex != null)
            {
                tex.wrapMode = TextureWrapMode.Clamp;
                _texCache[name] = tex;
            }
            return tex;
        }

        private Sprite MakeSprite(string artName)
        {
            Texture2D t = GetArtTex(artName);
            if (t == null) return null;
            return Sprite.Create(t, new Rect(0, 0, t.width, t.height), new Vector2(0.5f, 0.5f), 100f);
        }

        private void LoadCommonSprites()
        {
            _handPetSprite = MakeSprite("hand_pet");
            _handBittenSprite = MakeSprite("hand_bitten");
            _heartSprite = MakeSprite("vfx_heart");
            _noteSprite = MakeSprite("vfx_note");
            _angerSprite = MakeSprite("vfx_anger");
        }

        private void EnsureEventSystem()
        {
            if (FindAnyObjectByType<EventSystem>() != null) return;
            var esGo = new GameObject("EventSystem");
            DontDestroyOnLoad(esGo);
            esGo.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
            esGo.AddComponent<InputSystemUIInputModule>();
#else
            esGo.AddComponent<StandaloneInputModule>();
#endif
        }

        private void BuildUserInterface()
        {
            var canvasGo = new GameObject("CatGameCanvas");
            DontDestroyOnLoad(canvasGo);
            _canvas = canvasGo.AddComponent<Canvas>();
            _canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            _canvas.sortingOrder = 100;

            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080f, 1920f);
            scaler.matchWidthOrHeight = 0.5f;
            canvasGo.AddComponent<GraphicRaycaster>();

            _rootShakeRect = CreateRect("RootContainer", canvasGo.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

            BuildMenuScreen(_rootShakeRect);
            BuildPlayScreen(_rootShakeRect);
        }

        private void BuildMenuScreen(Transform parent)
        {
            _menuScreen = CreateRect("MenuScreen", parent, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject;

            var bgImg = _menuScreen.AddComponent<RawImage>();
            bgImg.texture = GetArtTex("menu_bg");
            bgImg.color = new Color(0.95f, 0.92f, 0.90f, 1f);

            var dim = CreateImage("MenuDim", _menuScreen.transform, new Color(0.12f, 0.09f, 0.08f, 0.48f));
            StretchFull(dim.rectTransform);

            // Header Card
            var header = CreateImage("HeaderCard", _menuScreen.transform, new Color(1f, 0.97f, 0.93f, 0.94f));
            SetTopAnchored(header.rectTransform, -58f, 960f, 225f);

            var title = CreateText("Title", header.transform, "🐾 내 무릎 위 고양이", 56, FontStyle.Bold, new Color(0.24f, 0.16f, 0.12f));
            SetTopAnchored(title.rectTransform, -24f, 900f, 78f);

            var sub = CreateText("Subtitle", header.transform, "무릎 위 고양이를 정성껏 쓰다듬어 주세요!\n주기적으로 쳐다볼 때 한눈팔면 내 손을 앙! 깨물어요", 28, FontStyle.Normal, new Color(0.45f, 0.34f, 0.28f));
            SetTopAnchored(sub.rectTransform, -106f, 900f, 96f);

            // Scroll View for 5 Cat Breed Cards
            var scrollRectGo = CreateRect("CatScroll", _menuScreen.transform, new Vector2(0.5f, 0f), new Vector2(0.5f, 1f), new Vector2(0f, 40f), new Vector2(980f, -320f));
            scrollRectGo.anchoredPosition = new Vector2(0f, -135f);
            scrollRectGo.sizeDelta = new Vector2(980f, -330f);

            var scrollImg = scrollRectGo.gameObject.AddComponent<Image>();
            scrollImg.color = new Color(0, 0, 0, 0.01f);
            var mask = scrollRectGo.gameObject.AddComponent<Mask>();
            mask.showMaskGraphic = false;

            var scroll = scrollRectGo.gameObject.AddComponent<ScrollRect>();
            scroll.horizontal = false;
            scroll.vertical = true;
            scroll.movementType = ScrollRect.MovementType.Elastic;

            var content = CreateRect("Content", scrollRectGo, new Vector2(0.5f, 1f), new Vector2(0.5f, 1f), Vector2.zero, new Vector2(960f, 1520f));
            content.pivot = new Vector2(0.5f, 1f);
            scroll.content = content;

            float yCursor = -12f;
            for (int i = 0; i < CatDatabase.AllCats.Length; i++)
            {
                CatBreedProfile cat = CatDatabase.AllCats[i];
                bool isKkami = cat.id == "kkami";
                Color cardBg = isKkami ? new Color(1f, 0.96f, 0.89f, 0.98f) : new Color(1f, 0.99f, 0.98f, 0.95f);

                var card = CreateImage("Card_" + cat.id, content, cardBg);
                card.rectTransform.anchorMin = new Vector2(0.5f, 1f);
                card.rectTransform.anchorMax = new Vector2(0.5f, 1f);
                card.rectTransform.pivot = new Vector2(0.5f, 1f);
                card.rectTransform.anchoredPosition = new Vector2(0f, yCursor);
                card.rectTransform.sizeDelta = new Vector2(940f, 276f);

                // Accent left bar
                var stripe = CreateImage("AccentStripe", card.transform, cat.accentColor);
                stripe.rectTransform.anchorMin = new Vector2(0f, 0f);
                stripe.rectTransform.anchorMax = new Vector2(0f, 1f);
                stripe.rectTransform.pivot = new Vector2(0f, 0.5f);
                stripe.rectTransform.anchoredPosition = Vector2.zero;
                stripe.rectTransform.sizeDelta = new Vector2(18f, 0f);

                // Avatar Portrait
                var avFrame = CreateImage("AvatarFrame", card.transform, cat.accentColor);
                avFrame.rectTransform.anchorMin = new Vector2(0f, 0.5f);
                avFrame.rectTransform.anchorMax = new Vector2(0f, 0.5f);
                avFrame.rectTransform.anchoredPosition = new Vector2(148f, 0f);
                avFrame.rectTransform.sizeDelta = new Vector2(216f, 216f);

                var avRawGo = CreateRect("AvatarRaw", avFrame.transform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(202f, 202f));
                var avRaw = avRawGo.gameObject.AddComponent<RawImage>();
                avRaw.texture = GetArtTex(cat.id + "_avatar");

                // Badge pill
                var badge = CreateImage("Badge", card.transform, cat.accentColor);
                badge.rectTransform.anchorMin = new Vector2(0f, 1f);
                badge.rectTransform.anchorMax = new Vector2(0f, 1f);
                badge.rectTransform.pivot = new Vector2(0f, 1f);
                badge.rectTransform.anchoredPosition = new Vector2(278f, -24f);
                badge.rectTransform.sizeDelta = new Vector2(230f, 44f);

                var badgeTxt = CreateText("BadgeTxt", badge.transform, cat.badgeText, 22, FontStyle.Bold, Color.white);
                StretchFull(badgeTxt.rectTransform);

                // Name + Breed
                var nameTxt = CreateText("Name", card.transform, cat.displayName + "  <size=25><color=#776258>" + cat.breedLabel + "</color></size>", 40, FontStyle.Bold, new Color(0.20f, 0.14f, 0.11f));
                nameTxt.alignment = TextAnchor.MiddleLeft;
                nameTxt.supportRichText = true;
                nameTxt.rectTransform.anchorMin = new Vector2(0f, 1f);
                nameTxt.rectTransform.anchorMax = new Vector2(1f, 1f);
                nameTxt.rectTransform.pivot = new Vector2(0f, 1f);
                nameTxt.rectTransform.anchoredPosition = new Vector2(278f, -74f);
                nameTxt.rectTransform.sizeDelta = new Vector2(-310f, 54f);

                // Description
                var descTxt = CreateText("Desc", card.transform, cat.shortDesc, 24, FontStyle.Normal, new Color(0.36f, 0.28f, 0.24f));
                descTxt.alignment = TextAnchor.UpperLeft;
                descTxt.rectTransform.anchorMin = new Vector2(0f, 0f);
                descTxt.rectTransform.anchorMax = new Vector2(1f, 1f);
                descTxt.rectTransform.offsetMin = new Vector2(278f, 24f);
                descTxt.rectTransform.offsetMax = new Vector2(-215f, -134f);

                // Select Button
                var btnImg = CreateImage("PlayBtn", card.transform, cat.accentColor);
                btnImg.rectTransform.anchorMin = new Vector2(1f, 0.5f);
                btnImg.rectTransform.anchorMax = new Vector2(1f, 0.5f);
                btnImg.rectTransform.anchoredPosition = new Vector2(-108f, -20f);
                btnImg.rectTransform.sizeDelta = new Vector2(172f, 92f);

                var btnTxt = CreateText("PlayBtnTxt", btnImg.transform, "쓰다듬기\n시작 ▶", 26, FontStyle.Bold, Color.white);
                StretchFull(btnTxt.rectTransform);

                var btn = card.gameObject.AddComponent<Button>();
                btn.targetGraphic = btnImg;
                CatBreedProfile captured = cat;
                btn.onClick.AddListener(() => SelectCatAndStart(captured));

                yCursor -= 296f;
            }
            content.sizeDelta = new Vector2(960f, Mathf.Abs(yCursor) + 40f);
        }

        private void BuildPlayScreen(Transform parent)
        {
            _playScreen = CreateRect("PlayScreen", parent, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero).gameObject;

            // 2.5D Deformable Cat Stage (Base + Smooth Crossfade Overlay)
            var baseGo = CreateRect("CatDeformBase", _playScreen.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            _catBase = baseGo.gameObject.AddComponent<DeformableCatGraphic>();

            var blendGo = CreateRect("CatDeformBlend", _playScreen.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            _catBlend = blendGo.gameObject.AddComponent<DeformableCatGraphic>();
            _catBlend.raycastTarget = false;

            // Attach touch/drag forwarder on _catBase
            var touchRelay = baseGo.gameObject.AddComponent<StagePointerRelay>();
            touchRelay.Init(this);

            // Subtle Watch Mode Red/Amber Edge Vignette
            _watchVignette = CreateImage("WatchVignette", _playScreen.transform, new Color(0.95f, 0.25f, 0.18f, 0f));
            _watchVignette.raycastTarget = false;
            StretchFull(_watchVignette.rectTransform);

            // Particle Layer
            _particleLayer = CreateRect("ParticleLayer", _playScreen.transform, Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

            // Interactive Player Hand (White-sleeved gentle hand!)
            _handRect = CreateRect("PlayerHand", _playScreen.transform, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(0f, -260f), new Vector2(430f, 540f));
            // Pivot near upper fingertips so finger contact matches touch coordinate!
            _handRect.pivot = new Vector2(0.5f, 0.76f);
            _handImage = _handRect.gameObject.AddComponent<Image>();
            _handImage.sprite = _handPetSprite;
            _handImage.raycastTarget = false;

            // Bite Red Impact Flash
            _biteFlash = CreateImage("BiteFlash", _playScreen.transform, new Color(1f, 0.18f, 0.18f, 0f));
            _biteFlash.raycastTarget = false;
            StretchFull(_biteFlash.rectTransform);

            // Top HUD Bar
            var topHud = CreateImage("TopHud", _playScreen.transform, new Color(0.14f, 0.10f, 0.09f, 0.76f));
            SetTopAnchored(topHud.rectTransform, -36f, 1010f, 186f);

            // Back Button
            var backBtnImg = CreateImage("BackBtn", topHud.transform, new Color(1f, 1f, 1f, 0.18f));
            backBtnImg.rectTransform.anchorMin = new Vector2(0f, 1f);
            backBtnImg.rectTransform.anchorMax = new Vector2(0f, 1f);
            backBtnImg.rectTransform.pivot = new Vector2(0f, 1f);
            backBtnImg.rectTransform.anchoredPosition = new Vector2(22f, -20f);
            backBtnImg.rectTransform.sizeDelta = new Vector2(165f, 68f);
            var backTxt = CreateText("BackTxt", backBtnImg.transform, "← 고양이 선택", 24, FontStyle.Bold, Color.white);
            StretchFull(backTxt.rectTransform);
            var backBtn = backBtnImg.gameObject.AddComponent<Button>();
            backBtn.onClick.AddListener(() =>
            {
                _audio.PlayUiTap();
                ShowMenu();
            });

            // Cat Name Title
            _catHeaderTitle = CreateText("CatHeaderTitle", topHud.transform, "까미", 38, FontStyle.Bold, Color.white);
            _catHeaderTitle.rectTransform.anchorMin = new Vector2(0.5f, 1f);
            _catHeaderTitle.rectTransform.anchorMax = new Vector2(0.5f, 1f);
            _catHeaderTitle.rectTransform.pivot = new Vector2(0.5f, 1f);
            _catHeaderTitle.rectTransform.anchoredPosition = new Vector2(-20f, -20f);
            _catHeaderTitle.rectTransform.sizeDelta = new Vector2(420f, 68f);

            // Mood Pill
            _moodBadgeBg = CreateImage("MoodBadge", topHud.transform, new Color(0.32f, 0.75f, 0.48f, 0.95f));
            _moodBadgeBg.rectTransform.anchorMin = new Vector2(1f, 1f);
            _moodBadgeBg.rectTransform.anchorMax = new Vector2(1f, 1f);
            _moodBadgeBg.rectTransform.pivot = new Vector2(1f, 1f);
            _moodBadgeBg.rectTransform.anchoredPosition = new Vector2(-145f, -20f);
            _moodBadgeBg.rectTransform.sizeDelta = new Vector2(220f, 68f);
            _moodBadgeText = CreateText("MoodTxt", _moodBadgeBg.transform, "평온함 😺", 25, FontStyle.Bold, Color.white);
            StretchFull(_moodBadgeText.rectTransform);

            // Sound/Haptic Toggle
            var sndBtnImg = CreateImage("SoundBtn", topHud.transform, new Color(1f, 1f, 1f, 0.18f));
            sndBtnImg.rectTransform.anchorMin = new Vector2(1f, 1f);
            sndBtnImg.rectTransform.anchorMax = new Vector2(1f, 1f);
            sndBtnImg.rectTransform.pivot = new Vector2(1f, 1f);
            sndBtnImg.rectTransform.anchoredPosition = new Vector2(-20f, -20f);
            sndBtnImg.rectTransform.sizeDelta = new Vector2(110f, 68f);
            _soundBtnLabel = CreateText("SoundTxt", sndBtnImg.transform, "🔊진동", 22, FontStyle.Bold, Color.white);
            StretchFull(_soundBtnLabel.rectTransform);
            var sndBtn = sndBtnImg.gameObject.AddComponent<Button>();
            sndBtn.onClick.AddListener(ToggleSoundAndHaptics);

            // Affection / Purr Gauge Bar
            var barBg = CreateImage("AffectionBarBg", topHud.transform, new Color(0f, 0f, 0f, 0.45f));
            barBg.rectTransform.anchorMin = new Vector2(0f, 0f);
            barBg.rectTransform.anchorMax = new Vector2(1f, 0f);
            barBg.rectTransform.pivot = new Vector2(0.5f, 0f);
            barBg.rectTransform.offsetMin = new Vector2(24f, 22f);
            barBg.rectTransform.offsetMax = new Vector2(-24f, 70f);

            _affectionFill = CreateImage("AffectionFill", barBg.transform, new Color(1f, 0.54f, 0.68f, 1f));
            _affectionFill.type = Image.Type.Filled;
            _affectionFill.fillMethod = Image.FillMethod.Horizontal;
            _affectionFill.fillAmount = 0.2f;
            StretchFull(_affectionFill.rectTransform);

            _affectionRankText = CreateText("AffectionTxt", barBg.transform, "💕 골골송 행복도 15%  ·  Lv.1 초보 집사", 24, FontStyle.Bold, Color.white);
            StretchFull(_affectionRankText.rectTransform);

            // Watch Alert Panel (placed right above bottom speech bubble so cat's glaring face is 100% unobstructed!)
            var watchImg = CreateImage("WatchAlertPanel", _playScreen.transform, new Color(0.22f, 0.06f, 0.06f, 0.88f));
            watchImg.raycastTarget = false;
            _watchPanel = watchImg.gameObject;
            var watchRt = watchImg.rectTransform;
            watchRt.anchorMin = new Vector2(0.5f, 0f);
            watchRt.anchorMax = new Vector2(0.5f, 0f);
            watchRt.pivot = new Vector2(0.5f, 0f);
            watchRt.anchoredPosition = new Vector2(0f, 190f);
            watchRt.sizeDelta = new Vector2(980f, 158f);

            _watchPromptText = CreateText("WatchPrompt", _watchPanel.transform, "👀 집중 감시 중!! 손을 멈추지 말고 배·턱을 쓰다듬으세요!", 27, FontStyle.Bold, new Color(1f, 0.92f, 0.55f));
            SetTopAnchored(_watchPromptText.rectTransform, -14f, 940f, 64f);

            var careBarBg = CreateImage("CareBarBg", _watchPanel.transform, new Color(0f, 0f, 0f, 0.55f));
            SetTopAnchored(careBarBg.rectTransform, -84f, 920f, 34f);
            _watchProgressFill = CreateImage("CareFill", careBarBg.transform, new Color(0.35f, 0.95f, 0.55f, 1f));
            _watchProgressFill.type = Image.Type.Filled;
            _watchProgressFill.fillMethod = Image.FillMethod.Horizontal;
            StretchFull(_watchProgressFill.rectTransform);
            var careLbl = CreateText("CareLbl", careBarBg.transform, "✨ 집중 쓰다듬기 달성도", 20, FontStyle.Bold, Color.white);
            StretchFull(careLbl.rectTransform);

            var timeBarBg = CreateImage("TimeBarBg", _watchPanel.transform, new Color(0f, 0f, 0f, 0.45f));
            SetTopAnchored(timeBarBg.rectTransform, -126f, 920f, 20f);
            _watchTimeFill = CreateImage("TimeFill", timeBarBg.transform, new Color(1f, 0.35f, 0.30f, 1f));
            _watchTimeFill.type = Image.Type.Filled;
            _watchTimeFill.fillMethod = Image.FillMethod.Horizontal;
            StretchFull(_watchTimeFill.rectTransform);

            // Bottom Speech Bubble + Zone Hint
            var speechCard = CreateImage("SpeechBubble", _playScreen.transform, new Color(0.14f, 0.10f, 0.09f, 0.80f));
            speechCard.raycastTarget = false;
            speechCard.rectTransform.anchorMin = new Vector2(0.5f, 0f);
            speechCard.rectTransform.anchorMax = new Vector2(0.5f, 0f);
            speechCard.rectTransform.pivot = new Vector2(0.5f, 0f);
            speechCard.rectTransform.anchoredPosition = new Vector2(0f, 38f);
            speechCard.rectTransform.sizeDelta = new Vector2(1000f, 138f);

            _speechText = CreateText("SpeechTxt", speechCard.transform, "배와 턱, 머리를 부드럽게 문질러 쓰다듬어 주세요! (꼬리·뒷발 주의!)", 28, FontStyle.Bold, new Color(1f, 0.97f, 0.92f));
            _speechText.raycastTarget = false;
            _speechText.rectTransform.offsetMin = new Vector2(28f, 14f);
            _speechText.rectTransform.offsetMax = new Vector2(-28f, -14f);
        }

        private void ToggleSoundAndHaptics()
        {
            bool next = !_audio.SoundEnabled;
            _audio.SetSoundEnabled(next);
            AndroidHaptics.Enabled = next;
            _soundBtnLabel.text = next ? "🔊진동" : "🔇무음";
        }

        public void ShowMenu()
        {
            _audio.StopPurrImmediate();
            _isPointerDown = false;
            _menuScreen.SetActive(true);
            _playScreen.SetActive(false);
        }

        private void SelectCatAndStart(CatBreedProfile cat)
        {
            _currentCat = cat;
            _audio.SetCatVoice(cat.purrPitch, cat.meowPitch);
            _audio.PlaySelectTrill();

            _menuScreen.SetActive(false);
            _playScreen.SetActive(true);

            _mood = CatMoodState.Idle;
            _displayedExpr = "idle";
            _blendAlpha = 1f;
            _affection = 0.18f;
            _butlerLevel = 1;
            _annoyance = 0f;
            _strokeEnergy = 0f;
            _watchZoom01 = 0f;
            _biteLunge01 = 0f;
            _nextWatchTimer = Random.Range(cat.watchIntervalMin, cat.watchIntervalMax);

            _catBase.SetTexture(GetArtTex(cat.id + "_idle"));
            _catBlend.SetTexture(GetArtTex(cat.id + "_idle"));
            _catBlend.color = new Color(1f, 1f, 1f, 0f);

            _catHeaderTitle.text = cat.displayName;
            _handImage.sprite = _handPetSprite;
            _handImage.color = new Color(1f, 1f, 1f, 0.88f);
            _smoothedHandPos = new Vector2(0f, -340f);
            _handRect.anchoredPosition = _smoothedHandPos;

            _watchPanel.SetActive(false);
            _speechText.text = cat.displayName + "의 말랑한 배·턱·이마를 손가락으로 살살 문질러 주세요! 💕";
            UpdateHudVisuals();
        }

        private void TransitionCatExpression(string exprName)
        {
            if (_currentCat == null || _displayedExpr == exprName) return;
            Texture2D nextTex = GetArtTex(_currentCat.id + "_" + exprName);
            if (nextTex == null) return;

            // Promote current visible state to Base and fade Blend in smoothly
            Texture2D curTex = GetArtTex(_currentCat.id + "_" + _displayedExpr);
            if (curTex != null) _catBase.SetTexture(curTex);
            _catBlend.SetTexture(nextTex);
            _blendAlpha = 0f;
            _displayedExpr = exprName;
        }

        public void OnStagePointerDown(PointerEventData eventData)
        {
            _isPointerDown = true;
            _pointerScreenPos = eventData.position;
            _lastPointerScreenPos = eventData.position;
        }

        public void OnStageDrag(PointerEventData eventData)
        {
            _isPointerDown = true;
            _pointerScreenPos = eventData.position;
        }

        public void OnStagePointerUp(PointerEventData eventData)
        {
            _isPointerDown = false;
        }

        private void Update()
        {
            if (!_playScreen.activeSelf || _currentCat == null) return;

            float dt = Mathf.Min(Time.deltaTime, 0.05f);

            // Crossfade expression blend
            if (_blendAlpha < 1f)
            {
                _blendAlpha = Mathf.MoveTowards(_blendAlpha, 1f, dt * 6.2f);
                _catBlend.color = new Color(1f, 1f, 1f, _blendAlpha);
                if (_blendAlpha >= 1f)
                {
                    _catBase.SetTexture(_catBlend.mainTexture);
                    _catBlend.color = new Color(1f, 1f, 1f, 0f);
                }
            }

            UpdateTouchAndPetting(dt);
            UpdateStateMachine(dt);
            UpdateDeformMeshAndCamera(dt);
            UpdateParticles(dt);
            UpdateHudVisuals();
        }

        private void UpdateTouchAndPetting(float dt)
        {
            RectTransform stageRect = _catBase.rectTransform;
            Vector2 localPt;
            RectTransformUtility.ScreenPointToLocalPointInRectangle(stageRect, _pointerScreenPos, null, out localPt);

            // Hand position smoothing
            if (_mood == CatMoodState.Biting)
            {
                Vector2 recoilPos = new Vector2(_smoothedHandPos.x * 0.6f, -680f);
                _smoothedHandPos = Vector2.Lerp(_smoothedHandPos, recoilPos, dt * 10f);
                _handRect.localRotation = Quaternion.Lerp(_handRect.localRotation, Quaternion.Euler(0, 0, -14f), dt * 12f);
                _handImage.color = new Color(1f, 1f, 1f, 1f);
            }
            else if (_isPointerDown)
            {
                _smoothedHandPos = Vector2.Lerp(_smoothedHandPos, localPt, dt * 22f);
                float tiltZ = Mathf.Clamp((_pointerScreenPos.x - _lastPointerScreenPos.x) * -0.35f, -18f, 18f);
                _handRect.localRotation = Quaternion.Lerp(_handRect.localRotation, Quaternion.Euler(0, 0, tiltZ), dt * 14f);
                _handImage.color = Color.Lerp(_handImage.color, new Color(1f, 1f, 1f, 0.96f), dt * 12f);
            }
            else
            {
                Vector2 restPos = new Vector2(210f, -560f);
                _smoothedHandPos = Vector2.Lerp(_smoothedHandPos, restPos, dt * 5f);
                _handRect.localRotation = Quaternion.Lerp(_handRect.localRotation, Quaternion.Euler(0, 0, 8f), dt * 8f);
                _handImage.color = Color.Lerp(_handImage.color, new Color(1f, 1f, 1f, 0.55f), dt * 6f);
            }
            _handRect.anchoredPosition = _smoothedHandPos;

            // Compute stroke delta & hit zone
            Vector2 screenDelta = _isPointerDown ? (_pointerScreenPos - _lastPointerScreenPos) : Vector2.zero;
            _lastPointerScreenPos = _pointerScreenPos;

            Rect r = stageRect.rect;
            float uvX = Mathf.Clamp01((localPt.x - r.xMin) / Mathf.Max(1f, r.width));
            float uvY = Mathf.Clamp01((localPt.y - r.yMin) / Mathf.Max(1f, r.height)); // 0=bottom, 1=top
            float topDownY = 1f - uvY;

            if (_isPointerDown && _mood != CatMoodState.Biting)
            {
                _catBase.TouchUv = new Vector2(uvX, uvY);
                _catBlend.TouchUv = new Vector2(uvX, uvY);
                _biteTargetUv = new Vector2(uvX, uvY);

                Vector2 deltaUv = new Vector2(screenDelta.x / Mathf.Max(1f, Screen.width), screenDelta.y / Mathf.Max(1f, Screen.height));
                float moveSpeed = deltaUv.magnitude / Mathf.Max(0.001f, dt);

                _dragOffsetUv = Vector2.Lerp(_dragOffsetUv, Vector2.ClampMagnitude(deltaUv * 1.4f, 0.032f), dt * 18f);
                _ripplePhase += dt * (8f + moveSpeed * 12f);

                PetZoneType zone = CatDatabase.HitTestZone(_currentCat, uvX, topDownY);

                if (zone == PetZoneType.HindPaws || zone == PetZoneType.Tail)
                {
                    // Disliked sensitive zone!
                    if (moveSpeed > 0.08f)
                    {
                        _strokeEnergy = Mathf.MoveTowards(_strokeEnergy, 0f, dt * 2.5f);
                        _annoyance += dt * 0.85f;
                        if (Time.time > _nextParticleTime)
                        {
                            _nextParticleTime = Time.time + 0.34f;
                            SpawnVfx(_angerSprite, localPt, new Vector2(Random.Range(-40f, 40f), 140f), 0.75f);
                            _audio.PlayAnnoyMeow();
                            AndroidHaptics.PlayAnnoyTick();
                            _speechText.text = PickRandom(_currentCat.annoyLines);
                        }
                        if (_annoyance >= 1f || _mood == CatMoodState.Watching)
                        {
                            TriggerBite();
                        }
                    }
                }
                else if (zone == PetZoneType.Belly || zone == PetZoneType.Chin || zone == PetZoneType.Head || zone == PetZoneType.FrontPaws)
                {
                    // Liked zone! Must rub smoothly (moveSpeed > 0.06f)
                    float zoneBonus = (zone == PetZoneType.Belly || zone == PetZoneType.Chin) ? 1.25f : 0.95f;
                    if (moveSpeed > 0.05f)
                    {
                        float gain = Mathf.Clamp01(moveSpeed * 1.35f) * zoneBonus;
                        _strokeEnergy = Mathf.MoveTowards(_strokeEnergy, 1f, dt * 2.4f * gain);
                        _affection = Mathf.Clamp01(_affection + dt * 0.055f * zoneBonus);
                        _annoyance = Mathf.MoveTowards(_annoyance, 0f, dt * 0.6f);

                        // Head leans gently toward chin/head scratches
                        if (zone == PetZoneType.Chin || zone == PetZoneType.Head)
                        {
                            Vector2 targetLean = new Vector2((uvX - 0.5f) * 0.025f, (uvY - 0.74f) * 0.018f);
                            _headTiltUv = Vector2.Lerp(_headTiltUv, targetLean, dt * 6f);
                        }

                        // Watch mode focus progress!
                        if (_mood == CatMoodState.Watching)
                        {
                            _watchCareEarned += dt * 0.62f * zoneBonus;
                        }

                        // Spawn hearts & purr notes
                        if (Time.time > _nextParticleTime)
                        {
                            _nextParticleTime = Time.time + 0.24f;
                            Sprite sp = (Random.value < 0.68f) ? _heartSprite : _noteSprite;
                            SpawnVfx(sp, localPt + new Vector2(Random.Range(-35f, 35f), 30f), new Vector2(Random.Range(-55f, 55f), Random.Range(150f, 230f)), 1.05f);
                        }

                        if (_mood == CatMoodState.Happy && Time.time > _nextHappyMeowTime)
                        {
                            _nextHappyMeowTime = Time.time + Random.Range(4.8f, 7.5f);
                            _audio.PlayHappyMeow();
                            _speechText.text = PickRandom(_currentCat.happyLines);
                        }
                    }
                    else
                    {
                        // Holding finger still without rubbing slowly decays stroke energy
                        _strokeEnergy = Mathf.MoveTowards(_strokeEnergy, 0f, dt * 0.85f);
                    }
                }
                else
                {
                    // Rubbing blanket outside cat
                    _strokeEnergy = Mathf.MoveTowards(_strokeEnergy, 0f, dt * 1.4f);
                }
            }
            else
            {
                _dragOffsetUv = Vector2.Lerp(_dragOffsetUv, Vector2.zero, dt * 12f);
                _headTiltUv = Vector2.Lerp(_headTiltUv, Vector2.zero, dt * 4f);
                _strokeEnergy = Mathf.MoveTowards(_strokeEnergy, 0f, dt * 1.35f);
                _annoyance = Mathf.MoveTowards(_annoyance, 0f, dt * 0.25f);
            }

            // Rank calculation
            int newLvl = 1 + Mathf.FloorToInt(_affection * 3.99f);
            if (newLvl > _butlerLevel)
            {
                _butlerLevel = newLvl;
                _audio.PlayHappyMeow();
            }
        }

        private void UpdateStateMachine(float dt)
        {
            if (_mood == CatMoodState.Biting)
            {
                _audio.UpdatePurr(0f, dt);
                _biteRecoveryTimer -= dt;
                _biteLunge01 = Mathf.MoveTowards(_biteLunge01, _biteRecoveryTimer > 1.7f ? 1f : 0f, dt * 8.5f);
                _biteFlash.color = new Color(1f, 0.18f, 0.18f, Mathf.MoveTowards(_biteFlash.color.a, 0f, dt * 1.8f));

                if (_biteRecoveryTimer <= 0f)
                {
                    _mood = CatMoodState.Idle;
                    _handImage.sprite = _handPetSprite;
                    TransitionCatExpression("idle");
                    _nextWatchTimer = Random.Range(_currentCat.watchIntervalMin, _currentCat.watchIntervalMax);
                    _speechText.text = _currentCat.displayName + ": \"흥! 다음부턴 한눈팔지 말고 집중해서 쓰다듬어라냥! 😼\"";
                }
                return;
            }

            if (_mood == CatMoodState.Watching)
            {
                _watchRemaining -= dt;
                _watchZoom01 = Mathf.MoveTowards(_watchZoom01, 1f, dt * 4.5f);
                float pulse = 0.22f + 0.14f * Mathf.Sin(Time.time * 9f);
                _watchVignette.color = new Color(0.95f, 0.28f, 0.18f, pulse);

                _watchProgressFill.fillAmount = Mathf.Clamp01(_watchCareEarned);
                _watchTimeFill.fillAmount = Mathf.Clamp01(_watchRemaining / Mathf.Max(0.1f, _currentCat.watchDuration));

                _audio.UpdatePurr(_strokeEnergy * 0.45f, dt);
                if (_strokeEnergy > 0.2f)
                {
                    AndroidHaptics.TickPurr(_strokeEnergy * 0.5f, 0.6f);
                }

                if (_watchCareEarned >= 1f)
                {
                    // Passed the bossy cat inspection!
                    _mood = CatMoodState.Happy;
                    _watchPanel.SetActive(false);
                    _watchVignette.color = new Color(0.95f, 0.28f, 0.18f, 0f);
                    _affection = Mathf.Clamp01(_affection + 0.12f);
                    _strokeEnergy = 1f;
                    TransitionCatExpression("happy");
                    _audio.PlayHappyMeow();
                    _speechText.text = PickRandom(_currentCat.passLines);
                    _nextWatchTimer = Random.Range(_currentCat.watchIntervalMin, _currentCat.watchIntervalMax);
                }
                else if (_watchRemaining <= 0f)
                {
                    // Failed to focus & pet properly -> CHOMP!!
                    TriggerBite();
                }
                return;
            }

            // Normal Idle <-> Happy states
            _watchZoom01 = Mathf.MoveTowards(_watchZoom01, 0f, dt * 4f);
            _watchVignette.color = new Color(0.95f, 0.28f, 0.18f, 0f);

            // Countdown to next periodic Watch inspection!
            _nextWatchTimer -= dt;
            if (_nextWatchTimer <= 0f)
            {
                EnterWatchMode();
                return;
            }

            if (_strokeEnergy > 0.28f)
            {
                if (_mood != CatMoodState.Happy)
                {
                    _mood = CatMoodState.Happy;
                    TransitionCatExpression("happy");
                    _speechText.text = PickRandom(_currentCat.happyLines);
                    _nextHappyMeowTime = Time.time + 3.2f;
                }
            }
            else if (_strokeEnergy < 0.08f && _mood == CatMoodState.Happy)
            {
                _mood = CatMoodState.Idle;
                TransitionCatExpression("idle");
                _nextBlinkTime = Time.time + Random.Range(2.8f, 5.0f);
            }

            // Natural feline slow-blink when Idle!
            if (_mood == CatMoodState.Idle)
            {
                if (_blinkTimer > 0f)
                {
                    _blinkTimer -= dt;
                    if (_blinkTimer <= 0f) TransitionCatExpression("idle");
                }
                else if (Time.time >= _nextBlinkTime)
                {
                    _blinkTimer = 0.20f;
                    _nextBlinkTime = Time.time + Random.Range(3.6f, 6.4f);
                    TransitionCatExpression("happy");
                }
            }

            // Purr sound & Android micro-vibration haptics!
            float breathSwell = 0.5f + 0.5f * Mathf.Sin(_breathPhase);
            _audio.UpdatePurr(_strokeEnergy, dt);
            AndroidHaptics.TickPurr(_strokeEnergy, breathSwell);
        }

        private void EnterWatchMode()
        {
            _mood = CatMoodState.Watching;
            _watchRemaining = _currentCat.watchDuration;
            _watchCareEarned = 0f;
            _watchPanel.SetActive(true);
            TransitionCatExpression("watch");
            _audio.PlayWatchAlert();
            AndroidHaptics.PlayWatchAlert();
            _speechText.text = PickRandom(_currentCat.watchLines);
        }

        private void TriggerBite()
        {
            _mood = CatMoodState.Biting;
            _watchPanel.SetActive(false);
            _watchVignette.color = new Color(0.95f, 0.28f, 0.18f, 0f);
            _biteRecoveryTimer = 2.35f;
            _biteLunge01 = 1f;
            _shakeIntensity = 28f;
            _strokeEnergy = 0f;
            _annoyance = 0f;
            _affection = Mathf.Max(0f, _affection - 0.10f);

            TransitionCatExpression("bite");
            _handImage.sprite = _handBittenSprite;
            _biteFlash.color = new Color(1f, 0.18f, 0.18f, 0.52f);

            _audio.StopPurrImmediate();
            _audio.PlayBiteChomp();
            AndroidHaptics.PlayBiteImpact();
            _speechText.text = PickRandom(_currentCat.biteLines);

            for (int i = 0; i < 4; i++)
            {
                SpawnVfx(_angerSprite, _smoothedHandPos + new Vector2(Random.Range(-80f, 80f), Random.Range(40f, 140f)),
                    new Vector2(Random.Range(-140f, 140f), Random.Range(140f, 260f)), 0.9f);
            }
        }

        private void UpdateDeformMeshAndCamera(float dt)
        {
            float breathRate = (_mood == CatMoodState.Happy) ? 3.2f : 2.1f;
            _breathPhase += dt * breathRate;
            float breathAmp = (_mood == CatMoodState.Happy) ? 0.019f : (_mood == CatMoodState.Watching ? 0.006f : 0.012f);
            float rippleStr = (_isPointerDown && _mood != CatMoodState.Biting) ? Mathf.Clamp01(0.35f + _strokeEnergy * 0.65f) : 0f;

            SyncDeformLayer(_catBase, breathAmp, rippleStr);
            SyncDeformLayer(_catBlend, breathAmp, rippleStr);

            if (_shakeIntensity > 0.1f)
            {
                _rootShakeRect.anchoredPosition = Random.insideUnitCircle * _shakeIntensity;
                _shakeIntensity = Mathf.MoveTowards(_shakeIntensity, 0f, dt * 65f);
            }
            else
            {
                _rootShakeRect.anchoredPosition = Vector2.zero;
            }
        }

        private void SyncDeformLayer(DeformableCatGraphic g, float breathAmp, float rippleStr)
        {
            g.BreathPhase = _breathPhase;
            g.BreathAmp = breathAmp;
            g.TouchDragOffsetUv = _dragOffsetUv;
            g.RipplePhase = _ripplePhase;
            g.RippleStrength = rippleStr;
            g.HeadTiltUv = _headTiltUv;
            g.WatchZoom01 = _watchZoom01;
            g.BiteLunge01 = _biteLunge01;
            g.BiteTargetUv = _biteTargetUv;
            g.SetVerticesDirty();
        }

        private void SpawnVfx(Sprite sp, Vector2 localPos, Vector2 vel, float duration)
        {
            if (sp == null) return;
            var rt = CreateRect("Vfx", _particleLayer, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), localPos, new Vector2(88f, 88f));
            var img = rt.gameObject.AddComponent<Image>();
            img.sprite = sp;
            img.raycastTarget = false;
            _activeVfx.Add(new FloatingVfx { rt = rt, img = img, vel = vel, life = 0f, maxLife = duration });
        }

        private void UpdateParticles(float dt)
        {
            for (int i = _activeVfx.Count - 1; i >= 0; i--)
            {
                FloatingVfx v = _activeVfx[i];
                v.life += dt;
                if (v.life >= v.maxLife)
                {
                    if (v.rt != null) Destroy(v.rt.gameObject);
                    _activeVfx.RemoveAt(i);
                    continue;
                }
                float t = v.life / v.maxLife;
                v.rt.anchoredPosition += v.vel * dt;
                float sc = (t < 0.2f) ? Mathf.Lerp(0.4f, 1.15f, t / 0.2f) : Mathf.Lerp(1.15f, 0.75f, (t - 0.2f) / 0.8f);
                v.rt.localScale = new Vector3(sc, sc, 1f);
                v.img.color = new Color(1f, 1f, 1f, 1f - Mathf.Pow(t, 1.8f));
                _activeVfx[i] = v;
            }
        }

        private void UpdateHudVisuals()
        {
            _affectionFill.fillAmount = _affection;
            string[] rankNames = { "Lv.1 초보 집사", "Lv.2 따뜻한 무릎", "Lv.3 골골송 장인", "Lv.MAX 최고의 집사!" };
            string rName = rankNames[Mathf.Clamp(_butlerLevel - 1, 0, rankNames.Length - 1)];
            _affectionRankText.text = string.Format("💕 골골송 행복도 {0}%   ·   {1}", Mathf.RoundToInt(_affection * 100f), rName);

            switch (_mood)
            {
                case CatMoodState.Idle:
                    _moodBadgeText.text = "평온함 😺";
                    _moodBadgeBg.color = new Color(0.32f, 0.68f, 0.52f, 0.95f);
                    break;
                case CatMoodState.Happy:
                    _moodBadgeText.text = "골골송 행복 💕";
                    _moodBadgeBg.color = new Color(0.96f, 0.46f, 0.64f, 0.95f);
                    break;
                case CatMoodState.Watching:
                    _moodBadgeText.text = "👀 집중 감시!!";
                    _moodBadgeBg.color = new Color(0.92f, 0.48f, 0.14f, 0.98f);
                    break;
                case CatMoodState.Biting:
                    _moodBadgeText.text = "💥 앙! 깨물림!";
                    _moodBadgeBg.color = new Color(0.90f, 0.20f, 0.22f, 0.98f);
                    break;
            }
        }

        private static string PickRandom(string[] arr)
        {
            if (arr == null || arr.Length == 0) return "";
            return arr[Random.Range(0, arr.Length)];
        }

        // UI Helpers
        private static RectTransform CreateRect(string name, Transform parent, Vector2 anchorMin, Vector2 anchorMax, Vector2 anchoredPos, Vector2 sizeDelta)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = sizeDelta;
            return rt;
        }

        private static Image CreateImage(string name, Transform parent, Color col)
        {
            var rt = CreateRect(name, parent, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(100f, 100f));
            var img = rt.gameObject.AddComponent<Image>();
            img.color = col;
            return img;
        }

        private Text CreateText(string name, Transform parent, string content, int fontSize, FontStyle style, Color col)
        {
            var rt = CreateRect(name, parent, new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(200f, 60f));
            var txt = rt.gameObject.AddComponent<Text>();
            txt.font = _krFont;
            txt.text = content;
            txt.fontSize = fontSize;
            txt.fontStyle = style;
            txt.color = col;
            txt.alignment = TextAnchor.MiddleCenter;
            txt.horizontalOverflow = HorizontalWrapMode.Wrap;
            txt.verticalOverflow = VerticalWrapMode.Overflow;
            return txt;
        }

        private static void StretchFull(RectTransform rt)
        {
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.offsetMin = Vector2.zero;
            rt.offsetMax = Vector2.zero;
        }

        private static void SetTopAnchored(RectTransform rt, float topY, float width, float height)
        {
            rt.anchorMin = new Vector2(0.5f, 1f);
            rt.anchorMax = new Vector2(0.5f, 1f);
            rt.pivot = new Vector2(0.5f, 1f);
            rt.anchoredPosition = new Vector2(0f, topY);
            rt.sizeDelta = new Vector2(width, height);
        }
    }

    public class StagePointerRelay : MonoBehaviour, IPointerDownHandler, IDragHandler, IPointerUpHandler
    {
        private CatGameManager _mgr;
        public void Init(CatGameManager mgr) { _mgr = mgr; }
        public void OnPointerDown(PointerEventData eventData) { if (_mgr != null) _mgr.OnStagePointerDown(eventData); }
        public void OnDrag(PointerEventData eventData) { if (_mgr != null) _mgr.OnStageDrag(eventData); }
        public void OnPointerUp(PointerEventData eventData) { if (_mgr != null) _mgr.OnStagePointerUp(eventData); }
    }
}
