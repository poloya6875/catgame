using System;
using UnityEngine;

namespace CatGame
{
    /// <summary>
    /// Provides subtle realistic cat-purr micro-vibrations and crisp bite impacts on Android devices
    /// using android.os.VibrationEffect (API 26+).
    /// </summary>
    public static class AndroidHaptics
    {
        public static bool Enabled = true;
        private static float _nextPurrPulseTime;

#if UNITY_ANDROID && !UNITY_EDITOR
        private static AndroidJavaObject _vibrator;
        private static AndroidJavaClass _vibrationEffectClass;
        private static int _sdkInt = -1;
        private static bool _initialized;

        // Reference Handheld.Vibrate in an unreachable guard so Unity 6 automatically injects
        // <uses-permission android:name="android.permission.VIBRATE" /> into AndroidManifest.xml.
        private static void EnsureManifestPermissionHint()
        {
            if ( Time.time < -99999f )
            {
                Handheld.Vibrate();
            }
        }

        private static void InitIfNeeded()
        {
            if (_initialized) return;
            _initialized = true;
            try
            {
                using (var version = new AndroidJavaClass("android.os.Build$VERSION"))
                {
                    _sdkInt = version.GetStatic<int>("SDK_INT");
                }
                using (var unityPlayer = new AndroidJavaClass("com.unity3d.player.UnityPlayer"))
                using (var activity = unityPlayer.GetStatic<AndroidJavaObject>("currentActivity"))
                {
                    _vibrator = activity.Call<AndroidJavaObject>("getSystemService", "vibrator");
                }
                if (_sdkInt >= 26)
                {
                    _vibrationEffectClass = new AndroidJavaClass("android.os.VibrationEffect");
                }
            }
            catch (Exception e)
            {
                Debug.LogWarning("AndroidHaptics init warning: " + e.Message);
            }
        }
#endif

        public static void TickPurr(float intensity01, float breathSwell01)
        {
            if (!Enabled || intensity01 < 0.08f) return;
            if (Time.unscaledTime < _nextPurrPulseTime) return;

            // 26 Hz feline purr fundamental -> ~38 ms cycle; fire soft micro-pulses every 45ms
            _nextPurrPulseTime = Time.unscaledTime + 0.046f;

#if UNITY_ANDROID && !UNITY_EDITOR
            InitIfNeeded();
            if (_vibrator == null) return;
            try
            {
                int amp = Mathf.Clamp(Mathf.RoundToInt((18f + 48f * intensity01) * (0.55f + 0.45f * breathSwell01)), 12, 85);
                if (_sdkInt >= 26 && _vibrationEffectClass != null)
                {
                    using (var effect = _vibrationEffectClass.CallStatic<AndroidJavaObject>("createOneShot", 26L, amp))
                    {
                        _vibrator.Call("vibrate", effect);
                    }
                }
                else
                {
                    _vibrator.Call("vibrate", 18L);
                }
            }
            catch { }
#endif
        }

        public static void PlayWatchAlert()
        {
            if (!Enabled) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            InitIfNeeded();
            if (_vibrator == null) return;
            try
            {
                if (_sdkInt >= 26 && _vibrationEffectClass != null)
                {
                    long[] timings = new long[] { 0, 45, 65, 60 };
                    int[] amps = new int[] { 0, 120, 0, 165 };
                    using (var effect = _vibrationEffectClass.CallStatic<AndroidJavaObject>("createWaveform", timings, amps, -1))
                    {
                        _vibrator.Call("vibrate", effect);
                    }
                }
                else
                {
                    _vibrator.Call("vibrate", 70L);
                }
            }
            catch { }
#endif
        }

        public static void PlayAnnoyTick()
        {
            if (!Enabled) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            InitIfNeeded();
            if (_vibrator == null) return;
            try
            {
                if (_sdkInt >= 26 && _vibrationEffectClass != null)
                {
                    using (var effect = _vibrationEffectClass.CallStatic<AndroidJavaObject>("createOneShot", 55L, 150))
                    {
                        _vibrator.Call("vibrate", effect);
                    }
                }
                else
                {
                    _vibrator.Call("vibrate", 50L);
                }
            }
            catch { }
#endif
        }

        public static void PlayBiteImpact()
        {
            if (!Enabled) return;
#if UNITY_ANDROID && !UNITY_EDITOR
            InitIfNeeded();
            if (_vibrator == null) return;
            try
            {
                if (_sdkInt >= 26 && _vibrationEffectClass != null)
                {
                    long[] timings = new long[] { 0, 95, 45, 130 };
                    int[] amps = new int[] { 0, 255, 0, 220 };
                    using (var effect = _vibrationEffectClass.CallStatic<AndroidJavaObject>("createWaveform", timings, amps, -1))
                    {
                        _vibrator.Call("vibrate", effect);
                    }
                }
                else
                {
                    _vibrator.Call("vibrate", 220L);
                }
            }
            catch { }
#endif
        }
    }
}
