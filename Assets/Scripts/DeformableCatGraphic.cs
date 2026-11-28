using UnityEngine;
using UnityEngine.UI;

namespace CatGame
{
    /// <summary>
    /// 2.5D subdivided UI mesh graphic that animates realistic feline belly breathing,
    /// finger-rubbing soft skin/fur squish, head leaning, tense watching, and rapid bite lunges.
    /// </summary>
    [RequireComponent(typeof(CanvasRenderer))]
    public class DeformableCatGraphic : MaskableGraphic
    {
        private const int GridX = 22;
        private const int GridY = 34;

        private Texture _texture;
        public override Texture mainTexture => _texture != null ? _texture : s_WhiteTexture;

        public void SetTexture(Texture tex)
        {
            if (_texture == tex) return;
            _texture = tex;
            SetVerticesDirty();
            SetMaterialDirty();
        }

        // Shared animation state pushed from CatStageView each frame
        [HideInInspector] public float BreathPhase;
        [HideInInspector] public float BreathAmp = 0.012f;
        [HideInInspector] public bool IsTouching;
        [HideInInspector] public Vector2 TouchUv = new Vector2(0.5f, 0.5f); // [0..1] bottom-up UV
        [HideInInspector] public Vector2 TouchDragOffsetUv;                 // smoothed drag pull
        [HideInInspector] public float RipplePhase;
        [HideInInspector] public float RippleStrength;
        [HideInInspector] public Vector2 HeadTiltUv;
        [HideInInspector] public float WatchZoom01;
        [HideInInspector] public float BiteLunge01;
        [HideInInspector] public Vector2 BiteTargetUv = new Vector2(0.5f, 0.45f);

        protected override void OnPopulateMesh(VertexHelper vh)
        {
            vh.Clear();
            Rect r = GetPixelAdjustedRect();
            if (r.width <= 1f || r.height <= 1f) return;

            // Cover-aspect UV crop so 768x1376 portrait never stretches regardless of phone aspect ratio
            float texAspect = 768f / 1376f;
            float rectAspect = r.width / r.height;
            float uMin = 0f, uMax = 1f, vMin = 0f, vMax = 1f;
            if (rectAspect > texAspect)
            {
                float visH = texAspect / rectAspect;
                vMin = (1f - visH) * 0.5f;
                vMax = 1f - vMin;
            }
            else
            {
                float visW = rectAspect / texAspect;
                uMin = (1f - visW) * 0.5f;
                uMax = 1f - uMin;
            }

            Color32 col32 = color;
            float breath = Mathf.Sin(BreathPhase);

            for (int iy = 0; iy <= GridY; iy++)
            {
                float ny = (float)iy / GridY; // 0 = bottom, 1 = top
                for (int ix = 0; ix <= GridX; ix++)
                {
                    float nx = (float)ix / GridX; // 0 = left, 1 = right

                    // Anchor outer border vertices (0 or 1) so edges never tear away from screen bounds!
                    float edgePinX = Mathf.Sin(nx * Mathf.PI);
                    float edgePinY = Mathf.Sin(ny * Mathf.PI);
                    float edgePin = Mathf.Clamp01(edgePinX * edgePinY * 1.6f);

                    float dx = 0f;
                    float dy = 0f;

                    // 1. Organic belly breathing expansion around UV (0.50, 0.43) [middle chubby belly]
                    float bx = (nx - 0.50f) / 0.28f;
                    float by = (ny - 0.43f) / 0.22f;
                    float bellyDist2 = bx * bx + by * by;
                    if (bellyDist2 < 2.5f)
                    {
                        float bw = Mathf.Exp(-1.35f * bellyDist2) * BreathAmp * breath;
                        dx += (nx - 0.50f) * bw * 1.35f;
                        dy += (ny - 0.41f) * bw * 1.10f + bw * 0.18f;
                    }

                    // 2. Subtle head sway / ear micro-life around UV (0.50, 0.74)
                    float hx = (nx - 0.50f) / 0.30f;
                    float hy = (ny - 0.74f) / 0.22f;
                    float headDist2 = hx * hx + hy * hy;
                    if (headDist2 < 2.6f)
                    {
                        float hw = Mathf.Exp(-1.2f * headDist2);
                        dx += HeadTiltUv.x * hw;
                        dy += HeadTiltUv.y * hw;

                        // Watch mode subtle forward lean (bossy intense stare!)
                        if (WatchZoom01 > 0.001f)
                        {
                            dx += (nx - 0.50f) * 0.042f * WatchZoom01 * hw;
                            dy += (ny - 0.74f) * 0.042f * WatchZoom01 * hw;
                        }
                    }

                    // 3. Soft-body finger petting squish & ripple!
                    if (RippleStrength > 0.001f)
                    {
                        float tx = (nx - TouchUv.x) / 0.18f;
                        float ty = (ny - TouchUv.y) / 0.14f;
                        float tDist2 = tx * tx + ty * ty;
                        if (tDist2 < 3.2f)
                        {
                            float tw = Mathf.Exp(-1.45f * tDist2) * RippleStrength;
                            float wave = Mathf.Sin(Mathf.Sqrt(tDist2) * 5.2f - RipplePhase) * 0.0045f * tw;
                            dx += TouchDragOffsetUv.x * tw + (nx - TouchUv.x) * wave * 4f;
                            dy += TouchDragOffsetUv.y * tw + (ny - TouchUv.y) * wave * 4f;
                        }
                    }

                    // 4. Rapid feisty bite lunge toward hand!
                    if (BiteLunge01 > 0.001f)
                    {
                        float ux = (nx - 0.50f) / 0.38f;
                        float uy = (ny - 0.68f) / 0.34f;
                        float uDist2 = ux * ux + uy * uy;
                        if (uDist2 < 2.8f)
                        {
                            float lw = Mathf.Exp(-1.05f * uDist2) * BiteLunge01;
                            Vector2 toHand = (BiteTargetUv - new Vector2(0.50f, 0.70f)) * 0.26f;
                            dx += ((nx - 0.50f) * 0.14f + toHand.x) * lw;
                            dy += ((ny - 0.68f) * 0.14f + toHand.y) * lw;
                        }
                    }

                    float finalX = r.xMin + Mathf.Clamp01(nx + dx * edgePin) * r.width;
                    float finalY = r.yMin + Mathf.Clamp01(ny + dy * edgePin) * r.height;
                    float u = Mathf.Lerp(uMin, uMax, nx);
                    float v = Mathf.Lerp(vMin, vMax, ny);

                    vh.AddVert(new Vector3(finalX, finalY, 0f), col32, new Vector2(u, v));
                }
            }

            int stride = GridX + 1;
            for (int iy = 0; iy < GridY; iy++)
            {
                for (int ix = 0; ix < GridX; ix++)
                {
                    int i0 = iy * stride + ix;
                    int i1 = i0 + 1;
                    int i2 = i0 + stride;
                    int i3 = i2 + 1;
                    vh.AddTriangle(i0, i2, i1);
                    vh.AddTriangle(i1, i2, i3);
                }
            }
        }
    }
}
