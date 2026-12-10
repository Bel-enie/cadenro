"""
Builds Cadenro's brand assets from one geometry definition. Outputs are committed; rerun only to change the mark.

  python scripts/brand/build_brand.py <path-to-Geist-latin.woff2>

Needs fontTools + brotli (to outline the wordmark from Geist, OFL) and Pillow (favicon.ico). PNGs are rasterised
by the companion step in docs/brand.md (headless Chrome) because it renders SVG exactly as browsers do.

The mark: a "C" made of three connected segments (demand, preparation, collection) that closes on a dot, the
handover. Hairline radial cuts separate the stages at display sizes; the solid variant is for 24px and below.
"""
import math
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public" / "brand"
APP = ROOT / "src" / "app"

RUST, AMBER, INK, CREAM = "#c8441c", "#f3b628", "#2b1a10", "#fbf5ea"

# --- Mark geometry (48 x 48 grid) ----------------------------------------------------------------------------
C, R_OUT, R_IN, MOUTH, DOT_R = 24.0, 20.0, 11.0, 30.0, 5.0


def _pt(r, deg):
    a = math.radians(deg)
    return C + r * math.cos(a), C + r * math.sin(a)


def _sector(a0, a1):
    p0, p1, p2, p3 = _pt(R_OUT, a0), _pt(R_OUT, a1), _pt(R_IN, a1), _pt(R_IN, a0)
    large = 1 if (a1 - a0) % 360 > 180 else 0
    f = lambda v: f"{v:.3f}".rstrip("0").rstrip(".")
    return (f"M{f(p0[0])} {f(p0[1])}A{f(R_OUT)} {f(R_OUT)} 0 {large} 1 {f(p1[0])} {f(p1[1])}"
            f"L{f(p2[0])} {f(p2[1])}A{f(R_IN)} {f(R_IN)} 0 {large} 0 {f(p3[0])} {f(p3[1])}Z")


def mark_paths(segmented=True):
    """Returns (list of ring path d-strings, dot (cx, cy, r))."""
    if segmented:
        gap, n = 4.0, 3
        seg = (360 - 2 * MOUTH - (n - 1) * gap) / n
        a, rings = MOUTH, []
        for _ in range(n):
            rings.append(_sector(a, a + seg))
            a += seg + gap
    else:
        rings = [_sector(MOUTH + 4, 360 - MOUTH - 4)]
    cx, cy = _pt((R_OUT + R_IN) / 2, 0)
    return rings, (round(cx, 3), round(cy, 3), DOT_R)


def mark_group(ring, dot, segmented=True, ids=False):
    rings, (cx, cy, r) = mark_paths(segmented)
    names = ["demand", "preparation", "collection"]
    parts = []
    for i, d in enumerate(rings):
        idattr = f' id="stage-{names[i]}"' if ids and segmented else ""
        parts.append(f'<path{idattr} d="{d}" fill="{ring}"/>')
    idattr = ' id="handover"' if ids else ""
    parts.append(f'<circle{idattr} cx="{cx}" cy="{cy}" r="{r}" fill="{dot}"/>')
    return "".join(parts)


# --- Wordmark outlines -------------------------------------------------------------------------------------------
def wordmark_path(font_path, text="Cadenro", weight=700, tracking_em=-0.035):
    font = TTFont(font_path)
    if "fvar" in font:
        font = instantiateVariableFont(font, {"wght": weight})
    upm = font["head"].unitsPerEm
    gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font["hmtx"]
    x, d = 0.0, []
    for ch in text:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        d.append(pen.getCommands())
        x += hmtx[g][0] + tracking_em * upm
    width = x - tracking_em * upm
    asc = font["OS/2"].sCapHeight or font["hhea"].ascent
    return " ".join(d), width, asc, upm


def lockup_svg(font_path, ring, dot, ink, title):
    d, width, cap, upm = wordmark_path(font_path)
    # Mark is 48 units tall; cap height of the wordmark is ~46% of the mark, baseline aligned to the ring's lower third.
    scale = (48 * 0.5) / cap
    text_x, baseline = 48 + 12, 24 + (cap * scale) / 2
    total_w = text_x + width * scale
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total_w:.1f} 48" role="img" aria-label="{title}">'
            f"<title>{title}</title>"
            f'<g id="mark">{mark_group(ring, dot, ids=True)}</g>'
            f'<path id="wordmark" transform="translate({text_x} {baseline:.3f}) scale({scale:.5f})" d="{d}" fill="{ink}"/>'
            "</svg>\n")


def mark_svg(ring, dot, segmented=True, title="Cadenro"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="{title}"><title>{title}</title>'
            f"{mark_group(ring, dot, segmented, ids=True)}</svg>\n")


def tile_svg(pad=6.0, radius=11.0):
    """App/favicon tile: rust square, cream solid mark, amber handover dot."""
    s = (48 - 2 * pad) / 48
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="{radius}" fill="{RUST}"/>'
            f'<g transform="translate({pad} {pad}) scale({s:.4f})">{mark_group(CREAM, AMBER, segmented=False)}</g></svg>\n')


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    font = sys.argv[1]
    PUBLIC.mkdir(parents=True, exist_ok=True)
    files = {
        PUBLIC / "cadenro-mark.svg": mark_svg(RUST, AMBER),
        PUBLIC / "cadenro-mark-solid.svg": mark_svg(RUST, AMBER, segmented=False),
        PUBLIC / "cadenro-mark-reversed.svg": mark_svg(CREAM, AMBER),
        PUBLIC / "cadenro-mark-mono.svg": mark_svg(INK, INK),
        PUBLIC / "cadenro-mark-mono-white.svg": mark_svg("#ffffff", "#ffffff"),
        PUBLIC / "cadenro-logo.svg": lockup_svg(font, RUST, AMBER, INK, "Cadenro"),
        PUBLIC / "cadenro-logo-reversed.svg": lockup_svg(font, CREAM, AMBER, CREAM, "Cadenro"),
        PUBLIC / "cadenro-logo-mono.svg": lockup_svg(font, INK, INK, INK, "Cadenro"),
        PUBLIC / "cadenro-app-tile.svg": tile_svg(),
        PUBLIC / "cadenro-app-tile-maskable.svg": tile_svg(pad=11.0, radius=0.0),
        APP / "icon.svg": tile_svg(pad=5.0, radius=10.0),
    }
    for path, svg in files.items():
        path.write_text(svg, encoding="utf-8")
        print("wrote", path.relative_to(ROOT))
    rings, dot = mark_paths(True)
    solid, _ = mark_paths(False)
    print("RINGS", rings)
    print("SOLID", solid)
    print("DOT", dot)


if __name__ == "__main__":
    main()
