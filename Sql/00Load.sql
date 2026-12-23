-- Loads the raw counts and adds up the page titles that belong to each name.
-- People type a brand's name in many ways, so a brand is its article plus every redirect that leads to it.

-- rounds to a whole number without leaving .0 behind in the saved files
create or replace macro whole(x) as cast(round(x) as bigint);

create or replace table Ads as
select * from read_csv('Data/Ads.csv', header = true, nullstr = '');

create or replace table Airings as
select * from read_csv('Data/Airings.csv', header = true);

create or replace table Stars as
select * from read_csv('Data/Stars.csv', header = true, nullstr = '');

create or replace table Others as
select * from read_csv('Data/Others.csv', header = true);

create or replace table Titles as
select * from read_csv('Data/Titles.csv', header = true, all_varchar = true);

create or replace table Names as
select distinct Name, Kind from Titles;

-- One row per name and day. Wikimedia leaves out days with no views at all, so those become 0.
create or replace table Daily as
with Calendar as (
    select unnest(generate_series(date '2025-08-01', date '2026-12-21', interval 1 day))::date as Date
),
Counted as (
    select t.Name, r.Date, sum(r.Views) as Views
    from read_csv('Data/RawDaily.csv.gz', header = true) as r
    join Titles as t on t.Title = r.Title
    group by t.Name, r.Date
)
select n.Name, n.Kind, c.Date, isodow(c.Date) as Weekday, coalesce(x.Views, 0) as Views
from Names as n
cross join Calendar as c
left join Counted as x on x.Name = n.Name and x.Date = c.Date;

-- The same, phones only. Programs that load a page all day long nearly always look like a desktop, so this is
-- a way to tell readers from machines. It covers the titles that carry a brand's readers, not every tiny redirect.
create or replace table PhoneDaily as
select t.Name, t.Kind, r.Date, sum(r.Views) as Views
from read_csv('Data/RawPhone.csv.gz', header = true) as r
join Titles as t on t.Title = r.Title
group by t.Name, t.Kind, r.Date;

-- One row per name and hour, from 2 pm on the Sunday to 3 am in New York, and the same hours a week earlier.
create or replace table NightCounts as
select * from read_csv('Data/RawNight.csv', header = true, types = {'HourUtc': 'TIMESTAMP'});

create or replace table Hourly as
with Clock as (
    select unnest(generate_series(timestamp '2026-02-08 19:00', timestamp '2026-02-09 07:00', interval 1 hour)) as HourUtc
),
Counted as (
    select t.Name, r.HourUtc, sum(r.Views) as Views
    from NightCounts as r
    join Titles as t on t.Title = r.Title
    group by t.Name, r.HourUtc
)
select n.Name, n.Kind, c.HourUtc, c.HourUtc - interval 5 hour as HourNewYork,
       coalesce(tonight.Views, 0) as Views,
       coalesce(before.Views, 0) as WeekBefore
from Names as n
cross join Clock as c
left join Counted as tonight on tonight.Name = n.Name and tonight.HourUtc = c.HourUtc
left join Counted as before on before.Name = n.Name and before.HourUtc = c.HourUtc - interval 7 day;

select Kind, count(*) as Names from Names group by Kind order by Kind;
