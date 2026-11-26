"""Draw the Accel Biz launcher icon and splash screen into the Android project, at every size Android needs.
Red (#E40000) background, white type. Run from mobile/: python scripts/make_icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RES = Path(__file__).resolve().parent.parent / "android" / "app" / "src" / "main" / "res"
RED, WHITE = (228, 0, 0, 255), (255, 255, 255, 255)
BOLD, REG = "C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf"


def font(path, size):
    return ImageFont.truetype(path, size)


def centred(draw, cx, y, text, f, fill):
    w = draw.textlength(text, font=f)
    draw.text((cx - w / 2, y), text, font=f, fill=fill)


def mark(size, pad=0.0, round_=False, bg=True):
    """The icon mark: a bold 'a' over a small 'BIZ', on red."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if bg:
        if round_:
            d.ellipse([0, 0, size - 1, size - 1], fill=RED)
        else:
            d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.18), fill=RED)
    inner = size * (1 - 2 * pad)
    fa, fb = font(BOLD, int(inner * 0.62)), font(BOLD, int(inner * 0.17))
    cx = size / 2
    top = size * pad + inner * 0.08
    centred(d, cx, top, "a", fa, WHITE)
    centred(d, cx, top + inner * 0.62, "BIZ", fb, WHITE)
    return img


def save(img, rel):
    p = RES / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    img.save(p)


# launcher icons (legacy square and round) and adaptive-icon foreground
for dens, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
    save(mark(px), f"mipmap-{dens}/ic_launcher.png")
    save(mark(px, round_=True), f"mipmap-{dens}/ic_launcher_round.png")
    fg = int(px * 108 / 48)
    save(mark(fg, pad=0.22, bg=False), f"mipmap-{dens}/ic_launcher_foreground.png")
(RES / "values" / "ic_launcher_background.xml").write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#E40000</color>\n</resources>\n',
    encoding="utf-8")

# splash screens: replace every splash.png at its own size
count = 0
for p in RES.rglob("splash.png"):
    w, h = Image.open(p).size
    img = Image.new("RGBA", (w, h), RED)
    d = ImageDraw.Draw(img)
    s = min(w, h)
    f1, f2, f3 = font(BOLD, int(s * 0.11)), font(REG, int(s * 0.11)), font(REG, int(s * 0.04))
    word1, word2 = "accel ", "Biz"
    tw = d.textlength(word1, font=f1) + d.textlength(word2, font=f2)
    x0, y0 = (w - tw) / 2, h / 2 - s * 0.09
    d.text((x0, y0), word1, font=f1, fill=WHITE)
    d.text((x0 + d.textlength(word1, font=f1), y0), word2, font=f2, fill=WHITE)
    centred(d, w / 2, y0 + s * 0.15, "business connectivity in about 10 minutes", f3, WHITE)
    img.save(p)
    count += 1
print("icons written; splash images replaced:", count)
