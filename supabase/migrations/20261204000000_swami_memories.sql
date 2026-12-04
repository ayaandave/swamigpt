-- Swami remembers you: short notes about a signed-in person's life ("has a big exam in May"),
-- written by /api/ask and read back into later answers. People can see and delete their own notes
-- (Settings → What Swami remembers); only the server writes them, after its checks.
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  note text not null check (char_length(note) between 3 and 160),
  created_at timestamptz not null default now()
);

create index if not exists memories_user_created on public.memories (user_id, created_at desc);

alter table public.memories enable row level security;

drop policy if exists "read own memories" on public.memories;
create policy "read own memories" on public.memories
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "delete own memories" on public.memories;
create policy "delete own memories" on public.memories
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Nobody writes notes from the app itself: only the server (service role)
revoke all on public.memories from anon;
revoke insert, update, truncate, references, trigger on public.memories from authenticated;
grant select, delete on public.memories to authenticated;
grant all on public.memories to service_role;
