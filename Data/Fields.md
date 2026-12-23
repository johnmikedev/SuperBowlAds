# Fields, rules and decisions

Everything marked Extra is page views above normal, by people. Someone who opens a page twice counts twice. "ROI" in this project means attention for the money. Nothing here is a sale.

## The rules

Night: from the clock hour the ad ran in until 3 am in New York. An hour's usual is how busy the page had been that afternoon (2 pm to 6 pm), scaled to how busy the whole of English Wikipedia was in the hour. On 27 brands without an ad the middle miss was 12%. Using the same hours a week earlier misses by 15% and gives 52,000 extra readers for the 54 brands instead of 49,000, so the choice doesn't change the story.

Day: a brand's normal Tuesday is the middle one of its last twelve Tuesdays up to 25 January, moved up or down to match how busy its page was in the two weeks before the game. Tried on eight ordinary weeks in the winter, the middle miss was 9% for a week and 10% for four weeks.

Clear lift: the night was at least double the usual. 41 of 54 brands pass. Of the 27 without an ad only Audi's Formula One team does, in the very hour Cadillac's team had its ad.

Price: 8 million dollars for each 30 seconds, for everybody. It's the average NBCUniversal reported, and a few spots went for more than 10 million. Comcast owns NBC, so nobody outside knows what Universal Orlando and Xfinity really paid. Making the ad isn't in the price.

Clock: files say New York time unless the column ends in Utc. Wikimedia's days start at midnight UTC, which is 7 pm in New York, so 9 February in Daily.csv is the 24 hours that begin half an hour after kick-off.

## Decisions about the list

58 brands bought national time between kick-off and the final whistle. Ads before kick-off, after the whistle, on streaming only or in single cities are left out, and so are NBC's, Peacock's and the league's own. The 5 film trailers are in the files as Kind = film and never in a brand total.

An ad for a named product is matched to the product's own article when there is one, for every company alike. An article counts together with all its redirects, because pages get renamed.

Homes.com and Apartments.com, Oakley and Meta's glasses, Rocket Mortgage and Redfin, Salesforce and Slack shared one ad each, so both names are added up.

Bud Light, Michelob Ultra, Wegovy and ai.com have no article of their own. Their names lead to a page about something bigger, so only visits under the brand's own name count. That's a floor. Counting the whole pages they lead to would add roughly 2,000 to the 49,000.

Not measured: Liquid I.V. and Base44 have no article, Genspark's was written two days after the game, and MAHA Center's name leads nowhere of its own (Make America Healthy Again is a movement that's in the news daily).

Stars are the names the trade press gave for each ad. Eight are left out because of the game itself, Stars.csv says why.

## Other causes I found

Ring: most of its first week came after the night, with news of complaints about the ad and a partnership it ended ([ABC](https://abc7.com/18596207/)). Google Gemini's rise started three days after the game. Claude and OpenAI Codex had both jumped before it, with [a new model](https://www.benzinga.com/markets/private-markets/26/02/50433463/anthropic-launches-claude-opus-4-6) and [a new app](https://siliconangle.com/2026/02/02/openai-launches-codex-app-macos-speed-software-projects/). Levi's was read all day because the game was played at Levi's Stadium. Cadillac F1 peaks again from 6 to 8 March, when its first season began. Liquid Death rose again from 16 February and I didn't find out why. So the night is the safest column, the week is fair, and four weeks is mostly other news.

Salesforce's page jumped to about 4,000 views a day on 18 November, all on desktops, weekends included, while phones stayed where they were. Redfin's does the same in blocks of a few days in December. That looks like a program, so don't show either as a success.

## Files

Ads.csv, one row per brand or film in running order: Company, Kind, Sold, Seconds and Spots (total in the game), Quarter and time of the first spot, FirstTimer with History, Counted (article, two names, own name only, not counted), Articles, Decision, Source.

Airings.csv, one row per spot, 67 in all, with the clock time and title.

Daily.csv: Brand, Date, Views, Baseline (the normal day), Kind (brand, film, no ad). 1 August 2025 to 21 December 2026.

Night.csv: Brand, Hour, Views, Usual, WeekBefore, HourUtc, Kind (also star and the game). 2 pm to 3 am.

Results.csv, one row per brand or film:
NormalDay is the average of the seven normal weekdays. NightViews, NightUsual, NightExtra and NightTimesUsual are the night. WeekExtra and FourWeekExtra run from the ad to 7 pm on 15 February and 8 March. DollarsPerExtraNight and DollarsPerExtraWeek are empty without a clear lift. HoursToHalf and DaysToHalf say when half the lift was gone, PercentLeftAfterOneHour what was left an hour after the best hour. AugustPercent and DecemberPercent compare the middle day with the same weeks a year earlier (brands without an ad: -27 and -34), DecemberPhonePercent is phones only and December puts it in words. Stars, TopStar, TopStarExtra and StarsExtra belong to the faces in the ad.

StarResults.csv, one row per star and ad: Extra (from the ad's hour, by the same rule), ViewsInBestHour, AlsoAtTheGame.

Others.csv: 27 brands without an ad and who each is compared with.

Titles.csv, RawDaily.csv.gz, RawPhone.csv.gz, RawNight.csv: the raw counts for each page title. RawPhone covers the titles that carry a brand's readers.
