"""Extract figure-only guardian sprites from the approved *-shield.webp images.

Removes green surround, pale stone tile and gold shield (border + fill) by
flood-filling from the image edge through background-coloured pixels, stopping
at the figure's dark ink outline. Enclosed background pockets (e.g. between bow
and body) are removed too. Edges are eroded and feathered to kill gold fringe.

Usage: python3 -I tools/extract_guardians.py <src_dir> <out_dir>
"""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

NAMES = ["archer", "ember-mage", "frost-sprite", "stone-golem", "storm-pixie"]
# Hand-checked shield-border slivers trapped against the figure (y0, y1, x0, x1, source px)
ERASE = {"ember-mage": [(200, 360, 120, 205)]}


def bg_palette(a):
    h, w, _ = a.shape
    # green surround: sample the outer ring
    ring = np.concatenate([a[:40].reshape(-1, 3), a[-40:].reshape(-1, 3),
                           a[:, :40].reshape(-1, 3), a[:, -40:].reshape(-1, 3)])
    pal = list(ring[:: max(1, len(ring) // 400)])
    # tile grey, shield border yellow, shield fill orange: generic anchors
    # stone tile: sample this image's tile band (inside the green, outside the shield)
    for y, x in [(110, 150), (150, 110), (110, 870), (150, 910), (900, 110), (900, 910), (500, 100), (500, 920)]:
        pal.append(a[y - 3:y + 4, x - 3:x + 4].reshape(-1, 3).mean(0))
    # shield border (colour varies per image)
    border = a[197:204, 147:154].reshape(-1, 3).mean(0)
    pal.append(border)
    gold = [(254, 224, 61), (253, 240, 120), (241, 176, 57), (235, 160, 52), (245, 195, 60), (226, 150, 45)]
    pal += [np.array(c) for c in gold]
    pocket = [(241, 176, 57), (235, 160, 52), (226, 150, 45), (254, 224, 61), tuple(border)]
    return np.array(pal, dtype=float), np.array(pocket, dtype=float)


def min_dist(a, pal):
    flat = a.reshape(-1, 3).astype(float)
    best = np.full(len(flat), 1e9)
    for c in pal:
        d = np.sqrt(((flat - c) ** 2).sum(1))
        np.minimum(best, d, out=best)
    return best.reshape(a.shape[:2])


def extract(path, name=""):
    a = np.array(Image.open(path).convert("RGB"))
    lum = a @ np.array([0.299, 0.587, 0.114])
    pal, gold = bg_palette(a)
    d = min_dist(a, pal)
    dg = min_dist(a, gold)
    passable = (d < 38) & (lum > 75)
    seed = np.zeros_like(passable)
    seed[0, :] = seed[-1, :] = seed[:, 0] = seed[:, -1] = True
    lab, _ = ndi.label(passable)
    edge_labels = np.unique(lab[seed & passable])
    bg = np.isin(lab, edge_labels[edge_labels > 0])
    # enclosed pockets that are strongly background-coloured and sizeable
    strong = (dg < 22) & ~bg
    plab, n = ndi.label(strong)
    if n:
        sizes = ndi.sum(strong, plab, range(1, n + 1))
        big = np.isin(plab, np.nonzero(sizes > 3000)[0] + 1)
        bg |= big
    fg = ~bg
    fg = ndi.binary_opening(fg, iterations=2)
    # keep the largest component + anything sizeable (orb, bow)
    flab, n = ndi.label(fg)
    sizes = ndi.sum(fg, flab, range(1, n + 1))
    keep = []
    for i, sl in enumerate(ndi.find_objects(flab)):
        hgt, wid = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if sizes[i] > 1500 and min(hgt, wid) > 60 and sizes[i] / (hgt * wid) > 0.15 and max(hgt, wid) / min(hgt, wid) < 5:
            keep.append(i + 1)
    fg = np.isin(flab, keep)
    fg = ndi.binary_fill_holes(fg) & (fg | (dg >= 22))
    for y0, y1, x0, x1 in ERASE.get(name, []):
        fg[y0:y1, x0:x1] = False
    fg = ndi.binary_erosion(fg, iterations=2)
    flab, n = ndi.label(fg)
    if n:
        sizes = ndi.sum(fg, flab, range(1, n + 1))
        keep = [i + 1 for i, sl in enumerate(ndi.find_objects(flab))
                if sizes[i] > 0.04 * sizes.max()
                and (sl[1].stop - sl[1].start) / max(1, sl[0].stop - sl[0].start) < 5]
        fg = np.isin(flab, keep)
    alpha = ndi.gaussian_filter(fg.astype(float), 1.0)
    alpha = np.clip((alpha - 0.15) / 0.7, 0, 1)
    rgba = np.dstack([a, (alpha * 255).astype(np.uint8)])
    img = Image.fromarray(rgba, "RGBA")
    box = Image.fromarray(((alpha > 0.04) * 255).astype(np.uint8)).getbbox()
    return img.crop(box)


def main(src, out):
    os.makedirs(out, exist_ok=True)
    tiles = []
    for n in NAMES:
        img = extract(os.path.join(src, f"{n}-shield.webp"), n)
        img.save(os.path.join(out, f"{n}-figure@3x.webp"), lossless=False, quality=92)
        tiles.append(img)
    # QA contact sheet: checker + every rank colour
    ranks = ["#F7BA4C", "#B8E62E", "#3ECF4E", "#35B6FF", "#9B4DFF", "#FF4FA3", "#FFD97A"]
    cell = 220
    sheet = Image.new("RGBA", (cell * (len(ranks) + 1), cell * len(tiles)), "white")
    for r, img in enumerate(tiles):
        t = img.copy(); t.thumbnail((cell - 20, cell - 20))
        for c in range(len(ranks) + 1):
            x, y = c * cell, r * cell
            if c == 0:
                for i in range(0, cell, 20):
                    for j in range(0, cell, 20):
                        if (i // 20 + j // 20) % 2:
                            sheet.paste((200, 200, 200, 255), (x + i, y + j, x + i + 20, y + j + 20))
            else:
                sheet.paste(ranks[c - 1], (x, y, x + cell, y + cell))
            sheet.alpha_composite(t, (x + (cell - t.width) // 2, y + (cell - t.height) // 2))
    qa = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "qa")
    os.makedirs(qa, exist_ok=True)
    sheet.convert("RGB").save(os.path.join(qa, "guardians-contact-sheet.png"))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
