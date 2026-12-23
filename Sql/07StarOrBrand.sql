-- 7. In the ads with a famous face, who did people look up, the star or the brand?
--
-- Same rule for both: extra readers from the ad's clock hour until 3 am in New York.
-- A star in two ads is handed to the second ad from that ad's hour onwards.
-- Stars who were also at the game itself (coin toss, halftime, team introductions) or once played for one of the
-- two teams are left out, Data/Stars.csv says why for each. Three brands with a star have no page to measure, so the
-- two totals at the end only cover the ads where both sides can be counted.

create or replace table StarExtra as
with Turns as (
    select s.Brand, s.Star, s.Article, a.FirstHour,
           lead(a.FirstHour, 1, timestamp '2026-02-09 08:00') over (partition by s.Star order by a.FirstHour) as NextAd
    from Stars as s
    join (select Brand, date_trunc('hour', min(TimeUtc::timestamp)) as FirstHour from Airings group by Brand) as a using (Brand)
    where s.AlsoAtTheGame is null
)
select t.Brand, t.Star, t.FirstHour,
       sum(h.Views - h.Usual) as Extra,
       max(h.Views) filter (h.HourUtc <= t.FirstHour + interval 1 hour) as BusiestHour
from Turns as t
join HourlyUsual as h on h.Name = t.Star and h.HourUtc >= t.FirstHour and h.HourUtc < t.NextAd
group by all;

create or replace table StarOrBrand as
with PerAd as (
    select Brand, count(*) as Stars, sum(Extra) as StarsExtra,
           arg_max(Star, Extra) as TopStar, max(Extra) as TopStarExtra
    from StarExtra
    group by Brand
)
select p.*, e.NightExtra as BrandExtra, e.EstimatedPrice, e.Quarter
from PerAd as p
left join Extra as e on e.Name = p.Brand;

select Brand, Quarter, round(EstimatedPrice / 1e6, 1) as EstimatedMillions, Stars,
       TopStar, whole(TopStarExtra) as TopStarExtra, whole(StarsExtra) as StarsExtra, whole(BrandExtra) as BrandExtra,
       case when BrandExtra > 0 then whole(TopStarExtra / BrandExtra) end as TopStarTimesBrand,
       whole(sum(StarsExtra) filter (BrandExtra is not null) over ()) as AllStarsExtra,
       whole(sum(BrandExtra) over ()) as AllBrandsExtra
from StarOrBrand
order by TopStarExtra desc;
