#!/usr/bin/env python3
"""Build launcher and splash bitmaps from existing game art."""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
APPLE = ROOT / "src/game/assets/kitchen/fruit-apple.png"
JUICER = ROOT / "src/game/assets/kitchen/juicer.png"
RES = ROOT / "android/app/src/main/res"
CREAM = (255, 246, 232, 255)

MIPMAP = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
FOREGROUND = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}


def fit(image, box):
    canvas = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    fitted = image.copy()
    fitted.thumbnail((int(box * 0.72), int(box * 0.72)), Image.Resampling.LANCZOS)
    x = (box - fitted.width) // 2
    y = (box - fitted.height) // 2
    canvas.paste(fitted, (x, y), fitted)
    return canvas


def square_icon(apple, size, round_mask=False):
    canvas = Image.new("RGBA", (size, size), CREAM)
    mark = fit(apple, size)
    canvas.alpha_composite(mark)
    if round_mask:
        mask = Image.new("L", (size, size), 0)
        from PIL import ImageDraw

        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
        canvas.putalpha(mask)
    return canvas


def main():
    apple = Image.open(APPLE).convert("RGBA")
    juicer = Image.open(JUICER).convert("RGBA")
    for folder, size in MIPMAP.items():
        dest = RES / folder
        dest.mkdir(parents=True, exist_ok=True)
        square_icon(apple, size).save(dest / "ic_launcher.png")
        square_icon(apple, size, round_mask=True).save(dest / "ic_launcher_round.png")
    for folder, size in FOREGROUND.items():
        dest = RES / folder
        dest.mkdir(parents=True, exist_ok=True)
        fit(apple, size).save(dest / "ic_launcher_foreground.png")

    splash = Image.new("RGBA", (720, 1280), CREAM)
    juicer_fit = juicer.copy()
    juicer_fit.thumbnail((280, 540), Image.Resampling.LANCZOS)
    apple_fit = apple.copy()
    apple_fit.thumbnail((160, 170), Image.Resampling.LANCZOS)
    splash.alpha_composite(juicer_fit, ((720 - juicer_fit.width) // 2, 340))
    splash.alpha_composite(apple_fit, ((720 - apple_fit.width) // 2, 900))
    drawable = RES / "drawable"
    drawable.mkdir(parents=True, exist_ok=True)
    splash.save(drawable / "splash_logo.png")
    print("wrote android launcher and splash art")


if __name__ == "__main__":
    main()
