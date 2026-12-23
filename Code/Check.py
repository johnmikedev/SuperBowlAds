"""Counts everything again from the raw views, without DuckDB and without looking at the SQL's tables.

    python Code/Check.py

First it recounts every measure of every brand in Data/Results.csv, then every number in README.md.
It prints ok or NO for each line. Needs only the standard library.
"""
import csv
import datetime as dt
import gzip
import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent.parent
DAY, HOUR = dt.timedelta(days=1), dt.timedelta(hours=1)
NIGHT = [dt.datetime(2026, 2, 8, 19) + HOUR * h for h in range(13)]  # UTC, 2 pm to 3 am in New York
AFTERNOON = NIGHT[:4]


def rows(name):
    path = ROOT / name
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8", newline="") as f:
        yield from csv.DictReader(f)


# ---------- the raw counts, added up per name ----------
owner, kind = {}, {}
for r in rows("Data/Titles.csv"):
    owner[r["Title"]], kind[r["Name"]] = r["Name"], r["Kind"]
by_day = defaultdict(int)
for r in rows("Data/RawDaily.csv.gz"):
    by_day[owner[r["Title"]], dt.date.fromisoformat(r["Date"])] += int(r["Views"])
by_hour, site = defaultdict(int), defaultdict(int)
for r in rows("Data/RawNight.csv"):
    hour, views = dt.datetime.fromisoformat(r["HourUtc"]), int(r["Views"])
    if r["Title"] == "All of English Wikipedia":
        site[hour] += views
    else:
        by_hour[owner[r["Title"]], hour] += views
ads = {r["Brand"]: r for r in rows("Data/Ads.csv")}
stars = list(rows("Data/Stars.csv"))
names = lambda k: [n for n in kind if kind[n] == k]


# ---------- the rules, written a second time ----------
def usual(name, hour):
    """The afternoon's level, scaled to how busy the whole site was in the hour."""
    return sum(by_hour[name, h] for h in AFTERNOON) * site[hour] / sum(site[h] for h in AFTERNOON)


def extra(name, first, last=NIGHT[-1]):
    return sum(by_hour[name, h] - usual(name, h) for h in NIGHT if first <= h <= last)


def clock_hour(brand):
    return dt.datetime.fromisoformat(ads[brand]["TimeUtc"]).replace(minute=0)


_normal = {}


def normal(name, day):
    """The middle of the last twelve such weekdays up to 25 January, times the level of the two weeks before the game."""
    if name not in _normal:
        shape = {}
        for weekday in range(7):
            days, d = [], dt.date(2026, 1, 25)
            while len(days) < 12:
                if d.weekday() == weekday:
                    days.append(by_day[name, d])
                d -= DAY
            shape[weekday] = median(days)
        before = [dt.date(2026, 1, 25) + DAY * k for k in range(14)]
        level = median(by_day[name, d] / max(shape[d.weekday()], 1) for d in before)
        _normal[name] = {w: v * level for w, v in shape.items()}
    return _normal[name][day.weekday()]


def extra_days(name, days):
    first = dt.date(2026, 2, 9)
    total = sum(by_day[name, first + DAY * k] - normal(name, first + DAY * k) for k in range(days))
    if name in ads and clock_hour(name) < NIGHT[5]:  # the ad ran before 7 pm, which Wikimedia counts as the day before
        total += extra(name, clock_hour(name), NIGHT[4])
    return total


def middle_day(name, first, last):
    return median(by_day[name, first + DAY * k] for k in range((last - first).days + 1))


def december(name):
    return middle_day(name, dt.date(2026, 12, 1), dt.date(2026, 12, 21)) / middle_day(name, dt.date(2025, 12, 1), dt.date(2025, 12, 21))


def price(brand):
    return int(ads[brand]["Seconds"]) / 30 * 8e6


def left_after_an_hour(name):
    first = clock_hour(name)
    peak_hour = max((h for h in (first, first + HOUR)), key=lambda h: by_hour[name, h] - usual(name, h))
    peak = by_hour[name, peak_hour] - usual(name, peak_hour)
    after = [by_hour[name, h] - usual(name, h) for h in NIGHT if h > peak_hour]
    return after[0] / peak, next((i for i, x in enumerate(after, 1) if x <= peak / 2), None)


