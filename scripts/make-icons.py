"""Generate placeholder PWA icons (navy tile, white V). Replace once Venxr shares logo files."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

NAVY, SKY, WHITE = (5, 5, 69), (131, 194, 248), (255, 255, 255)


def icon(size: int, padding: float) -> Image.Image:
    img = Image.new("RGB", (size, size), NAVY)
    d = ImageDraw.Draw(img)
    s = size * (1 - 2 * padding)
    o = size * padding
    w = s * 0.16
    top, bottom = o + s * 0.22, o + s * 0.78
    left, right, mid = o + s * 0.18, o + s * 0.82, size / 2
    d.line([(left, top), (mid, bottom)], fill=WHITE, width=round(w), joint="curve")
    d.line([(mid, bottom), (right, top)], fill=WHITE, width=round(w), joint="curve")
    r = s * 0.07
    d.ellipse([right - r, top - s * 0.14 - r, right + r, top - s * 0.14 + r], fill=SKY)
    return img


out = Path(sys.argv[1] if len(sys.argv) > 1 else "public/icons")
out.mkdir(parents=True, exist_ok=True)
icon(192, 0.12).save(out / "icon-192.png")
icon(512, 0.12).save(out / "icon-512.png")
icon(512, 0.22).save(out / "icon-maskable-512.png")
icon(180, 0.12).save(out / "apple-touch-icon.png")
# Browser-tab icon (replaces the Next.js default).
icon(64, 0.08).convert("RGBA").save(Path("src/app/favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
