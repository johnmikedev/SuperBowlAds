"""Step 2. Downloads the daily views of every title in Data/Titles.csv, people only, into Data/RawDaily.csv.gz.

About 1,700 small requests, one at a time, so roughly an hour. The result is already in Data/.
"""
import csv
import gzip
import io
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "SuperBowlAds/1.0 (put your own address here)"
DATA = Path(__file__).resolve().parent.parent / "Data"
URL = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/"
       "{title}/daily/20250801/20261221")


def daily(title):
    url = URL.format(title=urllib.parse.quote(title.replace(" ", "_"), safe=""))
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=60) as reply:
                return [(i["timestamp"][:8], i["views"]) for i in json.load(reply)["items"]]
        except urllib.error.HTTPError as error:
            if error.code == 404:  # nobody opened this title in the whole period
                return []
            time.sleep(10 * (attempt + 1))
        except OSError:
            time.sleep(10 * (attempt + 1))
    raise SystemExit(f"gave up on {title}")


def main():
    with open(DATA / "Titles.csv", encoding="utf-8", newline="") as f:
        titles = [r["Title"] for r in csv.DictReader(f)]
    with gzip.GzipFile(DATA / "RawDaily.csv.gz", "wb", 9, mtime=0) as z, io.TextIOWrapper(z, "utf-8", newline="") as f:
        out = csv.writer(f)
        out.writerow(["Title", "Date", "Views"])
        for n, title in enumerate(titles, 1):
            for day, views in daily(title):
                out.writerow([title, f"{day[:4]}-{day[4:6]}-{day[6:]}", views])
            if n % 100 == 0:
                print(n, "of", len(titles), flush=True)
            time.sleep(0.1)


if __name__ == "__main__":
    main()