bad = 0


def line(good, text):
    global bad
    bad += not good
    print("ok" if good else "NO", text)


# ---------- every brand in Data/Results.csv ----------
results = {r["Brand"]: r for r in rows("Data/Results.csv")}
measured = [b for b in results if ads[b]["Counted"] != "not counted"]


def compare(column, recount, brands, slack=0.6):
    """How many brands agree with the saved table. The table is rounded, so half a unit of difference is fine."""
    wrong = []
    for b in brands:
        saved = results[b][column]
        value = recount(b)
        if (saved == "") != (value is None) or (saved != "" and abs(float(saved) - value) > slack):
            wrong.append(b)
    line(not wrong, f"{column}: {len(brands) - len(wrong)} of {len(brands)} brands and films agree" + (f", not {wrong}" if wrong else ""))


first_week = [dt.date(2026, 2, 9) + DAY * k for k in range(7)]
compare("EstimatedMillions", lambda b: price(b) / 1e6, list(results), 0.06)
compare("NormalDay", lambda b: sum(normal(b, d) for d in first_week) / 7, measured)
compare("NightViews", lambda b: sum(by_hour[b, h] for h in NIGHT if h >= clock_hour(b)), measured)
compare("NightExtra", lambda b: extra(b, clock_hour(b)), measured)
compare("WeekExtra", lambda b: extra_days(b, 7), measured)
compare("FourWeekExtra", lambda b: extra_days(b, 28), measured)
clear = [b for b in measured if sum(by_hour[b, h] for h in NIGHT if h >= clock_hour(b)) >= 2 * sum(usual(b, h) for h in NIGHT if h >= clock_hour(b))]
line({b for b in measured if results[b]["ClearLift"] == "true"} == set(clear), f"ClearLift: the same {len(clear)} brands and films")
compare("PercentLeftAfterOneHour", lambda b: 100 * left_after_an_hour(b)[0], clear)
compare("HoursToHalf", lambda b: left_after_an_hour(b)[1], clear, 0)
compare("DecemberPercent", lambda b: 100 * (december(b) - 1), [b for b in measured if results[b]["DecemberPercent"]])

# ---------- the stars ----------
turns = defaultdict(list)
for r in stars:
    if not r["AlsoAtTheGame"]:
        turns[r["Star"]].append((clock_hour(r["Brand"]), r["Brand"]))
star_extra = {}
for star, slots in turns.items():
    slots.sort()
    for i, (first, brand) in enumerate(slots):
        last = slots[i + 1][0] - HOUR if i + 1 < len(slots) else NIGHT[-1]
        star_extra[brand, star] = extra(star, first, last)
per_ad = defaultdict(list)
for (brand, star), value in star_extra.items():
    per_ad[brand].append(value)
compare("TopStarExtra", lambda b: max(per_ad[b]) if b in per_ad else None, list(results))
compare("StarsExtra", lambda b: sum(per_ad[b]) if b in per_ad else None, list(results))

# ---------- every number in the README ----------
readme = (ROOT / "README.md").read_text(encoding="utf-8")


def claim(text, *recount):
    """`text` has to stand in the README, and the recounted figures have to give the same words."""
    good = text in readme and all(str(r) in text for r in recount)
    line(good, f"README: {text!r}" + (f"  recounted {', '.join(map(str, recount))}" if recount else ""))


