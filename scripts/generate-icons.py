"""Generate PWA icons (book + star motif) for Hamyar Dabestani."""
import math
from PIL import Image, ImageDraw

BASE = 512
INDIGO = (79, 70, 229, 255)
INDIGO_DARK = (67, 56, 202, 255)
WHITE = (255, 255, 255, 255)
AMBER = (245, 158, 11, 255)


def draw_icon(canvas: Image.Image) -> None:
    d = ImageDraw.Draw(canvas)
    s = BASE / 512.0

    # Background
    d.rounded_rectangle([0, 0, BASE - 1, BASE - 1], radius=int(90 * s), fill=INDIGO)

    # Open book (two pages)
    left_page = [(128 * s, 210 * s), (250 * s, 172 * s), (250 * s, 388 * s), (128 * s, 426 * s)]
    right_page = [(384 * s, 210 * s), (262 * s, 172 * s), (262 * s, 388 * s), (384 * s, 426 * s)]
    d.polygon(left_page, fill=WHITE)
    d.polygon(right_page, fill=WHITE)
    # Spine shading
    d.line([(256 * s, 172 * s), (256 * s, 388 * s)], fill=INDIGO_DARK, width=int(10 * s))
    # Text lines on pages
    for i in range(3):
        y = 246 * s + i * 40 * s
        d.line([(160 * s, y), (222 * s, y - 6 * s)], fill=INDIGO_DARK, width=int(8 * s))
        d.line([(290 * s, y - 6 * s), (352 * s, y)], fill=INDIGO_DARK, width=int(8 * s))

    # Star above the book
    star = []
    cx, cy, r1, r2 = 256 * s, 108 * s, 44 * s, 18 * s
    for i in range(10):
        r = r1 if i % 2 == 0 else r2
        a = -math.pi / 2 + i * math.pi / 5
        star.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    d.polygon(star, fill=AMBER)


def main() -> None:
    canvas = Image.new("RGBA", (BASE, BASE), (0, 0, 0, 0))
    draw_icon(canvas)

    canvas.resize((512, 512), Image.LANCZOS).save("public/icons/icon-512.png")
    canvas.resize((192, 192), Image.LANCZOS).save("public/icons/icon-192.png")

    # Maskable variant: content pulled into the 80% safe zone, full-bleed square
    maskable = Image.new("RGBA", (BASE, BASE), INDIGO)
    inner = canvas.crop((52, 52, BASE - 52, BASE - 52)).resize((BASE, BASE), Image.LANCZOS)
    maskable.alpha_composite(inner)
    maskable.save("public/icons/icon-maskable-512.png")
    print("icons generated")


if __name__ == "__main__":
    main()
