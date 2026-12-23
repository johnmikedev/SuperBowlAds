-- Not a question. Saves the tidy tables the pictures and the Power BI report are made from.

copy (
    select Name as Brand, Date, Views, round(Baseline, 1) as Baseline, Kind
    from DailyNormal
    where Kind in ('brand', 'film', 'no ad')
    order by Kind, Brand, Date
) to 'Data/Daily.csv' (header);

copy (
    select Name as Brand, HourNewYork as Hour, Views, round(Usual, 1) as Usual, WeekBefore, HourUtc, Kind
    from HourlyUsual
    where Kind <> 'the owner'
    order by Kind, Brand, Hour
) to 'Data/Night.csv' (header);

copy (
    with FadeByHour as (
        select Name,
               min(HoursSincePeak) filter (HoursSincePeak > 0 and ShareLeft <= 0.5) as HoursToHalf,
               max(ShareLeft) filter (HoursSincePeak = 1) as LeftAfterOneHour
        from FadeHours group by Name
    ),
    FadeByDay as (
        select Name, min(DaysAfter) filter (DaysAfter > 0 and ShareLeft <= 0.5) as DaysToHalf
        from FadeDays group by Name
    ),
    NormalDays as (
        select Name, avg(Baseline) as NormalDay from Normal group by Name
    )
    select a."Order", a.Brand, a.Company, a.Kind, a.Sold, a.Quarter, a.TimeNewYork, a.Seconds, a.Spots,
           round(a.Seconds / 30.0 * 8, 1) as EstimatedMillions,
           a.FirstTimer, a.Counted, a.Articles,
           whole(n.NormalDay) as NormalDay,
           e.NightViews, whole(e.NightUsual) as NightUsual, whole(e.NightExtra) as NightExtra,
           round(e.NightViews / nullif(e.NightUsual, 0), 1) as NightTimesUsual,
           e.ClearLift,
           whole(e.WeekExtra) as WeekExtra, whole(100 * e.WeekExtra / nullif(e.WeekUsual, 0)) as WeekPercent,
           whole(e.MonthExtra) as FourWeekExtra, whole(100 * e.MonthExtra / nullif(e.MonthUsual, 0)) as FourWeekPercent,
           case when e.ClearLift then whole(e.EstimatedPrice / e.NightExtra) end as DollarsPerExtraNight,
           case when e.ClearLift and e.WeekExtra > e.NightExtra / 2 then whole(e.EstimatedPrice / e.WeekExtra) end as DollarsPerExtraWeek,
           h.HoursToHalf, whole(100 * h.LeftAfterOneHour) as PercentLeftAfterOneHour, d.DaysToHalf,
           whole(100 * (s.AugustChange - 1)) as AugustPercent,
           whole(100 * (s.DecemberChange - 1)) as DecemberPercent,
           whole(100 * (s.DecemberPhoneChange - 1)) as DecemberPhonePercent,
           s.Verdict as December,
           t.Stars, t.TopStar, whole(t.TopStarExtra) as TopStarExtra, whole(t.StarsExtra) as StarsExtra
    from Ads as a
    left join Extra as e on e.Name = a.Brand
    left join NormalDays as n on n.Name = a.Brand
    left join FadeByHour as h on h.Name = a.Brand
    left join FadeByDay as d on d.Name = a.Brand
    left join Still as s on s.Name = a.Brand
    left join StarOrBrand as t on t.Brand = a.Brand
    order by a."Order"
) to 'Data/Results.csv' (header);

copy (
    select s.Brand, s.Star, s.Article, a.TimeNewYork as AdTime, a.Quarter,
           whole(x.Extra) as Extra, x.BusiestHour as ViewsInBestHour, s.AlsoAtTheGame
    from Stars as s
    join Ads as a on a.Brand = s.Brand
    left join StarExtra as x on x.Brand = s.Brand and x.Star = s.Star
    order by x.Extra desc nulls last, s.Star
) to 'Data/StarResults.csv' (header);

select (select count(*) from DailyNormal where Kind in ('brand', 'film', 'no ad')) as DailyRows,
       (select count(*) from HourlyUsual where Kind <> 'the owner') as NightRows,
       (select count(*) from Ads) as ResultRows;
