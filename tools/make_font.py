"""Jua 글꼴을 쓰는 글자만 뽑아 woff2로 만든다 (오프라인·용량 절약).
사용: python tools/make_font.py <Jua-Regular.ttf> [출력.woff2]
필요: pip install fonttools brotli
글자: KS X 1001 한글 2,350자 + ASCII + 자주 쓰는 문장부호. 범위 밖 글자는 CSS의 대체 글꼴이 맡는다.
"""
import sys
from pathlib import Path

from fontTools import subset


def charset():
    chars = set()
    # KS X 1001 한글: 리드 바이트 0xB0~0xC8, 트레일 0xA1~0xFE (EUC-KR)
    for lead in range(0xB0, 0xC9):
        for trail in range(0xA1, 0xFF):
            try:
                chars.add(bytes([lead, trail]).decode("euc-kr"))
            except UnicodeDecodeError:
                pass
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update("…·~♪♥★☆“”‘’—–()[]{}!?.,:;%+-=/\\")
    return "".join(sorted(chars))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / "web" / "fonts" / "Jua-subset.v1.woff2"
    out.parent.mkdir(parents=True, exist_ok=True)
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.hinting = False
    font = subset.load_font(str(src), options)
    sub = subset.Subsetter(options)
    sub.populate(text=charset())
    sub.subset(font)
    subset.save_font(font, str(out), options)
    print(f"{out} {out.stat().st_size} bytes")


if __name__ == "__main__":
    main()
