"""Slice a magenta-chroma sprite sheet into trimmed transparent sprites.

Keys out magenta (#FF00FF-ish), removes magenta spill on edges, splits sprites
by empty columns, and saves them left-to-right with the given names.

Usage: python3 -I tools/extract_sheet.py <sheet.webp> <out_dir> name1 name2 ...
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def key(a):
    """Background = magenta-close pixels connected to the sheet edge (so purple
    crystals inside sprites survive). Spill is cleaned only on edge pixels."""
    f = a.astype(float)
    bgc = np.median(np.concatenate([f[:8].reshape(-1, 3), f[-8:].reshape(-1, 3)]), axis=0)
    d = np.sqrt(((f - bgc) ** 2).sum(-1))
    near = d < 110
    lab, _ = ndi.label(near)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, edge[edge > 0])
    # enclosed holes (e.g. between arm and body) that are clearly pure backdrop
    pure = (d < 60) & ~bg
    plab, n = ndi.label(pure)
    if n:
        sz = ndi.sum(pure, plab, range(1, n + 1))
        bg |= ndi.binary_dilation(np.isin(plab, np.nonzero(sz > 150)[0] + 1), iterations=2) & near
    solid = ndi.binary_opening(~bg, iterations=1)
    alpha = ndi.gaussian_filter(solid.astype(float), 0.8)
    alpha = np.where(solid, np.maximum(alpha, 0.5), alpha)
    alpha = np.clip((alpha - 0.1) / 0.8, 0, 1)
    rim = solid & ~ndi.binary_erosion(solid, iterations=3)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    spill = np.clip(np.minimum(r, b) - g, 0, None) * rim
    r2 = np.clip(r - spill * 0.6, 0, 255); b2 = np.clip(b - spill * 0.6, 0, 255)
    out = np.dstack([r2, g, b2, alpha * 255]).astype(np.uint8)
    return out, solid


def main(sheet, out, names):
    os.makedirs(out, exist_ok=True)
    a = np.array(Image.open(sheet).convert("RGB"))
    rgba, mask = key(a)
    lab, n = ndi.label(ndi.binary_dilation(mask, iterations=3))
    objs = ndi.find_objects(lab)
    sizes = ndi.sum(mask, lab, range(1, n + 1))
    big = sorted([(o, i + 1) for i, (o, s) in enumerate(zip(objs, sizes)) if s > 5000],
                 key=lambda t: t[0][1].start)
    assert len(big) == len(names), f"found {len(big)} sprites, expected {len(names)}"
    for name, (sl, li) in zip(names, big):
        sub = rgba[sl].copy()
        sub[..., 3] = np.where(lab[sl] == li, sub[..., 3], 0)  # drop neighbours' bits
        img = Image.fromarray(sub, "RGBA")
        img = img.crop(img.getbbox())
        img.save(os.path.join(out, f"{name}@3x.webp"), quality=92)
        print(name, img.size)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
