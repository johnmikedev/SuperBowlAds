"""Builds docs/Night.js, everything the page in docs/ draws, straight from Data/ and Outputs/.

    pip install fonttools brotli uharfbuzz skia-pathops
    python Code/MakePage.py

Every star and brand gets white or yellow paint in proportion to its extra readers. Paint means the real area of the
letters, so a long name isn't bigger than a short one with the same readers. The names keep the order their ads ran in,
row by row from kick-off, and the script looks for the arrangement that lets them be as big as possible.

Outputs/Cover.png is the page itself, opened with #cover at 1600 by 1000 (CoverTall.png at 1000 by 1250).
"""
import csv
import json
from functools import lru_cache
from io import BytesIO
from itertools import combinations
from math import sqrt
from pathlib import Path

import pathops
import uharfbuzz as hb
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent


def rows(name):
    with open(ROOT / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def number(text):
    return None if text in ("", None) else (float(text) if "." in text else int(text))


# ---------- what the files say ----------
results = rows("Data/Results.csv")
pairs = {r["Brand"]: r for r in rows("Outputs/07StarOrBrand.csv")}
ads_csv = {r["Brand"]: r for r in rows("Data/Ads.csv")}
night = {}
for r in rows("Data/Night.csv"):
    night.setdefault(r["Brand"], []).append((r["Hour"], int(r["Views"]), float(r["Usual"])))
HOURS = [h for h, _, _ in sorted(night["State Farm"])]

# From Data/Fields.md: a rise that night with another cause than the ad.
OTHER_CAUSE = {
    "Levi's": "The game was played at Levi's Stadium and the page was read all day, so this rise isn't only the ad's.",
    "Claude": "Its page had already jumped before the game, when a new model came out.",
    "OpenAI Codex": "Its page had already jumped before the game, when a new app came out.",
}


def clock_hour(brand):
    """Which of the 13 hours the ad's first spot fell in."""
    return next(i for i, h in enumerate(HOURS) if h[11:13] == ads_csv[brand]["TimeNewYork"][:2])


def hours(name):
    """Views and the usual for the 13 hours from 2 pm to 3 am in New York."""
    seen = sorted(night.get(name, []))
    return {"views": [v for _, v, _ in seen], "usual": [round(u, 1) for _, _, u in seen]} if seen else {}


star_rows = rows("Data/StarResults.csv")


def until(star):
    """A star in two ads counts for the second one from that ad's hour on."""
    later = [clock_hour(s["Brand"]) for s in star_rows if s["Star"] == star["Star"] and s["AdTime"] > star["AdTime"]]
    return min(later, default=len(HOURS))


ads = []
for r in results:
    if r["Kind"] != "brand":
        continue
    brand = r["Brand"]
    faces = [s for s in star_rows if s["Brand"] == brand]
    ad = {
        "brand": brand, "company": r["Company"], "sold": r["Sold"], "quarter": r["Quarter"],
        "time": r["TimeNewYork"][:5], "utc": ads_csv[brand]["TimeUtc"].replace(" ", "T") + "Z",
        "seconds": int(r["Seconds"]), "spots": int(r["Spots"]), "millions": float(r["EstimatedMillions"]),
        "extra": number(r["NightExtra"]), "times": number(r["NightTimesUsual"]), "clear": r["ClearLift"] == "true",
        "each": number(r["DollarsPerExtraNight"]), **hours(brand),
        "from": clock_hour(brand),
        "stars": [{"name": s["Star"], "extra": int(s["Extra"]), "until": until(s), **hours(s["Star"])} for s in faces if s["Extra"] != ""],
        "atGame": [{"name": s["Star"], "why": s["AlsoAtTheGame"]} for s in faces if s["AlsoAtTheGame"]],
    }
    if brand in OTHER_CAUSE:
        ad["cause"] = OTHER_CAUSE[brand]
    if ads_csv[brand]["Decision"]:
        ad["about"] = ads_csv[brand]["Decision"]
    ad["pair"] = bool(brand in pairs and pairs[brand]["BrandExtra"] != "")
    ads.append(ad)

# The bright part of every chart has to add up to the number in the files.
for a in ads:
    for who, last in [(a, len(HOURS)), *[(s, s["until"]) for s in a["stars"]]]:
        if who.get("extra") is not None:
            gained = sum(v - u for v, u in zip(who["views"][a["from"]:last], who["usual"][a["from"]:last]))
            assert abs(gained - who["extra"]) <= 1.5, (a["brand"], who.get("name"), gained, who["extra"])

one = pairs["State Farm"]
films = [{"name": r["Brand"], "extra": int(r["NightExtra"])} for r in results if r["Kind"] == "film"]
totals = {
    "stars": int(one["AllStarsExtra"]), "brands": int(one["AllBrandsExtra"]), "pairs": sum(a["pair"] for a in ads),
    "allBrands": sum(a["extra"] for a in ads if a["extra"] is not None),
    "measured": sum(a["extra"] is not None for a in ads), "advertisers": len(ads),
    "millionsFor30": float(results[2]["EstimatedMillions"]) / (int(results[2]["Seconds"]) / 30),
}
assert sum(s["extra"] for a in ads if a["pair"] for s in a["stars"]) - totals["stars"] in range(-40, 41)
assert abs(sum(a["extra"] for a in ads if a["pair"]) - totals["brands"]) <= 20

# ---------- the letters ----------
font = TTFont(ROOT / "docs/Fonts/AnybodyBlack.woff2")
glyphset, UPM, CAP = font.getGlyphSet(), font["head"].unitsPerEm, font["OS/2"].sCapHeight
plain = BytesIO()
font.flavor = None
font.save(plain)
shaper = hb.Font(hb.Face(plain.getvalue()))
used = {}


@lru_cache(None)
def outline(glyph):
    """The letter with its overlaps removed, and how much paint it takes."""
    path = pathops.Path()
    glyphset[glyph].draw(path.getPen(glyphSet=glyphset))
    path.simplify(fix_winding=True, keep_starting_points=False)
    area, svg = AreaPen(), SVGPathPen(None, ntos=lambda v: str(round(v)))
    path.draw(area)
    path.draw(svg)
    used[glyph] = svg.getCommands()
    return abs(area.value), path.bounds if used[glyph] else (0, 0, 0, 0)


@lru_cache(None)
def word(text):
    """Letters and their places at font size 1, with the real left and right edges of the ink."""
    buffer = hb.Buffer()
    buffer.add_str(text.replace("'", "’").upper())
    buffer.guess_segment_properties()
    hb.shape(shaper, buffer, {"kern": True, "case": True})
    x, ink, letters, left, right, top = 0, 0, [], None, 0, CAP
    for info, pos in zip(buffer.glyph_infos, buffer.glyph_positions):
        glyph = font.getGlyphName(info.codepoint)
        area, box = outline(glyph)
        if used[glyph]:
            letters.append([glyph, x + pos.x_offset])
            left = x + box[0] if left is None else left
            right, top = x + box[2], max(top, box[3])
            ink += area
        x += pos.x_advance
    letters = [[g, round(px - left)] for g, px in letters]
    return {"letters": letters, "width": (right - left) / UPM, "ink": ink / UPM**2, "top": top / UPM}


CAPS = CAP / UPM


def size(name, readers, scale):
    """Font size that gives the name `scale` units of paint for each reader."""
    return sqrt(max(readers, 0) * scale / word(name)["ink"])


# ---------- the arrangement ----------
def lines_of(n):
    """Every way to break n names, biggest first, into lines."""
    if n == 0:
        yield []
    for k in range(n):
        for cuts in combinations(range(1, n), k):
            yield [range(a, b) for a, b in zip((0, *cuts), (*cuts, n))]


def blocks(ad, scale, gap, label=0):
    """The ways one ad's names can stand together: the brand on the line at the left, the stars after and above it.

    `label` keeps grass free above them, for the one brand that's written out at reading size.
    """
    painted = [s for s in sorted(ad["stars"], key=lambda s: -s["extra"]) if s["extra"] > 0]
    stars = [(s["name"], size(s["name"], s["extra"], scale)) for s in painted]
    brand = (ad["brand"], size(ad["brand"], ad["extra"], scale))
    lead = word(brand[0])["width"] * brand[1] + max(gap * .55, brand[1] * .3) if brand[1] else 0
    out = []
    for lines in lines_of(len(stars)):
        put, y, wide = [], 0, 0
        for i, line in enumerate(lines):
            x, tall = lead, 0
            for j in line:
                name, fs = stars[j]
                put.append((name, x, y, fs, "star"))
                x += word(name)["width"] * fs + max(gap * .7, fs * .24)
                tall = max(tall, word(name)["top"] * fs)
            x -= max(gap * .7, stars[line[-1]][1] * .24)
            wide = max(wide, x)
            y += tall + max(gap * .42, stars[line[0]][1] * .11)
        if lines:
            y -= max(gap * .42, stars[lines[-1][0]][1] * .11)
        if brand[1]:
            put.append((brand[0], 0, 0, brand[1], "brand"))
            wide, y = max(wide, word(brand[0])["width"] * brand[1]), max(y, word(brand[0])["top"] * brand[1])
        out.append((wide, y + label, put))
    keep = []
    for b in sorted(out, key=lambda b: (b[0], b[1])):
        if not keep or b[1] < keep[-1][1] - 1e-9:
            keep.append(b)
    return keep


def arrange(shown, width, scale, gap, longest, label, points=18):
    """Rows of ads in running order with the least height, for names at `scale`.

    Inside a row the ads can stand beside or on top of each other, and so can groups of them, as long as neighbours in
    time stay neighbours on the grass. For every run of ads it keeps the shapes worth having: (wide, high, how).
    """
    lead = max(shown, key=lambda a: max([s["extra"] for s in a["stars"]], default=0))
    n, forms = len(shown), [blocks(a, scale, gap, label if a is lead else 0) for a in shown]
    beside, above = gap * 1.9, gap * 1.15

    def best_of(made):
        keep = []
        for m in sorted(made, key=lambda m: (m[0], m[1])):
            if m[0] <= width and (not keep or m[1] < keep[-1][1] - 1e-6):
                keep.append(m)
        if len(keep) > points:
            keep = [keep[round(k * (len(keep) - 1) / (points - 1))] for k in range(points)]
        return keep

    shapes = {(i, i + 1): best_of([(w, h, ("ad", i, k)) for k, (w, h, _) in enumerate(forms[i])]) for i in range(n)}
    for span in range(2, longest + 1):
        for i in range(n - span + 1):
            j, made = i + span, []
            for m in range(i + 1, j):
                for p, (w1, h1, _) in enumerate(shapes[i, m]):
                    for q, (w2, h2, _) in enumerate(shapes[m, j]):
                        made.append((w1 + w2 + beside, max(h1, h2), ("beside", (i, m, p), (m, j, q))))
                        made.append((max(w1, w2), h1 + h2 + above, ("above", (i, m, p), (m, j, q))))
            shapes[i, j] = best_of(made)

    plan = {0: (0, None)}
    for j in range(1, n + 1):
        for i in range(max(0, j - longest), j):
            if i in plan and shapes[i, j]:
                k = len(shapes[i, j]) - 1
                total = plan[i][0] + shapes[i, j][k][1] + gap * 1.7
                if j not in plan or total < plan[j][0]:
                    plan[j] = (total, (i, k))
    if n not in plan:
        return None
    out, j = [], n
    while j:
        i, k = plan[j][1]
        out.append((i, j, k))
        j = i
    return plan[n][0], out[::-1], forms, shapes


def layout(width, height, gap, longest, label):
    """The biggest scale that fits, then every name's place. Units: the grass is `width` wide."""
    shown = [a for a in ads if a["pair"]]
    lo, hi = 0.0, width * height / totals["stars"]
    for _ in range(14):
        mid = (lo + hi) / 2
        got = arrange(shown, width, mid, gap, longest, label)
        lo, hi = (mid, hi) if got and got[0] <= height else (lo, mid)
    total, plan, forms, shapes = arrange(shown, width, lo, gap, longest, label)
    names, lines = [], []

    def place(i, j, k, x, y, room, row):
        """Puts a group with its bottom left corner at x, y. Spare width goes between the things standing side by side."""
        w, h, how = shapes[i, j][k]
        if how[0] == "ad":
            for name, px, py, fs, kind in forms[i][how[2]][2]:
                names.append([shown[i]["brand"], name, int(kind == "brand"), round(x + px, 2), round(y - py, 2), round(fs, 3), row])
            return
        (a, m, p), (m, b, q) = how[1:]
        if how[0] == "beside":
            side = []

            def flat(i, j, k):
                kind = shapes[i, j][k][2]
                if kind[0] == "beside":
                    flat(*kind[1])
                    flat(*kind[2])
                else:
                    side.append((i, j, k))
            flat(i, j, k)
            air = (room - sum(shapes[c[0], c[1]][c[2]][0] for c in side)) / (len(side) - 1)
            for c in side:
                place(*c, x, y, shapes[c[0], c[1]][c[2]][0], row)
                x += shapes[c[0], c[1]][c[2]][0] + air
        else:
            place(m, b, q, x, y, room, row)
            place(a, m, p, x, y - shapes[m, b][q][1] - gap * 1.15, room, row)

    spare, y = (height - total) / len(plan), 0
    for row, (i, j, k) in enumerate(plan):
        y += shapes[i, j][k][1] + gap * 1.7 + spare
        lines.append({"y": round(y, 2), "ad": shown[i]["brand"]})
        place(i, j, k, 0, y, width if j - i > 1 else shapes[i, j][k][0], row)
    return {"width": width, "height": height, "paint": lo, "lines": lines, "names": names}


def clock(time):
    """18:46 as 6:46."""
    h, m = time.split(":")
    return f"{(int(h) + 11) % 12 + 1}:{m}"


if __name__ == "__main__":
    # For a width of 1000: the height, the space between things, the most ads in a row and the room for the one label.
    # From a laptop's window to a phone on its end.
    shapes = [layout(1000, *how) for how in (
        (400, 5.5, 7, 0), (440, 5.5, 7, 0), (475, 6, 6, 0), (495, 6, 6, 0), (530, 6, 6, 0), (610, 6.5, 6, 0),
        (800, 9, 6, 26), (900, 10, 6, 34), (1050, 11, 6, 38), (1270, 12, 6, 38), (1550, 12, 5, 38), (1800, 13, 5, 38))]
    for l in shapes:
        top = max(l["names"], key=lambda n: n[5])
        print(l["height"], "rows", len(l["lines"]), "paint per reader", round(l["paint"], 3), top[1], round(word(top[1])["width"] * top[5]), "wide")
    words = {n: word(n) for a in ads for n in [a["brand"], *[s["name"] for s in a["stars"]]]}
    words.update({t: word(t) for t in ["6:30", *[clock(a["time"]) for a in ads]]})
    page = {"totals": totals, "hours": [h[11:13] for h in HOURS], "ads": ads, "films": films, "cap": CAPS, "em": UPM, "glyphs": used,
            "words": {k: [round(v["width"], 4), round(v["ink"], 5), v["letters"]] for k, v in words.items()}, "shapes": shapes}
    text = json.dumps(page, ensure_ascii=False, separators=(",", ":"))
    (ROOT / "docs/Night.js").write_text("// Made by Code/MakePage.py from the files in Data/ and Outputs/.\nconst NIGHT = " + text + ";\n", encoding="utf-8")
    print("docs/Night.js", round(len(text) / 1024), "KB")
