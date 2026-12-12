-- Plan items MilVector's tools check off (docs/SHELL_REDESIGN_PRD.md, plan
-- project, decision 3; lib/plan-auto.ts). A tool check-off is worked out when
-- the plan is read, not stored. This table remembers the items the member
-- marked not done after a tool checked them, so they stay unchecked. Safe to
-- run more than once. Before it runs, no item is checked off by a tool (the
-- check-off could not be undone), and everything else works as before.

create table if not exists public.plan_auto_check_dismissals (
  user_id uuid not null references auth.users(id) on delete cascade,
  task_id uuid not null references public.transition_tasks(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

comment on table public.plan_auto_check_dismissals is 'Plan items the member marked not done after a MilVector tool checked them off. Checking the item again by hand removes the row.';

alter table public.plan_auto_check_dismissals enable row level security;

drop policy if exists "plan_auto_check_dismissals_own_rows" on public.plan_auto_check_dismissals;
create policy "plan_auto_check_dismissals_own_rows"
on public.plan_auto_check_dismissals
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