brands = [b for b in ads if ads[b]["Kind"] == "brand"]
counted = [b for b in brands if ads[b]["Counted"] != "not counted"]
night = {b: extra(b, clock_hour(b)) for b in counted}
with_star = [b for b in counted if b in per_ad]
stars_total = sum(sum(per_ad[b]) for b in with_star)
brands_total = sum(night[b] for b in with_star)
claim("58 brands bought time", len(brands))
claim("$660 million", f"${sum(price(b) for b in brands) / 1e6:.0f} million")
claim("33 of the ads I could measure", len(with_star))
claim("the stars gained 303,000 readers", f"{round(stars_total, -3):,.0f}")
claim("their brands gained 19,000", f"{round(brands_total, -3):,.0f}")
claim("16 to 1", f"{stars_total / brands_total:.0f} to 1")
claim("Adrien Brody gained 33,000", f"{round(star_extra['TurboTax', 'Adrien Brody'], -3):,.0f}")
claim("TurboTax gained none", "none" if night["TurboTax"] <= 0 else f"{night['TurboTax']:.0f}")
claim("All 54 brands", len(counted))
claim("gained 49,000 between them", f"{round(sum(night.values()), -3):,.0f}")
claim("about $12,500 for each extra reader", f"${round(sum(price(b) for b in counted) / sum(night.values()), -2):,.0f}")
claim("a Netflix film gained 73,000", f"{round(extra('The Adventures of Cliff Booth', clock_hour('The Adventures of Cliff Booth')), -3):,.0f}")
clear_brands = [b for b in clear if b in counted]
claim("Of the 41 brands with a clear lift", len(clear_brands))
claim("the middle one had lost 91% of it", f"{100 - 100 * median(left_after_an_hour(b)[0] for b in clear_brands):.0f}%")
line(all(left_after_an_hour(b)[1] == 1 for b in clear_brands), f"half the lift was gone within an hour for all {len(clear_brands)} brands with a clear lift")


def middle_change(who, day):
    return median(by_day[n, day] / normal(n, day) for n in who if normal(n, day) >= 5) - 1


friday = middle_change(counted, dt.date(2026, 2, 13))
claim("By Friday the middle page was back to normal", "back to normal" if abs(friday) < 0.03 else f"{friday:+.0%}")
claim("The middle advertiser had 34% fewer readers", f"{-100 * (median(december(b) for b in counted if middle_day(b, dt.date(2025, 12, 1), dt.date(2025, 12, 21))) - 1):.0f}%")
claim("the middle brand without an ad had 34% fewer too", f"{-100 * (median(december(n) for n in names('no ad')) - 1):.0f}%")

phone = defaultdict(int)
for r in rows("Data/RawPhone.csv.gz"):
    phone[owner[r["Title"]], dt.date.fromisoformat(r["Date"])] += int(r["Views"])


def phone_december(name):
    after, before = (median(phone[name, dt.date(year, 12, d)] for d in range(1, 22)) for year in (2026, 2025))
    return after / before


def shape(name, weekday):
    days = [dt.date(2026, 1, 25) - DAY * k for k in range(84)]
    return median(by_day[name, d] for d in days if d.weekday() == weekday)


def week_before(name):
    days = [dt.date(2026, 2, 1) + DAY * k for k in range(7)]
    return sum(by_day[name, d] for d in days) / sum(shape(name, d.weekday()) for d in days)


busier = [b for b in counted if middle_day(b, dt.date(2025, 12, 1), dt.date(2025, 12, 21)) and december(b) > 1]
desktop_only = [b for b in busier if phone_december(b) <= 1]
climbing = [b for b in busier if b not in desktop_only and week_before(b) >= 1.5]
word = dict(enumerate("zero one two three four five six seven eight nine ten".split()))
claim("Seven pages were busier", word[len(busier)].capitalize())
claim("four were already climbing the week before the game", word[len(climbing)])
claim("three are only up on desktops", word[len(desktop_only)])
claim("The middle 30 second ad brought 409", f"{median(night[b] for b in counted if ads[b]['Seconds'] == '30'):.0f}")
claim("the middle longer one 374", f"{median(night[b] for b in counted if ads[b]['Seconds'] != '30'):.0f}")
starry = {r["Brand"] for r in stars}
claim("(774 against 250)", f"{median(night[b] for b in counted if b not in starry):.0f}", f"{median(night[b] for b in counted if b in starry):.0f}")
no_ad_clear = [n for n in names("no ad") if sum(by_hour[n, h] for h in NIGHT[4:]) >= 2 * sum(usual(n, h) for h in NIGHT[4:])]
line(len(no_ad_clear) == 1 and len(names("no ad")) == 27, f"without an ad only {no_ad_clear} of {len(names('no ad'))} brands would pass as a clear lift")

print("all good" if not bad else f"{bad} lines don't agree")
sys.exit(bool(bad))
