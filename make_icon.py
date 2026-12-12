import math
from PIL import Image, ImageDraw

SIZE = 256


def rounded_rect_mask(size, radius):
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return mask


def make_icon():
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))

    grad = Image.new("RGB", (SIZE, SIZE))
    top = (255, 196, 60)
    bottom = (255, 120, 30)
    px = grad.load()
    for y in range(SIZE):
        t = y / (SIZE - 1)
        r = int(top[0] + (bottom[0] - top[0]) * t)
        g = int(top[1] + (bottom[1] - top[1]) * t)
        b = int(top[2] + (bottom[2] - top[2]) * t)
        for x in range(SIZE):
            px[x, y] = (r, g, b)

    mask = rounded_rect_mask(SIZE, 48)
    img.paste(grad, (0, 0), mask)

    draw = ImageDraw.Draw(img)

    box = Image.new("RGBA", (SIZE * 2, SIZE * 2), (0, 0, 0, 0))
    bd = ImageDraw.Draw(box)

    dark = (60, 35, 15, 255)
    lid_col = (240, 210, 170, 255)
    side_col = (220, 180, 130, 255)

    cx, cy = SIZE, int(SIZE * 1.05)
    w = 240
    h = 60

    bd.polygon(
        [(cx - w // 2, cy), (cx + w // 2, cy),
         (cx + int(w * 0.38), cy - h), (cx - int(w * 0.38), cy - h)],
        fill=side_col, outline=dark)
    bd.line([(cx - w // 2, cy), (cx + w // 2, cy), (cx + int(w * 0.38), cy - h),
             (cx - int(w * 0.38), cy - h), (cx - w // 2, cy)], fill=dark, width=10)

    lid_top = [(cx - int(w * 0.45), cy - h + 6), (cx + int(w * 0.45), cy - h + 6),
               (cx + int(w * 0.30), cy - h - 70), (cx - int(w * 0.30), cy - h - 70)]
    bd.polygon(lid_top, fill=lid_col)
    bd.line(lid_top + [lid_top[0]], fill=dark, width=10)

    for px_pos in [(cx - 60, cy - h - 35), (cx + 20, cy - h - 45), (cx + 70, cy - h - 15), (cx - 20, cy - h - 8)]:
        bd.ellipse([px_pos[0] - 22, px_pos[1] - 22, px_pos[0] + 22, px_pos[1] + 22],
                   fill=(200, 40, 30, 255), outline=dark, width=6)

    box = box.rotate(-8, resample=Image.BICUBIC, center=(cx, cy))
    img.alpha_composite(box)

    icon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    icon.paste(img, (0, 0), mask)

    sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)]
    icon.save(r"C:\Users\user\Desktop\drunkdelivery\icon.ico", format="ICO", sizes=sizes)


if __name__ == "__main__":
    make_icon()