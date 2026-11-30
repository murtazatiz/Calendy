-- The Morning summary and quiet hours (issue #15, D-041): on by default, at 8 am and from
-- 10 pm to 7 am, each adjustable and each can be turned off. Times are local wall-clock times.

alter table public.profiles
  add column summary_on boolean not null default true,
  add column summary_time time not null default '08:00',
  add column quiet_on boolean not null default true,
  add column quiet_start time not null default '22:00',
  add column quiet_end time not null default '07:00';
