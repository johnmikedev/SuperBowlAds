-- 4. Who was still above their old normal in the summer and in December?
--
-- August is compared with the August before and December with the same three weeks a year earlier, so the season
-- can't fool anybody. The middle day is used, so one day in the news doesn't count as a lasting change.
-- Two things could still explain a rise. A program can load a page all day long, which shows as more desktop views
-- and no more phone views. And a page can have been climbing before the game, which the week before it shows.

create or replace table Season as
select Name, Kind,
       median(Views) filter (Date between date '2025-08-01' and date '2025-08-31') as AugustBefore,
       median(Views) filter (Date between date '2026-08-01' and date '2026-08-31') as AugustAfter,
       median(Views) filter (Date between date '2025-12-01' and date '2025-12-21') as DecemberBefore,
       median(Views) filter (Date between date '2026-12-01' and date '2026-12-21') as DecemberAfter
from Daily
where Kind in ('brand', 'film', 'no ad')
group by Name, Kind;

create or replace table SeasonOnPhones as
select Name,
       median(Views) filter (Date between date '2025-12-01' and date '2025-12-21') as PhoneBefore,
       median(Views) filter (Date between date '2026-12-01' and date '2026-12-21') as PhoneAfter
from PhoneDaily
group by Name;

create or replace table WeekBeforeGame as
select d.Name, sum(d.Views) / sum(s.MiddleViews) as TimesOldNormal
from Daily as d
join WeekdayShape as s using (Name, Weekday)
where d.Date between date '2026-02-01' and date '2026-02-07'
group by d.Name;

create or replace table Still as
with Change as (
    select s.*,
           s.AugustAfter / nullif(s.AugustBefore, 0) as AugustChange,
           s.DecemberAfter / nullif(s.DecemberBefore, 0) as DecemberChange,
           p.PhoneAfter / nullif(p.PhoneBefore, 0) as DecemberPhoneChange,
           w.TimesOldNormal as WeekBeforeTimesNormal
    from Season as s
    left join SeasonOnPhones as p using (Name)
    left join WeekBeforeGame as w using (Name)
),
WithoutAd as (
    select median(AugustChange) as August, median(DecemberChange) as December,
           quantile_cont(DecemberChange, 0.9) as DecemberNinthOfTen
    from Change
    where Kind = 'no ad'
)
select c.*, w.August as AugustWithoutAd, w.December as DecemberWithoutAd, w.DecemberNinthOfTen,
       case when c.DecemberChange is null then null
            when c.DecemberChange <= 1 then 'no more readers than last December'
            when c.DecemberPhoneChange <= 1 then 'more desktop views, no more phone views'
            when c.WeekBeforeTimesNormal >= 1.5 then 'more readers, but it was climbing before the game'
            else 'more readers' end as Verdict
from Change as c
cross join WithoutAd as w;

select Name as Brand, Kind, AugustBefore, AugustAfter, whole(100 * (AugustChange - 1)) as AugustPercent,
       DecemberBefore, DecemberAfter, whole(100 * (DecemberChange - 1)) as DecemberPercent,
       whole(100 * (DecemberPhoneChange - 1)) as DecemberPhonePercent,
       whole(100 * (AugustWithoutAd - 1)) as MiddleNoAdBrandAugust,
       whole(100 * (DecemberWithoutAd - 1)) as MiddleNoAdBrandDecember,
       round(WeekBeforeTimesNormal, 1) as WeekBeforeGameTimesNormal,
       Verdict
from Still
order by Kind, DecemberChange desc nulls last;
