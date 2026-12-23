-- 5. Did length, the quarter, being a first-timer, being little known or a famous face make a difference?
--
-- There are only 54 brands here and they weren't handed out by lot, so read this as "what went together", not as proof.
-- The middle brand of each group is compared, because one big winner would drag an average along with it.
-- ShareAboveMiddle is how many of a group beat the middle brand of all 54. A coin toss would give 50.

create or replace table Groups as
with Brands as (
    select e.Name, e.NightExtra, e.WeekExtra, e.ClearLift, e.Seconds, e.Quarter, e.EstimatedPrice,
           a.FirstTimer, n.NormalDay,
           e.Name in (select Brand from Stars) as HasStar,
           ntile(3) over (order by n.NormalDay) as KnownThird,
           median(e.NightExtra) over () as MiddleOfAll
    from Extra as e
    join Ads as a on a.Brand = e.Name
    join (select Name, avg(Baseline) as NormalDay from Normal group by Name) as n on n.Name = e.Name
    where e.Kind = 'brand'
),
Long as (
    select 'Length' as Question, case when Seconds = 30 then '1. 30 seconds' else '2. 45 seconds or more' end as Answer, * from Brands
    union all
    select 'When', case Quarter when 'Q1' then '1. First quarter' when 'Q2' then '2. Second quarter' when 'Halftime' then '3. Halftime'
                                when 'Q3' then '4. Third quarter' else '5. Fourth quarter' end, * from Brands
    union all
    select 'First time', case FirstTimer when 'yes' then '1. First time' when 'no' then '2. Been before' else '3. Unclear' end, * from Brands
    union all
    select 'Known already', case KnownThird when 1 then '1. Quietest third of pages' when 2 then '2. Middle third' else '3. Busiest third' end, * from Brands
    union all
    select 'Famous face', case when HasStar then '1. A star in the ad' else '2. No star named' end, * from Brands
)
select Question, Answer, count(*) as Brands,
       median(NightExtra) as MiddleNightExtra,
       quantile_cont(NightExtra, 0.25) as LowerQuarter,
       quantile_cont(NightExtra, 0.75) as UpperQuarter,
       median(NightExtra / (EstimatedPrice / 1e6)) as MiddleExtraPerMillion,
       median(WeekExtra) as MiddleWeekExtra,
       avg((NightExtra > MiddleOfAll)::int) as ShareAboveMiddle,
       avg(ClearLift::int) as ShareClear,
       arg_max(Name, NightExtra) as Best
from Long
group by Question, Answer;

select Question, Answer, Brands,
       whole(MiddleNightExtra) as MiddleNightExtra, whole(LowerQuarter) as LowerQuarter, whole(UpperQuarter) as UpperQuarter,
       whole(MiddleExtraPerMillion) as MiddleExtraPerMillion, whole(MiddleWeekExtra) as MiddleWeekExtra,
       whole(100 * ShareAboveMiddle) as PercentAboveMiddle, whole(100 * ShareClear) as PercentClear, Best
from Groups
order by Question, Answer;
