# Who looked up the brands?

![The names of the stars and brands in 33 Super Bowl ads, painted on a football field in proportion to the extra readers each got](Outputs/Cover.png)

On 8 February 2026, 58 brands bought time in the Super Bowl. The reported average was $8 million for 30 seconds, so roughly $660 million in all. I wanted to see what viewers did next, so I counted what they looked up on Wikipedia.

Mostly it was the stars.

## What I measured

This is attention for the money, not sales. For each brand I took the readers its Wikipedia page got on the night, that week and ten months later, and subtracted what's normal for that page. Prices are an estimate: the same published average for everyone, scaled by length.

## Findings

33 of the ads I could measure had a famous face who wasn't also at the game. That night the stars gained 303,000 readers and their brands gained 19,000, so 16 to 1. Adrien Brody gained 33,000 from the TurboTax ad. TurboTax gained none.

All 54 brands with a page to measure gained 49,000 between them, or about $12,500 for each extra reader. One teaser for a Netflix film gained 73,000 by itself.

It didn't last. Of the 41 brands with a clear lift, the middle one had lost 91% of it an hour after its peak. By Friday the middle page was back to normal.

By December there was nothing left to see. The middle advertiser had 34% fewer readers than the December before, and the middle brand without an ad had 34% fewer too. Seven pages were busier, but I can't credit the ad for any of them: four were already climbing the week before the game, and three are only up on desktops, not phones.

Paying for a longer ad didn't show either. The middle 30 second ad brought 409 extra readers, the middle longer one 374. Ads with no star did more for the brand (774 against 250), though with 54 brands I wouldn't bet on it.

## What this can't see

People open Wikipedia for a face they can't place, and nobody needs to look up what Toyota is. Anyone who went straight to a shop, an app or a search engine isn't here. [EDO](https://www.edo.com/feature/super-bowl-2026), which counts searches and site visits, ranks the same ads quite differently.

## How to run it

```
pip install duckdb
python Code/RunSql.py
python Code/Check.py
```

There's one numbered file in `Sql/` for each question. `Code/Check.py` counts every number on this page again from the raw views, without the SQL. `Data/Fields.md` explains the columns, the rules and what I did with brands that have no page.

The page in `docs/` is the picture above, with every ad in it to press. `Code/MakePage.py` builds its data from the same files.

## The Power BI report

![The 17 ads whose stars gained over 5,000 readers, stars to the left and brands to the right, in Power BI](PowerBI/Screens/StarsAndBrands.png)

Open `PowerBI/SuperBowlAds.pbix`, the data is inside. The first page puts the stars next to the brands that paid them, the second shows what each extra reader cost a brand, and the third how fast the readers left again. Point at a bar or a line for the numbers behind it.

The same report is there as text files too, `SuperBowlAds.pbip`. For that one you have to change one line, `DataFolder` in `SuperBowlAds.SemanticModel/definition/expressions.tmdl`, to the folder where you keep `PowerBI/Data`.

## Sources and licences

[Wikimedia page views](https://dumps.wikimedia.org/other/pageviews/readme.html), public domain (CC0). Order, lengths and times from [EDO](https://www.edo.com/feature/super-bowl-2026), checked against [Benzinga](https://finviz.com/news/304678/super-bowl-commercials-2026-complete-list-of-ads-the-companies-behind-them-and-who-won-over-fans). First-timers from [Zappi](https://www.zappi.io/web/blog/2026-ad-tracker-complete-list-super-bowl-lx-advertisers), faces from [Marketing Dive](https://www.marketingdive.com/news/super-bowl-60-ad-tracker-2026/803383/). The price is from [TVLine](https://www.tvline.com/2092715/super-bowl-commercial-2026-cost-explained/), quoting the Financial Times. The letters in the picture are [Anybody](https://github.com/Etcetera-Type-Co/Anybody), SIL Open Font License.
