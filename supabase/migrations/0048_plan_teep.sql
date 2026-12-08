-- Phase 4: My Plan as a TEEP (docs/SHELL_REDESIGN_PRD.md 4.1, 4.2, 4.6).
-- Safe to run more than once. The app works before this runs: the curated
-- task data carries the same fields, and "While you serve" items simply don't
-- show until their rows exist (completions need a real task id).

-- 4.1 Bars and "While you serve" dating
alter table public.transition_tasks
  add column if not exists window_days int check (window_days is null or window_days > 0),
  add column if not exists days_after_start int check (days_after_start is null or days_after_start >= 0),
  add column if not exists content_key text;

comment on column public.transition_tasks.window_days is 'Null is a single day (a diamond). A value is a bar that starts on the task date and runs this many days.';
comment on column public.transition_tasks.days_after_start is 'Dated from the start of the member''s plan, not from EAS ("While you serve" items).';
comment on column public.transition_tasks.content_key is 'Content that shows only after sign-off (content_signoff.content_key).';

-- "While you serve" items anchor to the plan start: allow START.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.transition_tasks'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%anchor_event%'
  loop
    execute format('alter table public.transition_tasks drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.transition_tasks
  add constraint transition_tasks_anchor_event_check
  check (anchor_event is null or anchor_event in ('EAS', 'TERMINAL', 'PTAD', 'CEREMONY', 'START'));

-- Windows on existing tasks (lib/plan.ts PLAN_WINDOWS)
update public.transition_tasks set window_days = 90 where external_id = 'mv-0014';
update public.transition_tasks set window_days = 180 where external_id = 'mv-0061';

-- 4.2 "While you serve" items (generated from data/while-you-serve-tasks.json,
-- draft-2026-12-08). They stay hidden until the while_you_serve switch is on.
insert into public.transition_tasks
  (external_id, title, description, category, anchor_event, days_before_event, days_after_start, window_days, phase, phase_month, task_type, is_milestone, priority, assistance_type, tool_link, content_key)
values
  ('mv-wys-01', 'Add the reports you already have', 'Upload every FITREP or EVAL you have now. From here on, add each one when it closes. Reports close on your grade''s annual date and on occasions like a change of reporting senior, so they don''t keep a calendar.', 'Service record', 'START', null, 0, 30, 'While You Serve', 36, 'milestone', true, 'medium', 'none', null, 'while_you_serve'),
  ('mv-wys-02', 'Pick a career field to aim at', 'The MOS Translator shows where your experience already fits. Everything else on your plan aims at this choice, and you can change it any time.', 'Employment', 'START', null, 30, null, 'While You Serve', 36, 'milestone', true, 'medium', 'none', '/app/tools/mos-translator', 'while_you_serve'),
  ('mv-wys-03', 'Build your master resume', 'Turn the reports you''ve added into one civilian resume. Built early, it grows with each report instead of being written in a rush at the end.', 'Employment', 'START', null, 60, null, 'While You Serve', 36, 'milestone', true, 'medium', 'none', '/app/tools/fitrep-bullets', 'while_you_serve'),
  ('mv-wys-04', 'Earn a credential through COOL', 'Credentialing Opportunities On-Line (COOL) lists civilian credentials that match your MOS or rating. If you''re eligible, it can pay for the exam. Check eligibility on COOL and with your education office before you register.', 'Education', 'START', null, 90, 180, 'While You Serve', 36, 'milestone', true, 'medium', 'none', null, 'while_you_serve'),
  ('mv-wys-05', 'Take a class with Tuition Assistance', 'Tuition Assistance can pay for off-duty college courses while you serve, within limits your service sets. Pick a course that counts toward the field you''re aiming at, and start with your education office.', 'Education', 'START', null, 120, 120, 'While You Serve', 36, 'milestone', true, 'medium', 'none', null, 'while_you_serve'),
  ('mv-wys-06', 'Set up your LinkedIn profile', 'Build it from your master resume. Connections take years to grow, so start early.', 'Employment', 'START', null, 150, null, 'While You Serve', 36, 'milestone', true, 'medium', 'none', '/app/tools/linkedin-builder', 'while_you_serve'),
  ('mv-wys-07', 'Make steady progress on a degree', 'One or two classes a term adds up. Your Joint Services Transcript (JST) shows the college credit the American Council on Education recommends for your military training, so start there and upload it.', 'Education', 'START', null, 180, 540, 'While You Serve', 36, 'milestone', true, 'medium', 'none', null, 'while_you_serve')
on conflict (external_id) where external_id is not null do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  anchor_event = excluded.anchor_event,
  days_before_event = excluded.days_before_event,
  days_after_start = excluded.days_after_start,
  window_days = excluded.window_days,
  phase = excluded.phase,
  phase_month = excluded.phase_month,
  tool_link = excluded.tool_link,
  content_key = excluded.content_key;

update public.content_signoff set version = 'draft-2026-12-08', updated_at = now() where content_key = 'while_you_serve' and live = false;

-- 4.6 The day each report's period ends, suggested at upload and confirmed by the member
alter table public.documents add column if not exists period_end date;
comment on column public.documents.period_end is 'FITREP/EVAL reporting period end ("To" date). Parsed at upload, confirmed or edited by the member in My Files.';

-- 4.6 Knowledge Base: which calendars MilVector uses
insert into public.knowledge_articles (title, category, content)
select 'How My Plan dates your FITREPs and EVALs', 'Transition Planning', 'My Plan''s Service record lane shows each FITREP or EVAL you''ve added, the time since your newest one, and when your next annual report is expected.

Only the annual (periodic) report keeps a calendar. Reports also close on occasions like a change of reporting senior, temporary duty or promotion, which nobody can predict, so add each one when it closes.

Marine Corps: MilVector uses PES Appendix A, Annual Fitness Report Schedule (AN and AR Reports), version 20241204, as amended by MARADMIN 634/23 and 575/24. Each grade has its own date for the Active Component, Reserve Component and Active Reserve, and the period ends on the last day of the month. Active Component second and first lieutenants are semiannual. Marines below Sergeant don''t get fitness reports.

Navy: MilVector uses BUPERSINST 1610.10H through Change 4 (22 Oct 2026), Tables 1 and 1A, which apply to all ACDU, TAR and INACT Reserve personnel. Officer FITREPs end on the last day of the month; CHIEFEVALs and EVALs end on the 15th. From 1 January 2027, O-6 periodic FITREPs end 31 March (was 31 July) and O-5 end 30 June (was 30 April). Since Change 3 (1 Oct 2026) there is no annual report for E-9, CWO5 or LDO O-6; they get one when they or their reporting senior detach.

Annual dates change by MARADMIN and NAVADMIN. If yours looks wrong, check the current order and tell us through Support.'
where not exists (select 1 from public.knowledge_articles where title = 'How My Plan dates your FITREPs and EVALs');
