using UnityEngine;

namespace CatGame
{
    public class AudioDirector : MonoBehaviour
    {
        private AudioSource _bgmSource;
        private AudioSource _purrSource;
        private AudioSource _sfxSource;

        private AudioClip _bgmClip;
        private AudioClip _purrClip;
        private AudioClip _meowHappyClip;
        private AudioClip _trillSelectClip;
        private AudioClip _watchAlertClip;
        private AudioClip _annoyMeowClip;
        private AudioClip _biteChompClip;
        private AudioClip _uiTapClip;

        public bool SoundEnabled { get; private set; } = true;
        private float _basePurrPitch = 1.0f;
        private float _baseMeowPitch = 1.0f;

        public void Initialize()
        {
            _bgmClip = Resources.Load<AudioClip>("Audio/bgm_cozy");
            _purrClip = Resources.Load<AudioClip>("Audio/purr_loop");
            _meowHappyClip = Resources.Load<AudioClip>("Audio/meow_happy");
            _trillSelectClip = Resources.Load<AudioClip>("Audio/trill_select");
            _watchAlertClip = Resources.Load<AudioClip>("Audio/watch_alert");
            _annoyMeowClip = Resources.Load<AudioClip>("Audio/annoy_meow");
            _biteChompClip = Resources.Load<AudioClip>("Audio/bite_chomp");
            _uiTapClip = Resources.Load<AudioClip>("Audio/ui_tap");

            _bgmSource = gameObject.AddComponent<AudioSource>();
            _bgmSource.clip = _bgmClip;
            _bgmSource.loop = true;
            _bgmSource.volume = 0.30f;
            _bgmSource.playOnAwake = false;
            if (_bgmClip != null) _bgmSource.Play();

            _purrSource = gameObject.AddComponent<AudioSource>();
            _purrSource.clip = _purrClip;
            _purrSource.loop = true;
            _purrSource.volume = 0f;
            _purrSource.playOnAwake = false;
            if (_purrClip != null) _purrSource.Play();

            _sfxSource = gameObject.AddComponent<AudioSource>();
            _sfxSource.loop = false;
            _sfxSource.playOnAwake = false;
        }

        public void SetCatVoice(float purrPitch, float meowPitch)
        {
            _basePurrPitch = purrPitch;
            _baseMeowPitch = meowPitch;
        }

        public void SetSoundEnabled(bool enabled)
        {
            SoundEnabled = enabled;
            _bgmSource.mute = !enabled;
            _purrSource.mute = !enabled;
            _sfxSource.mute = !enabled;
        }

        public void UpdatePurr(float purrIntensity01, float dt)
        {
            if (_purrSource == null) return;
            float targetVol = SoundEnabled ? Mathf.Clamp01(purrIntensity01) * 0.92f : 0f;
            _purrSource.volume = Mathf.MoveTowards(_purrSource.volume, targetVol, dt * 2.8f);
            _purrSource.pitch = _basePurrPitch * (0.94f + 0.12f * Mathf.Clamp01(purrIntensity01));
        }

        public void StopPurrImmediate()
        {
            if (_purrSource != null) _purrSource.volume = 0f;
        }

        public void PlayHappyMeow()
        {
            PlayOneShotPitch(_meowHappyClip, _baseMeowPitch * Random.Range(0.96f, 1.05f), 0.78f);
        }

        public void PlaySelectTrill()
        {
            PlayOneShotPitch(_trillSelectClip, _baseMeowPitch, 0.85f);
        }

        public void PlayWatchAlert()
        {
            PlayOneShotPitch(_watchAlertClip, 1.0f, 0.90f);
        }

        public void PlayAnnoyMeow()
        {
            PlayOneShotPitch(_annoyMeowClip, _baseMeowPitch * Random.Range(0.96f, 1.06f), 0.88f);
        }

        public void PlayBiteChomp()
        {
            PlayOneShotPitch(_biteChompClip, _baseMeowPitch, 1.0f);
        }

        public void PlayUiTap()
        {
            PlayOneShotPitch(_uiTapClip, Random.Range(0.96f, 1.05f), 0.65f);
        }

        private void PlayOneShotPitch(AudioClip clip, float pitch, float vol)
        {
            if (!SoundEnabled || clip == null || _sfxSource == null) return;
            _sfxSource.pitch = pitch;
            _sfxSource.PlayOneShot(clip, vol);
        }
    }
}
