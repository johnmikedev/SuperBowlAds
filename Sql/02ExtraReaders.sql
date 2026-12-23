-- 2. How many extra readers did each ad bring, and at what price?
--
-- Three windows, all in New York time:
--   the night    from the clock hour the ad ran in until 3 am, against the usual for each hour
--   the week     from the ad until 7 pm the next Sunday, against the normal days from question 1
--   four weeks   the same, until 7 pm on Sunday 8 March
-- Wikimedia's days start at midnight UTC, which is 7 pm in New York. So 9 February is "the day that starts
-- half an hour after kick-off", and the few ads that ran before 7 pm get their first hour added from the hourly file.
--
-- A lift is called clear when the night was at least double the usual. Without a clear lift there's no price per
-- reader either, because dividing millions by a handful of page views only looks precise.
--
-- The price is an estimate for everybody: 8 million dollars for each 30 seconds, the average NBC's sales team gave.

create or replace table AdHour as
select Brand as Name, Kind, Seconds, Spots, Quarter,
       date_trunc('hour', TimeUtc::timestamp) as FirstHour,
       Seconds / 30.0 * 8000000 as EstimatedPrice
from Ads
where Counted <> 'not counted';

create or replace table Extra as
with Night as (
    select a.Name,
           sum(h.Views) as NightViews,
           sum(h.Usual) as NightUsual,
           sum(h.Views - h.Usual) as NightExtra,
           sum(h.Views - h.WeekBefore) as NightExtraOverWeekBefore,
           sum(h.Views - h.Usual) filter (h.HourUtc < timestamp '2026-02-09 00:00') as BeforeSeven
    from AdHour as a
    join HourlyUsual as h on h.Name = a.Name and h.HourUtc between a.FirstHour and timestamp '2026-02-09 07:00'
    group by a.Name
),
Days as (
    select Name,
           sum(Views - Baseline) filter (Date between date '2026-02-09' and date '2026-02-15') as Week,
           sum(Baseline)         filter (Date between date '2026-02-09' and date '2026-02-15') as WeekUsual,
           sum(Views - Baseline) filter (Date between date '2026-02-09' and date '2026-03-08') as Month,
           sum(Baseline)         filter (Date between date '2026-02-09' and date '2026-03-08') as MonthUsual
    from DailyNormal
    group by Name
)
select a.Name, a.Kind, a.Seconds, a.Quarter, a.FirstHour, a.EstimatedPrice,
       n.NightViews, n.NightUsual, n.NightExtra, n.NightExtraOverWeekBefore,
       n.NightViews >= 2 * n.NightUsual as ClearLift,
       d.Week + coalesce(n.BeforeSeven, 0) as WeekExtra, d.WeekUsual,
       d.Month + coalesce(n.BeforeSeven, 0) as MonthExtra, d.MonthUsual
from AdHour as a
join Night as n using (Name)
join Days as d using (Name);

select Name as Brand, Kind, Seconds, Quarter,
       round(EstimatedPrice / 1e6, 1) as EstimatedMillions,
       NightViews, whole(NightUsual) as NightUsual, whole(NightExtra) as NightExtra, ClearLift,
       round(NightViews / nullif(NightUsual, 0), 1) as NightTimesUsual,
       whole(WeekExtra) as WeekExtra,
       whole(100 * WeekExtra / nullif(WeekUsual, 0)) as WeekPercent,
       whole(MonthExtra) as FourWeekExtra,
       whole(100 * MonthExtra / nullif(MonthUsual, 0)) as FourWeekPercent,
       case when ClearLift then whole(EstimatedPrice / NightExtra) end as DollarsPerExtraNight,
       case when ClearLift and WeekExtra > NightExtra / 2 then whole(EstimatedPrice / WeekExtra) end as DollarsPerExtraWeek,
       rank() over (partition by Kind order by NightExtra desc) as RankByNight
from Extra
order by Kind, NightExtra desc;
