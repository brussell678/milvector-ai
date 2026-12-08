-- Career-long positioning (docs/SHELL_REDESIGN_PRD.md, Phase 2).
--
-- 1. Where a member is in their career, and whether they plan to retire or
--    separate. Both nullable: members who joined before this never answered,
--    and onboarding lets everyone skip. The EAS date, when set, wins over
--    career_stage for anything dated.
-- 2. The "While you serve" stage (more than 24 months out) on the timeline.
-- 3. Content sign-off switches (PRD section 9): content that makes a factual
--    or legal claim ships hidden, only the admin sees it, and goes live when
--    the admin turns its switch on. The row records who and when.
--
-- Component is NOT added here: profiles.service_component (migration 0010)
-- already holds it. The app now also allows 'ACTIVE_RESERVE' there.
--
-- Safe to run more than once.

alter table public.profiles
  add column if not exists career_stage text,
  add column if not exists separation_type text;

alter table public.profiles drop constraint if exists profiles_career_stage_check;
alter table public.profiles
  add constraint profiles_career_stage_check
  check (career_stage is null or career_stage in ('serving', 'within_2_years', 'within_1_year', 'out'));

alter table public.profiles drop constraint if exists profiles_separation_type_check;
alter table public.profiles
  add constraint profiles_separation_type_check
  check (separation_type is null or separation_type in ('retire', 'separate', 'unsure'));

-- 36 = "While you serve". Drops every existing check on phase_month, whatever
-- its name (0007 created it inline), so the old list cannot keep blocking 36.
do $$
declare
  c record;
begin
  for c in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'transition_tasks'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%phase_month%'
  loop
    execute format('alter table public.transition_tasks drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.transition_tasks
  add constraint transition_tasks_phase_month_check
  check (phase_month in (36, 24, 18, 12, 9, 6, 3, 0));

create table if not exists public.content_signoff (
  content_key text primary key check (content_key in ('terms', 'while_you_serve')),
  live boolean not null default false,
  version text,
  signed_off_by text,
  signed_off_at timestamptz,
  -- Terms of Use: Brandon chose counsel review before it goes live.
  counsel_reviewed boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.content_signoff add column if not exists counsel_reviewed boolean not null default false;

insert into public.content_signoff (content_key)
values ('terms'), ('while_you_serve')
on conflict (content_key) do nothing;

alter table public.content_signoff enable row level security;

-- Anyone may read the switches, visitors included: the public Terms page and
-- footer check them. They say nothing about any member.
drop policy if exists "content_signoff_read" on public.content_signoff;
create policy "content_signoff_read"
on public.content_signoff
for select
to anon, authenticated
using (true);

-- Only the admin may flip them.
drop policy if exists "content_signoff_admin_update" on public.content_signoff;
create policy "content_signoff_admin_update"
on public.content_signoff
for update
to authenticated
using (lower(coalesce(auth.jwt()->>'email', '')) = 'russell.innovation.group@gmail.com')
with check (lower(coalesce(auth.jwt()->>'email', '')) = 'russell.innovation.group@gmail.com');
