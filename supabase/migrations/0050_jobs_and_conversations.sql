-- AI Tools Phase 3b: history on the account (docs/AI_TOOLS_PRD.md 3b). Safe to
-- run more than once. The app works before this runs: chats stay in the
-- member's browser as before, and no job is recorded.

-- The jobs a member is looking at. One row per job: a fit check or a decode on
-- a real posting records it (status "considering"); Phase 3c adds the rest.
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- How the same job is found again: its link, else title and company, else
  -- the posting's text (lib/jobs/save-job.ts).
  job_key text not null,
  title text,
  company text,
  link text,
  status text not null default 'considering'
    check (status in ('considering', 'applied', 'interviewing', 'offer', 'closed')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (user_id, job_key)
);

-- The confirmed posting, so the job carries into the other tools with no
-- pasting (Phase 3c), and the date the member applied. Added this way so the
-- columns arrive even where an earlier copy of this file already ran.
alter table public.jobs
  add column if not exists posting_text text,
  add column if not exists applied_on date;

create index if not exists jobs_user_seen_idx on public.jobs (user_id, last_seen_at desc);

comment on table public.jobs is 'Jobs a member checked their fit for or decoded. Cleared with the other transition records.';
comment on column public.jobs.posting_text is 'The posting as last confirmed by a fit check or a decode on it.';
comment on column public.jobs.applied_on is 'When the member applied (Phase 3c).';
comment on column public.jobs.job_key is 'link:<url>, tc:<title>|<company>, or text:<hash of the posting>. Unique per member.';

alter table public.jobs enable row level security;

drop policy if exists "jobs_own" on public.jobs;
create policy "jobs_own"
on public.jobs
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Saved chats for the MOS Translator, JD Decoder and Targeted Resume Builder.
-- The VA and SBP chats are never saved here. The id comes from the member's
-- browser, so a chat started before this ran keeps its id when it uploads.
-- Kept 90 days after last use: the daily retention job deletes older rows.
create table if not exists public.tool_conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tool text not null check (tool in ('mos_translator', 'jd_decoder', 'resume_targeter')),
  title text not null default '',
  -- { v: 1, messages: [...], extra: {...} }, as the browser keeps it.
  chat jsonb not null,
  job_id uuid references public.jobs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tool_conversations_user_updated_idx on public.tool_conversations (user_id, updated_at desc);
create index if not exists tool_conversations_updated_idx on public.tool_conversations (updated_at);

comment on table public.tool_conversations is 'Saved AI Tools chats. Deleted 90 days after updated_at by /api/cron/retention, or sooner by the member.';

alter table public.tool_conversations enable row level security;

drop policy if exists "tool_conversations_own" on public.tool_conversations;
create policy "tool_conversations_own"
on public.tool_conversations
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
