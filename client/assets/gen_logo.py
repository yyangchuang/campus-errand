from PIL import Image, ImageDraw
import math, shutil

def make_logo(size):
    s = size
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # 圆角方形底：靛蓝渐变
    r = int(s * 0.22)
    for y in range(s):
        for x in range(s):
            inside = True
            corners = [
                (r, r, 0, 0), (s - r - 1, r, s - r, 0),
                (r, s - r - 1, 0, s - r), (s - r - 1, s - r - 1, s - r, s - r)
            ]
            for cx, cy, ox, oy in corners:
                if ox <= x < ox + r and oy <= y < oy + r:
                    if math.sqrt((cx - x) ** 2 + (cy - y) ** 2) > r:
                        inside = False
                        break
            if not inside:
                continue
            t = x / s * 0.35 + y / s * 0.65
            gr = int(99 - (99 - 67) * t)
            gg = int(102 - (102 - 56) * t)
            gb = int(241 - (241 - 202) * t)
            d.point((x, y), (gr, gg, gb, 255))

    white = (255, 255, 255, 255)
    dark = (67, 56, 202, 255)  # 深靛蓝，比底色深

    # --- 包裹盒子：实心白色圆角矩形 ---
    box_left = int(s * 0.24)
    box_top = int(s * 0.30)
    box_right = int(s * 0.62)
    box_bot = int(s * 0.70)
    box_r = int(s * 0.06)

    # 圆角矩形 = 矩形 + 4角圆 + 4边
    d.rectangle([box_left + box_r, box_top, box_right - box_r, box_bot], fill=white)
    d.rectangle([box_left, box_top + box_r, box_right, box_bot - box_r], fill=white)
    d.ellipse([box_left, box_top, box_left + 2 * box_r, box_top + 2 * box_r], fill=white)
    d.ellipse([box_right - 2 * box_r, box_top, box_right, box_top + 2 * box_r], fill=white)
    d.ellipse([box_left, box_bot - 2 * box_r, box_left + 2 * box_r, box_bot], fill=white)
    d.ellipse([box_right - 2 * box_r, box_bot - 2 * box_r, box_right, box_bot], fill=white)

    # --- 十字绑带：深靛蓝 ---
    sw = max(3, int(s * 0.05))
    mid_x = (box_left + box_right) // 2
    mid_y = (box_top + box_bot) // 2
    # 竖带（在包裹上）
    d.rectangle([mid_x - sw // 2, box_top, mid_x + sw // 2 + 1, box_bot], fill=dark)
    # 横带（在包裹上）
    d.rectangle([box_left, mid_y - sw // 2, box_right, mid_y + sw // 2 + 1], fill=dark)

    # --- 右侧速度线 ---
    sp = max(3, int(s * 0.04))
    gap_start = box_right + int(s * 0.06)
    for i, y_ratio in enumerate([0.40, 0.52, 0.64]):
        y = int(s * y_ratio)
        length = int(s * (0.18 if i == 0 else 0.14 if i == 1 else 0.16))
        d.rectangle([gap_start, y - sp // 2, gap_start + length, y + sp // 2 + 1], fill=white)

    return img


for size in [144, 96, 72, 48]:
    img = make_logo(size)
    path = f'assets/logo-{size}x{size}.png'
    img.save(path)
    print(f'✅ {path}')

shutil.copy('assets/logo-144x144.png', 'assets/logo.png')
print('✅ assets/logo.png')
