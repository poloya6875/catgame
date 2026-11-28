#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace CatGame.EditorTools
{
    public class CatArtImportProcessor : AssetPostprocessor
    {
        private void OnPreprocessTexture()
        {
            if (!assetPath.Contains("Assets/Resources/Art/")) return;
            var importer = (TextureImporter)assetImporter;
            importer.npotScale = TextureImporterNPOTScale.None;
            importer.mipmapEnabled = false;
            importer.alphaIsTransparency = assetPath.EndsWith(".png");
            importer.maxTextureSize = 2048;
            importer.textureCompression = TextureImporterCompression.CompressedHQ;
        }
    }

    public static class CatGameEditorBuilder
    {
        [MenuItem("까미 고양이 게임/1. 에디터에서 바로 플레이 ▶")]
        public static void PlayInEditor()
        {
            EditorApplication.isPlaying = true;
        }

        [MenuItem("까미 고양이 게임/2. Android APK 바로 빌드하기 (Builds 폴더)")]
        public static void BuildAndroidApk()
        {
            PlayerSettings.companyName = "SwleeStudio";
            PlayerSettings.productName = "까미와 고양이 쓰다듬기";
            PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android, "com.swlee.kkamicatcare");
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.Portrait;

            Texture2D icon = Resources.Load<Texture2D>("Art/app_icon");
            if (icon != null)
            {
                PlayerSettings.SetIcons(UnityEditor.Build.NamedBuildTarget.Unknown, new Texture2D[] { icon }, IconKind.Any);
            }

            string buildDir = Path.Combine(Directory.GetParent(Application.dataPath).FullName, "Builds");
            Directory.CreateDirectory(buildDir);
            string apkPath = Path.Combine(buildDir, "KkamiCatCare_Unity6.apk");

            string[] scenes = new string[] { "Assets/Scenes/SampleScene.unity" };
            var opts = new BuildPlayerOptions
            {
                scenes = scenes,
                locationPathName = apkPath,
                target = BuildTarget.Android,
                options = BuildOptions.None
            };

            BuildReport report = BuildPipeline.BuildPlayer(opts);
            if (report.summary.result == BuildResult.Succeeded)
            {
                Debug.Log("APK 빌드 완료: " + apkPath);
                EditorUtility.RevealInFinder(apkPath);
            }
            else
            {
                Debug.LogError("APK 빌드 실패: " + report.summary.result);
            }
        }
    }
}
#endif
