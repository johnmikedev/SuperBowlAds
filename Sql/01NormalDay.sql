-- 1. What does a normal day look like for each brand?
--
-- The rule in one sentence: a brand's normal Tuesday is the middle one of its last twelve Tuesdays up to
-- 25 January, moved up or down to match how busy its page was in the two weeks before the game.
--
-- The middle value (median) ignores an old spike, doing it per weekday keeps the weekly pattern, and the
-- second step stops a page that was already climbing in January from looking like a success in February.

create or replace table WeekdayShape as
with Numbered as (
    -- count the weeks backwards for every weekday, so "the last twelve Tuesdays" is WeeksBack 1 to 12
    select Name, Weekday, Views,
           row_number() over (partition by Name, Weekday order by Date desc) as WeeksBack
    from Daily
    where Date <= date '2026-01-25'
)
select Name, Weekday, median(Views) as MiddleViews
from Numbered
where WeeksBack <= 12
group by Name, Weekday;

create or replace table LevelBeforeGame as
select d.Name, median(d.Views / greatest(s.MiddleViews, 1)) as Level
from Daily as d
join WeekdayShape as s using (Name, Weekday)
where d.Date between date '2026-01-25' and date '2026-02-07'
group by d.Name;

create or replace table Normal as
select s.Name, s.Weekday, s.MiddleViews * l.Level as Baseline
from WeekdayShape as s
join LevelBeforeGame as l using (Name);

create or replace table DailyNormal as
select d.*, n.Baseline
from Daily as d
join Normal as n using (Name, Weekday);

-- The usual for one hour of the night needs its own rule: how busy the page had been that afternoon, from 2 pm
-- to 6 pm in New York, scaled to how busy the whole of English Wikipedia was in the hour.
create or replace table HourlyUsual as
with Site as (
    select HourUtc, sum(Views) as SiteViews
    from NightCounts
    where Title = 'All of English Wikipedia'
    group by HourUtc
),
Afternoon as (
    select h.Name, sum(h.Views) as Views, sum(s.SiteViews) as SiteViews
    from Hourly as h
    join Site as s using (HourUtc)
    where h.HourUtc < timestamp '2026-02-08 23:00'
    group by h.Name
)
select h.*, a.Views * s.SiteViews / a.SiteViews as Usual
from Hourly as h
join Site as s using (HourUtc)
join Afternoon as a using (Name);

select n.Name as Brand, k.Kind,
       whole(avg(n.Baseline)) as NormalDay,
       whole(max(n.Baseline) filter (n.Weekday = 7)) as NormalSunday,
       whole(max(n.Baseline) filter (n.Weekday = 1)) as NormalMonday,
       round(any_value(l.Level), 2) as LevelBeforeGame,
       rank() over (partition by k.Kind order by avg(n.Baseline) desc) as RankByNormalDay
from Normal as n
join Names as k using (Name)
join LevelBeforeGame as l using (Name)
where k.Kind in ('brand', 'film', 'no ad')
group by n.Name, k.Kind
order by k.Kind, NormalDay desc;
