"""Generate synthetic, schematic chest radiograph style images for the DeepSee demo.

Everything is drawn procedurally from shapes and noise. No real radiograph,
dataset image, or third party asset is used. Output: 512x512 grayscale PNGs.
Not needed to run the demo; kept so the images can be checked and rebuilt.

Usage (from the demo folder): python tools/make_xray_images.py assets/xray
Needs numpy, scipy and pillow.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

W = H = 512
OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/xray"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def poly_mask(points, blur=0):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon(points, fill=255)
    a = np.asarray(im, dtype=np.float32) / 255.0
    return gaussian_filter(a, blur) if blur else a


def ellipse_mask(cx, cy, rx, ry, blur=0):
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    a = np.asarray(im, dtype=np.float32) / 255.0
    return gaussian_filter(a, blur) if blur else a


def lines_layer(segments, width, blur):
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)
    for pts in segments:
        d.line(pts, fill=255, width=width, joint="curve")
    a = np.asarray(im, dtype=np.float32) / 255.0
    return gaussian_filter(a, blur)


RIGHT_LUNG = [(196, 92), (160, 98), (124, 128), (100, 180), (86, 250), (80, 330), (84, 392), (92, 418),
              (130, 400), (175, 386), (214, 384), (232, 372), (236, 300), (232, 220), (224, 150), (214, 108)]
LEFT_LUNG = [(316, 92), (352, 98), (388, 128), (412, 180), (426, 250), (432, 330), (430, 400), (422, 428),
             (392, 414), (356, 404), (336, 398), (330, 340), (300, 290), (288, 220), (290, 150), (298, 108)]


def base(seed):
    rng = np.random.default_rng(seed)
    img = np.full((H, W), 16.0, dtype=np.float32)
    torso = np.maximum(ellipse_mask(256, 330, 236, 300, 10), poly_mask([(200, 0), (312, 0), (322, 80), (190, 80)], 8))
    img += torso * 88
    # brighter abdomen / liver below the diaphragm domes
    abd = poly_mask([(60, 420), (92, 418), (130, 400), (175, 386), (214, 384), (256, 392), (300, 400), (356, 404),
                     (392, 414), (422, 428), (460, 440), (470, 512), (40, 512)], 10)
    img += abd * torso * 40
    lungs = np.maximum(poly_mask(RIGHT_LUNG, 5), poly_mask(LEFT_LUNG, 5))
    img -= lungs * 62
    # ribs: posterior arcs, both sides
    segs = []
    for i in range(10):
        y0 = 96 + i * 31
        for side in (-1, 1):
            pts = []
            for t in np.linspace(0, 1, 40):
                x = 256 + side * (18 + t * 190)
                y = y0 - 18 * np.sin(t * np.pi * 0.9) + t * t * 70
                pts.append((float(x), float(y)))
            segs.append(pts)
    ribs = lines_layer(segs, 9, 1.6)
    edges = ribs - gaussian_filter(ribs, 2.5) * 0.6
    img += np.clip(edges, 0, 1) * torso * 34
    # clavicles
    clav = lines_layer([[(244, 102), (200, 92), (150, 86), (112, 92)], [(268, 102), (312, 92), (362, 86), (400, 92)]], 13, 2.0)
    img += clav * 46
    # spine and mediastinum
    spine = poly_mask([(232, 0), (280, 0), (282, 512), (230, 512)], 6)
    img = img * (1 - spine * 0.55) + spine * 0.55 * 175
    for k in range(16):
        y = 20 + k * 31
        img += ellipse_mask(256, y, 20, 11, 2) * 10
    medi = poly_mask([(226, 90), (290, 90), (296, 240), (220, 240)], 10)
    img = img * (1 - medi * 0.5) + medi * 0.5 * 160
    # heart silhouette, mostly to the patient's left (viewer's right)
    heart = np.maximum(ellipse_mask(296, 330, 86, 70, 7), ellipse_mask(236, 342, 40, 46, 7))
    img = img * (1 - heart * 0.75) + heart * 0.75 * 150
    # hilar shadows and branching vessels inside the lungs
    img += (ellipse_mask(214, 236, 20, 34, 8) + ellipse_mask(300, 230, 18, 32, 8)) * lungs * 26
    vessels = []

    def branch(x, y, ang, length, depth):
        if depth == 0 or length < 8:
            return
        x2, y2 = x + np.cos(ang) * length, y + np.sin(ang) * length
        vessels.append([(x, y), (x2, y2)])
        for da in (-0.45, 0.4):
            branch(x2, y2, ang + da + rng.normal(0, 0.12), length * 0.72, depth - 1)

    for side, hx in ((-1, 212), (1, 300)):
        for a in (-0.9, -0.3, 0.25, 0.8):
            ang = (np.pi if side < 0 else 0) + side * a * -1
            branch(hx, 236, ang + rng.normal(0, 0.1), 46, 5)
    heartm = heart
    return img, torso, lungs * (1 - np.clip(heartm * 1.3, 0, 1)), vessels, rng


def finish(img, torso, lungs, vessels, rng, vessel_mask=None, marks=()):
    v = lines_layer(vessels, 2, 1.5)
    vm = lungs if vessel_mask is None else lungs * vessel_mask
    img += v * vm * 21
    for m in marks:
        img = m(img)
    low = gaussian_filter(rng.normal(0, 1, (H, W)), 12) * 26
    img += low * torso + rng.normal(0, 3.2, (H, W))
    yy, xx = np.mgrid[0:H, 0:W]
    vign = 1 - 0.18 * (((xx - 256) / 256) ** 2 + ((yy - 256) / 256) ** 2)
    img *= vign
    img = np.clip(img, 0, 255)
    img = 255 * (img / 255) ** 0.92
    out = Image.fromarray(img.astype(np.uint8), "L")
    d = ImageDraw.Draw(out)
    d.text((462, 24), "L", fill=235, font=font(30))
    d.text((14, 488), "SYNTHETIC DEMO IMAGE", fill=150, font=font(13))
    return out


def clear():
    img, torso, lungs, vessels, rng = base(11)
    return finish(img, torso, lungs, vessels, rng)


def opacity():
    img, torso, lungs, vessels, rng = base(23)
    blob = ellipse_mask(146, 336, 64, 50, 12)
    tex = np.clip(gaussian_filter(rng.normal(0, 1, (H, W)), 7) * 4.0 + 0.85, 0.35, 1.25)
    rl = poly_mask(RIGHT_LUNG, 4)

    def mark(a):
        return a + blob * tex * rl * 92
    return finish(img, torso, lungs, vessels, rng, marks=(mark,))


def pneumothorax():
    img, torso, lungs, vessels, rng = base(37)
    # pleural edge inside the left lung (viewer's right), upper and lateral
    edge = [(318, 104), (344, 118), (366, 146), (380, 190), (386, 240), (388, 290), (392, 330)]
    region = poly_mask([(316, 92), (352, 98), (388, 128), (412, 180), (426, 250), (432, 330), (392, 330)] + edge[::-1][1:], 2)
    keep = 1 - np.clip(gaussian_filter(region, 3) * 2.0, 0, 1)
    line = lines_layer([edge], 2, 0.7)

    def mark(a):
        a = a - region * 24
        return a + line * 70
    return finish(img, torso, lungs, vessels, rng, vessel_mask=keep, marks=(mark,))


for name, fn in (("cxr-clear", clear), ("cxr-opacity", opacity), ("cxr-pneumothorax", pneumothorax)):
    fn().save(f"{OUT}/{name}.png", optimize=True)
print("ok")
