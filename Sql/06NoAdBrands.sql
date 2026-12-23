-- 6. A sanity check: 27 brands of the same kind that had no ad in the game, over the same hours and days.
--
-- If the method were fooling itself, these would show a lift too. Their night runs from 6 pm to 3 am in New York.

create or replace table NoAd as
with Night as (
    select Name, sum(Views) as NightViews, sum(Usual) as NightUsual, max(Views / nullif(Usual, 0)) as BusiestHourTimesUsual,
           arg_max(HourNewYork, Views / nullif(Usual, 0)) as BusiestHour
    from HourlyUsual
    where Kind = 'no ad' and HourUtc >= timestamp '2026-02-08 23:00'
    group by Name
),
Days as (
    select Name,
           sum(Views - Baseline) filter (Date between date '2026-02-09' and date '2026-02-15') as WeekExtra,
           sum(Baseline)         filter (Date between date '2026-02-09' and date '2026-02-15') as WeekUsual,
           sum(Views - Baseline) filter (Date between date '2026-02-09' and date '2026-03-08') as MonthExtra,
           sum(Baseline)         filter (Date between date '2026-02-09' and date '2026-03-08') as MonthUsual
    from DailyNormal
    where Kind = 'no ad'
    group by Name
)
select n.*, n.NightViews - n.NightUsual as NightExtra, d.WeekExtra, d.WeekUsual, d.MonthExtra, d.MonthUsual,
       n.NightViews >= 2 * n.NightUsual as ClearLift
from Night as n
join Days as d using (Name);

select n.Name as Brand, o.Trade, o.ComparedWith,
       n.NightViews, whole(n.NightUsual) as NightUsual, whole(n.NightExtra) as NightExtra,
       round(n.NightViews / n.NightUsual, 1) as NightTimesUsual, n.ClearLift,
       strftime(n.BusiestHour, '%-I %p') as BusiestHourNewYork, round(n.BusiestHourTimesUsual, 1) as BusiestHourTimesUsual,
       whole(n.WeekExtra) as WeekExtra, whole(100 * n.WeekExtra / n.WeekUsual) as WeekPercent,
       whole(100 * n.MonthExtra / n.MonthUsual) as FourWeekPercent,
       whole(e.NightExtra) as AdvertiserNightExtra
from NoAd as n
join Others as o on o.Brand = n.Name
left join Extra as e on e.Name = o.ComparedWith
order by n.NightExtra desc;
