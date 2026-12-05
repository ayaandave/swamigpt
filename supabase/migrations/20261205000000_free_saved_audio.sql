-- Lessons, verses and meditations (saved audio: fixed text, paid for once, then replayed free) no
-- longer count against anyone's own listening limit. They have their own generous daily cap per
-- person, counted under "<who>:saved" so it never shows as listening used, so made-up "lesson" text
-- can't drain the site. The whole site's daily ceiling still applies. Answers read aloud still use
-- use_voice and the per-person limits.
create or replace function public.use_saved_voice(p_who text, p_chars int, per_person int, per_site int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text := p_who || ':saved';
  v_mine int;
  v_site int;
begin
  if p_who is null or p_who !~ '^(guest|user):[0-9a-f-]{16,128}$' or p_chars <= 0 then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtext('voice:site'));
  select coalesce(sum(u.chars) filter (where u.who = v_key), 0),
         coalesce(sum(u.chars) filter (where u.who = 'site'), 0)
    into v_mine, v_site
    from public.speech_usage u
   where u.day = current_date and u.who in (v_key, 'site');
  if v_mine + p_chars > per_person or v_site + p_chars > per_site then
    return false;
  end if;
  insert into public.speech_usage as u (who, day, chars)
  values (v_key, current_date, p_chars), ('site', current_date, p_chars)
  on conflict (who, day) do update set chars = u.chars + excluded.chars;
  return true;
end;
$$;
revoke all on function public.use_saved_voice(text, int, int, int) from public, anon, authenticated;
grant execute on function public.use_saved_voice(text, int, int, int) to service_role;
