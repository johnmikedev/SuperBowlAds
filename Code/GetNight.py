"""Step 3. Reads Wikimedia's hourly files for the night and for the same hours a week earlier into Data/RawNight.csv.

Each file is 45 to 65 MB and holds every page of every Wikipedia. It's read as a stream and nothing big is kept.
A file is named after the END of its hour: pageviews-20260208-230000 covers 22:00 to 23:00 UTC. I checked that
against Wikimedia's own hourly totals and the numbers agree to the last view.
The files count people, not known crawlers. "en" is the desktop site, "en.m" is phones and the app.
"""
import csv
import datetime as dt
import gzip
import time
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "SuperBowlAds/1.0 (put your own address here)"
DATA = Path(__file__).resolve().parent.parent / "Data"
URL = "https://dumps.wikimedia.org/other/pageviews/{0:%Y}/{0:%Y-%m}/pageviews-{0:%Y%m%d-%H}0000.gz"
DEVICE = {b"en": "desktop", b"en.m": "phone"}


def one_hour(end, wanted):
    """Views per (device, title) for the hour that ends at `end`, plus the total for the whole site."""
    found, total = {}, {b"en": 0, b"en.m": 0}
    request = urllib.request.Request(URL.format(end), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=120) as reply, gzip.GzipFile(fileobj=reply) as lines:
        for line in lines:
            site, _, rest = line.partition(b" ")
            if site not in total:
                if site > b"en.zz":  # the file is in alphabetical order, so English is done
                    break
                continue
            title, views, _ = rest.rsplit(b" ", 2)
            views = int(views)
            total[site] += views
            if title.startswith(b'"') and title.endswith(b'"'):
                title = title[1:-1].replace(b'""', b'"')
            if b"%" in title:
                title = urllib.parse.unquote_to_bytes(title)
            if title in wanted:
                found[site, title] = found.get((site, title), 0) + views
    return found, total


def main():
    with open(DATA / "Titles.csv", encoding="utf-8", newline="") as f:
        wanted = {r["Title"].replace(" ", "_").encode() for r in csv.DictReader(f)}
    starts = [dt.datetime(2026, 2, day, 19) + dt.timedelta(hours=h) for day in (1, 8) for h in range(13)]
    with open(DATA / "RawNight.csv", "w", encoding="utf-8", newline="") as f:
        out = csv.writer(f)
        out.writerow(["HourUtc", "Device", "Title", "Views"])
        for start in starts:
            found, total = one_hour(start + dt.timedelta(hours=1), wanted)
            hour = f"{start:%Y-%m-%d %H:%M}"
            for site in total:
                out.writerow([hour, DEVICE[site], "All of English Wikipedia", total[site]])
            for (site, title), views in sorted(found.items()):
                out.writerow([hour, DEVICE[site], title.decode("utf-8", "replace").replace("_", " "), views])
            print(hour, len(found), "titles", flush=True)
            time.sleep(1)


if __name__ == "__main__":
    main()
