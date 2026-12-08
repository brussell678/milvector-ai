-- Phase 5: "What have you already done?" and reminder emails
-- (docs/SHELL_REDESIGN_PRD.md 5.1, 5.2). Safe to run more than once. The app
-- works before this runs: the checklist still checks items off (without
-- remembering they came from it), and the reminder setting says it isn't ready.

-- 5.1 Which completions came from the checklist, so My Plan can say how many
-- and the checklist can undo only its own.
alter table public.transition_task_completions
  add column if not exists source text check (source is null or source = 'signup');

comment on column public.transition_task_completions.source is 'signup: checked off by the "What have you already done?" answers. Null: checked off by hand.';

-- 5.2 Reminder emails: off unless the member picks monthly or weekly.
alter table public.profiles
  add column if not exists reminder_frequency text not null default 'off'
    check (reminder_frequency in ('off', 'monthly', 'weekly')),
  add column if not exists reminders_last_sent_at timestamptz,
  add column if not exists reminders_fitrep_note_at timestamptz,
  add column if not exists reminders_token uuid not null default gen_random_uuid();

create unique index if not exists profiles_reminders_token_idx on public.profiles (reminders_token);

comment on column public.profiles.reminder_frequency is 'off (default), monthly or weekly. Set in Profile; the unsubscribe link sets off.';
comment on column public.profiles.reminders_last_sent_at is 'When the last reminder email went out. A period with nothing new sends nothing and leaves this alone.';
comment on column public.profiles.reminders_fitrep_note_at is 'When the "anything new on file?" line last went out (at most every 90 days).';
comment on column public.profiles.reminders_token is 'Secret in the unsubscribe link, so it works without signing in.';

-- Articles and Library links already sent to a member, so none repeats.
create table if not exists public.reminder_sent_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, item_key)
);

alter table public.reminder_sent_items enable row level security;

drop policy if exists "reminder_sent_items_read_own" on public.reminder_sent_items;
create policy "reminder_sent_items_read_own"
on public.reminder_sent_items
for select
using (auth.uid() = user_id);
-- Only the daily job (service role) writes here.
