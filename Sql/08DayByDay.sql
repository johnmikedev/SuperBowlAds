-- 8. The middle brand, day by day, with an ad and without one.
--
-- Day 0 is the 24 hours from 7 pm on the Sunday in New York, half an hour after kick-off.
-- Taking the middle brand each day keeps one brand in the news from bending the whole line.

create or replace table DayByDay as
with Change as (
    select Kind, Name, Date, date_diff('day', date '2026-02-09', Date) as DaysAfter, Views / Baseline - 1 as Change
    from DailyNormal
    where Kind in ('brand', 'no ad') and Baseline >= 5
      and Date between date '2026-01-26' and date '2026-03-08'
)
select DaysAfter, Date,
       median(Change) filter (Kind = 'brand') as WithAd,
       median(Change) filter (Kind = 'no ad') as WithoutAd,
       avg((Change > 0.5)::int) filter (Kind = 'brand') as ShareWellAbove
from Change
group by DaysAfter, Date;

select DaysAfter, Date, strftime(Date - interval 1 day, '%A') as StartsSevenPm,
       whole(100 * WithAd) as MiddleBrandWithAdPercent,
       whole(100 * WithoutAd) as MiddleBrandWithoutAdPercent,
       whole(100 * ShareWellAbove) as PercentOfBrandsWellAbove
from DayByDay
order by DaysAfter;
