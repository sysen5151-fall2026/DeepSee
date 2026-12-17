"""Generate the synthetic chest images used by the peer review page of the DeepSee demo.

Same procedural drawing as make_xray_images.py: shapes and noise only, no real radiograph.
Output: 512x512 grayscale PNGs named peer-*.png.

Usage (from the demo folder): python tools/make_peer_xray_images.py assets/xray
Needs numpy, scipy and pillow.
"""
import os
import sys
import tempfile

import numpy as np
from scipy.ndimage import gaussian_filter

OUT = sys.argv[1] if len(sys.argv) > 1 else "assets/xray"
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_real_argv = sys.argv
sys.argv = [_real_argv[0], tempfile.mkdtemp()]   # the base script writes its own three files there
import make_xray_images as m  # noqa: E402

sys.argv = _real_argv


def clear(seed):
    img, torso, lungs, vessels, rng = m.base(seed)
    return m.finish(img, torso, lungs, vessels, rng)


def opacity(seed, cx, cy, rx, ry, lung, strength):
    img, torso, lungs, vessels, rng = m.base(seed)
    blob = m.ellipse_mask(cx, cy, rx, ry, 12)
    tex = np.clip(gaussian_filter(rng.normal(0, 1, (m.H, m.W)), 7) * 4.0 + 0.85, 0.35, 1.25)
    mask = m.poly_mask(lung, 4)

    def mark(a):
        return a + blob * tex * mask * strength
    return m.finish(img, torso, lungs, vessels, rng, marks=(mark,))


IMAGES = {
    # left lower zone (viewer's right), clear consolidation
    "peer-left-lower": lambda: opacity(41, 380, 340, 44, 50, m.LEFT_LUNG, 96),
    # right upper zone (viewer's left), fainter opacity that a classifier could miss
    "peer-right-upper": lambda: opacity(53, 166, 176, 46, 40, m.RIGHT_LUNG, 60),
    "peer-clear-a": lambda: clear(67),
    "peer-clear-b": lambda: clear(79),
}

for name, fn in IMAGES.items():
    fn().save(f"{OUT}/{name}.png", optimize=True)
print("ok")
