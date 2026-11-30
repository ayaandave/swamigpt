-- Meditation totals saved to the account, and practice days that never overwrite another device.
--
-- Before: meditation totals lived only on the phone and were wiped on sign-out, and each device
-- saved its whole list of practice days, so a phone with an old list could erase days added on
-- another phone. Now both only ever ADD, inside the database, for the signed-in person only.

alter table public.profiles
  add column if not exists meditation_sessions integer not null default 0 check (meditation_sessions >= 0),
  add column if not exists meditation_minutes integer not null default 0 check (meditation_minutes >= 0);

-- Adds finished sessions to this person's totals and returns the new totals.
-- One call is at most 100 sessions / 2,000 minutes (a phone sending what it saved while signed out).
create function public.add_meditation(p_sessions int, p_minutes int)
returns table (sessions int, minutes int)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  p_sessions := least(greatest(coalesce(p_sessions, 0), 0), 100);
  p_minutes := least(greatest(coalesce(p_minutes, 0), 0), 2000);
  insert into public.profiles (id) values (uid) on conflict (id) do nothing;
  return query
    update public.profiles p
       set meditation_sessions = p.meditation_sessions + p_sessions,
           meditation_minutes = p.meditation_minutes + p_minutes
     where p.id = uid
    returning p.meditation_sessions, p.meditation_minutes;
end;
$$;
revoke all on function public.add_meditation(int, int) from public, anon;
grant execute on function public.add_meditation(int, int) to authenticated;

-- Adds practice days to this person's list (no duplicates, newest 800 kept) and returns the list.
-- Days more than a day in the future are ignored (time zones can put "today" one day ahead).
create function public.add_practice_days(p_days date[])
returns date[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  merged date[];
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if cardinality(p_days) > 1000 then
    raise exception 'too many days';
  end if;
  insert into public.profiles (id) values (uid) on conflict (id) do nothing;
  select coalesce(array_agg(d order by d), '{}') into merged
    from (
      select d from (
        select distinct d from unnest(
          (select p.practice_days from public.profiles p where p.id = uid) || coalesce(p_days, '{}')
        ) as d
        where d <= current_date + 1
        order by d desc
        limit 800
      ) newest
    ) kept;
  update public.profiles p set practice_days = merged where p.id = uid;
  return merged;
end;
$$;
revoke all on function public.add_practice_days(date[]) from public, anon;
grant execute on function public.add_practice_days(date[]) to authenticated;
