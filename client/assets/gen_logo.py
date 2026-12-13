from pathlib import Path
from PIL import Image, ImageDraw

OUTPUT_DIR = Path(__file__).resolve().parent
SCALE = 4


def cubic(p0, p1, p2, p3, steps=32):
    points = []
    for i in range(steps):
        t = i / steps
        u = 1 - t
        points.append((
            u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0],
            u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]
        ))
    return points


def pin_points():
    segments = [
        ((100, 34), (65, 34), (38, 60), (38, 94)),
        ((38, 94), (38, 128), (72, 151), (91, 169)),
        ((91, 169), (96, 174), (104, 174), (109, 169)),
        ((109, 169), (128, 151), (162, 128), (162, 94)),
        ((162, 94), (162, 60), (135, 34), (100, 34))
    ]
    return [point for segment in segments for point in cubic(*segment)]


def make_logo(size):
    s = size * SCALE
    ratio = s / 200
    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))

    gradient = Image.new('RGBA', (s, s))
    pixels = gradient.load()
    for y in range(s):
        for x in range(s):
            t = (x / s * 0.35 + y / s * 0.65)
            pixels[x, y] = (
                round(99 - 32 * t),
                round(102 - 46 * t),
                round(241 - 39 * t),
                255
            )
    mask = Image.new('L', (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=round(44 * ratio), fill=255)
    img.paste(gradient, (0, 0), mask)

    d = ImageDraw.Draw(img)
    d.polygon([(round(x * ratio), round(y * ratio)) for x, y in pin_points()], fill='#ffffff')

    parcel = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    pd = ImageDraw.Draw(parcel)

    def polygon(points, color):
        pd.polygon([(round(x * ratio), round(y * ratio)) for x, y in points], fill=color)

    polygon([(58, 82), (100, 58), (142, 82), (100, 106)], '#818cf8')
    polygon([(58, 82), (100, 106), (100, 144), (58, 120)], '#4f46e5')
    polygon([(100, 106), (142, 82), (142, 120), (100, 144)], '#3730a3')
    polygon([(94, 61), (100, 58), (106, 61), (106, 103), (100, 106), (94, 103)], '#c7d2fe')
    img.alpha_composite(parcel)

    return img.resize((size, size), Image.Resampling.LANCZOS)


for size in [144, 96, 72, 48]:
    output = OUTPUT_DIR / f'logo-{size}x{size}.png'
    make_logo(size).save(output)
    print(output.name)

make_logo(144).save(OUTPUT_DIR / 'logo.png')
print('logo.png')
