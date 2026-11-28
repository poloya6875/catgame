# 🎬 Google Flow (Veo 3) 실사 고양이 영상 적용 가이드

현재 게임은 모든 장면(거실 · 공놀이 · 츄르 · 달려오기 · 무릎 위 5종 표정)이 **제미나이 Pro 초실사 렌더링 + 2.5D 라이브 모션**으로 동작합니다.

만약 인스타그램 릴스처럼 **진짜 60fps 실사 동영상(Veo 3 / Kling 등)** 으로 한 단계 더 업그레이드하고 싶으시면, **코드 수정 없이** 아래 방법대로 `.mp4` 파일만 넣으시면 게임이 자동으로 인식해 재생합니다!

---

## 1. 영상 넣는 방법 (30초 완료)
1. Google Flow(https://labs.google/fx/tools/flow) 또는 Veo 3에서 **Image-to-Video(이미지로 영상 만들기)** 를 선택합니다.
2. 이 프로젝트의 `web/art/lap/` 또는 `web/art/room/` 폴더에 있는 까미 실사 이미지를 시작 이미지로 올리고, 아래 전용 프롬프트로 **4~5초 짧은 영상(`.mp4`)** 을 생성합니다.
3. 다운받은 `.mp4` 파일을 **`c:\agy\catgame\web\art\video\`** 폴더에 넣습니다.
4. `c:\agy\catgame\web\art\video\manifest.json` 파일을 열어 파일명을 등록합니다:
```json
{
  "videos": {
    "kkami_room_sit": "kkami_room_sit.mp4",
    "kkami_room_churu": "kkami_room_churu.mp4",
    "kkami_lap_happy": "kkami_lap_happy.mp4",
    "kkami_lap_bite": "kkami_lap_bite.mp4"
  }
}
```
5. `git push` 하시면 웹(https://poloya6875.github.io/catgame/)에 즉시 실사 영상으로 반영됩니다!

---

## 2. 까미 전용 Veo 3 Image-to-Video 추천 프롬프트

| 등록 키 | 시작 이미지 (`web/art/...`) | Veo 3 추천 프롬프트 (복사해서 사용) |
| :--- | :--- | :--- |
| `kkami_room_sit` | `room/kkami_room_sit.jpg` | `Natural smartphone video. The tortoiseshell Sphynx cat sits calmly on the sunlit living room rug, blinking slowly, twitching its ears, gently swaying its tail, looking curiously up at the camera. Soft warm daylight, steady camera, seamless loop.` |
| `kkami_room_ball` | `room/kkami_room_ball.jpg` | `Natural smartphone video. The tortoiseshell Sphynx cat playfully bats the pink knitted yarn ball on the cream rug with its front paw, watching it roll with excited green eyes. Warm indoor sunlight, steady camera.` |
| `kkami_room_churu` | `room/kkami_room_churu.jpg` | `Cute close-up smartphone video. The tortoiseshell Sphynx cat happily licks the creamy treat paste from the pink Churu tube with its little pink tongue, squinting its green eyes in bliss. Natural indoor lighting.` |
| `kkami_lap_happy` | `lap/kkami_happy.jpg` | `Top-down POV smartphone video. The tortoiseshell Sphynx cat lies belly-up on the white quilted blanket, breathing deeply and purring blissfully with closed eyes, gently kneading its curled front paws in the air. Steady camera.` |
| `kkami_lap_watch` | `lap/kkami_watch.jpg` | `Top-down POV smartphone video. The tortoiseshell Sphynx cat lying belly-up suddenly opens its green eyes wide and stares intently straight into the camera with a bossy demanding expression, twitching its ears and flicking its tail tip.` |
| `kkami_lap_bite` | `lap/kkami_bite.jpg` | `Top-down POV smartphone video. The feisty tortoiseshell Sphynx cat lying belly-up flattens its ears back, opens its mouth showing cute little fangs, and playfully lunges its front paws up toward the camera as if nipping a hand. Fast cute reaction.` |
