"""Builds data/inter-*.ttf: Inter (OFL 1.1), only the Latin and Cyrillic letters and the marks needed in the picture with icons.
Run: python -I scripts/build-font.py <temporary folder> (needs fonttools, the server does not)."""
import sys
from pathlib import Path
from fontTools.merge import Merger
from fontTools.subset import Subsetter, Options
from fontTools.ttLib import TTFont

sys.stdout.reconfigure(encoding="utf-8")
root = Path(__file__).resolve().parent.parent
src = root / "node_modules/@fontsource/inter/files"
tmp = Path(sys.argv[1])
tmp.mkdir(parents=True, exist_ok=True)
keep = [*range(0x20, 0x7F), *range(0x410, 0x450), 0x401, 0x451, 0xAB, 0xBB, 0xB7, 0x2013, 0x2014, 0x2026, 0xD7]
for weight, style in ((400, "Regular"), (600, "SemiBold")):
    parts = []
    for part in ("latin", "cyrillic"):
        font = TTFont(src / f"inter-{part}-{weight}-normal.woff")
        font.flavor = None
        path = tmp / f"{part}-{weight}.ttf"
        font.save(path)
        parts.append(str(path))
    font = Merger().merge(parts)
    options = Options()
    options.layout_features = ["kern"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = Subsetter(options)
    subsetter.populate(unicodes=keep)
    subsetter.subset(font)
    # One family name for both weights, or else font-weight does not pick the right file for the picture.
    names = font["name"]
    for name_id in (16, 17, 21, 22, 25):
        names.removeNames(nameID=name_id)
    for name_id, value in ((1, "Inter"), (2, style), (4, f"Inter {style}"), (6, f"Inter-{style}")):
        names.removeNames(nameID=name_id)
        names.setName(value, name_id, 3, 1, 0x409)
    out = root / f"data/inter-{weight}.ttf"
    font.save(out)
    cmap = font.getBestCmap()
    print(out.name, out.stat().st_size, names.getDebugName(1), font["OS/2"].usWeightClass, "missing:", [chr(c) for c in keep if c not in cmap])
