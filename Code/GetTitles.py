"""Step 1. Finds every redirect that leads to an article and writes Data/Titles.csv.

People reach a brand by many names (Levi's, Levis, Levi Strauss), and Wikimedia counts each name separately.
You don't need to run this, the result is already in Data/. Needs only the standard library.
"""
import csv
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "SuperBowlAds/1.0 (put your own address here)"  # Wikimedia asks callers to say who they are
DATA = Path(__file__).resolve().parent.parent / "Data"
API = "https://en.wikipedia.org/w/api.php?"
GAME = ["Bad Bunny", "Super Bowl LX", "Super Bowl LX halftime show", "Seattle Seahawks", "New England Patriots"]
OWNERS = ["Anthropic", "OpenAI", "Google", "Amazon (company)", "Microsoft", "Novo (company)", "Toyota RAV4", "Meta Platforms",
          "Cadillac", "Semaglutide", "Crypto.com", "CoStar Group", "Anheuser-Busch brands", "Make America Healthy Again"]
# brands without an article of their own, and the bigger article their name leads to
LEADS_TO = {"Michelob Ultra": "Anheuser-Busch brands", "Bud Light": "Anheuser-Busch brands", "Wegovy": "Semaglutide",
            "AI.com": "Crypto.com", "Apartments.com": "CoStar Group"}


def ask(**params):
    params.update(action="query", format="json", formatversion="2")
    request = urllib.request.Request(API + urllib.parse.urlencode(params), headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as reply:
        time.sleep(0.25)
        return json.load(reply)


def redirects(article):
    names, more = [], {}
    while True:
        reply = ask(titles=article, prop="redirects", rdlimit="max", rdnamespace="0", rdprop="title", **more)
        names += [r["title"] for r in reply["query"]["pages"][0].get("redirects", [])]
        more = reply.get("continue")
        if not more:
            return names


def first_written(article):
    page = ask(titles=article, prop="revisions", rvdir="newer", rvlimit="1", rvprop="timestamp")["query"]["pages"][0]
    return page["revisions"][0]["timestamp"][:10]


def read(name):
    with open(DATA / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main():
    rows, seen = [], set()

    def add(name, kind, title, article, is_article, written=""):
        if title not in seen:
            seen.add(title)
            rows.append([name, kind, title, int(is_article), article, written])

    for ad in read("Ads.csv"):
        if ad["Counted"] == "not counted":
            continue
        for article in ad["Articles"].split("|"):
            if article.startswith("name:"):
                wanted = article[5:]
                for title in redirects(LEADS_TO[wanted]):
                    plain = title.replace("™", "").replace("®", "").replace(" Pill", "")
                    if plain.lower() == wanted.lower():
                        add(ad["Brand"], ad["Kind"], title, LEADS_TO[wanted], False)
            else:
                add(ad["Brand"], ad["Kind"], article, article, True, first_written(article))
                for title in redirects(article):
                    add(ad["Brand"], ad["Kind"], title, article, False)
    for other in read("Others.csv"):
        add(other["Brand"], "no ad", other["Article"], other["Article"], True, first_written(other["Article"]))
        for title in redirects(other["Article"]):
            add(other["Brand"], "no ad", title, other["Article"], False)
    for star in read("Stars.csv"):
        add(star["Star"], "star", star["Article"], star["Article"], True)
    for article in GAME:
        add(article, "the game", article, article, True)
    for article in OWNERS:
        add(article, "the owner", article, article, True)

    with open(DATA / "Titles.csv", "w", encoding="utf-8", newline="") as f:
        out = csv.writer(f)
        out.writerow(["Name", "Kind", "Title", "IsArticle", "Article", "FirstWritten"])
        out.writerows(rows)
    print(len(rows), "titles written")


if __name__ == "__main__":
    main()
