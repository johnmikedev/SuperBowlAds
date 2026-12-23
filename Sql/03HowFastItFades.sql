-- 3. How fast does it fade?
--
-- Hour by hour on the night, then day by day. The lift is counted from the busiest of the ad's own clock hour and
-- the hour after it, because an ad at 7:59 pm does its work in the next hour.
-- Only ads with a clear lift are here (see question 2), there's nothing to fade in the others.

create or replace table FadeHours as
with Lift as (
    select e.Name, e.Kind, h.HourUtc,
           date_diff('hour', e.FirstHour, h.HourUtc) as HoursSinceAd,
           h.Views - h.Usual as Extra
    from Extra as e
    join HourlyUsual as h on h.Name = e.Name and h.HourUtc >= e.FirstHour
    where e.ClearLift
),
Peaks as (
    select *,
           max(Extra) filter (HoursSinceAd <= 1) over (partition by Name) as Peak
    from Lift
),
FromPeak as (
    select *,
           HoursSinceAd - min(HoursSinceAd) filter (Extra = Peak and HoursSinceAd <= 1) over (partition by Name) as HoursSincePeak
    from Peaks
)
select *, Extra / Peak as ShareLeft
from FromPeak
where HoursSincePeak >= 0;

create or replace table FadeDays as
with Lift as (
    select e.Name, d.Date, date_diff('day', date '2026-02-09', d.Date) as DaysAfter, d.Views - d.Baseline as Extra
    from Extra as e
    join DailyNormal as d using (Name)
    where e.ClearLift and d.Date between date '2026-02-09' and date '2026-03-08'
)
select *, Extra / max(Extra) filter (DaysAfter = 0) over (partition by Name) as ShareLeft
from Lift;

with Hours as (
    select Name, any_value(Kind) as Kind, max(Peak) as PeakHourExtra,
           min(HoursSincePeak) filter (HoursSincePeak > 0 and ShareLeft <= 0.5) as HoursToHalf,
           max(ShareLeft) filter (HoursSincePeak = 1) as LeftAfterOneHour,
           max(ShareLeft) filter (HoursSincePeak = 2) as LeftAfterTwoHours
    from FadeHours
    group by Name
),
Days as (
    select Name,
           min(DaysAfter) filter (DaysAfter > 0 and ShareLeft <= 0.5) as DaysToHalf,
           max(ShareLeft) filter (DaysAfter = 1) as LeftOnDayTwo,
           max(ShareLeft) filter (DaysAfter = 6) as LeftOnDaySeven
    from FadeDays
    group by Name
)
select h.Name as Brand, h.Kind, whole(h.PeakHourExtra) as PeakHourExtra, h.HoursToHalf,
       whole(100 * h.LeftAfterOneHour) as PercentLeftAfterOneHour,
       whole(100 * h.LeftAfterTwoHours) as PercentLeftAfterTwoHours,
       d.DaysToHalf,
       whole(100 * d.LeftOnDayTwo) as PercentLeftOnDayTwo,
       whole(100 * d.LeftOnDaySeven) as PercentLeftOnDaySeven
from Hours as h
join Days as d using (Name)
order by h.Kind, h.PeakHourExtra desc;
