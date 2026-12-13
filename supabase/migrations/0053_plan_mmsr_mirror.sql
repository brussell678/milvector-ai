-- Plan project P2: the plan follows the MMSR retirement guides
-- (docs/content-review/mmsr-mirror.md, signed off 2026-12-12). Safe to run
-- more than once. The app works before this runs: the curated task data
-- (data/milvector_transition_tasks.json) already carries every new date,
-- window and title over the existing rows. The six new items below simply
-- don't show until their rows exist (completions need a real task id).

-- The six new items (generated from the curated file).
insert into public.transition_tasks
  (external_id, title, description, category, anchor_event, days_before_event, window_days, phase, phase_month, task_type, is_milestone, priority, assistance_type, tool_link)
values
  ('mv-0109', 'Check your RED and beneficiaries', 'Review your Record of Emergency Data in MOL, and the beneficiaries on your SGLI and TSP. Life changes, and these forms don''t change with it.', 'Administrative', 'EAS', 545, 180, '18 months', 18, 'milestone', true, 'medium', 'none', null),
  ('mv-0110', 'Move your accounts off your .mil email', 'Put a personal email on myPay, SGLI, TSP and anything else that knows your .mil address, before your CAC stops working.', 'Administrative', 'TERMINAL', 60, 30, 'final', 0, 'milestone', true, 'medium', 'none', null),
  ('mv-0111', 'Book your retirement physical', 'Book it now for about 6 months out. Appointments fill up, and your BDD claim needs the physical done while you''re still on active duty.', 'VA Benefits', 'EAS', 305, 60, '9 months', 9, 'milestone', true, 'medium', 'none', null),
  ('mv-0112', 'Build your transition fund', 'Aim for 3 to 6 months of living expenses, including new health care costs and a gap before the first civilian paycheck. Your first retired pay can take 30 to 45 days to arrive.', 'Financial', 'EAS', 545, 365, '18 months', 18, 'milestone', true, 'medium', 'none', null),
  ('mv-0113', 'Book your retirement move (DPS)', 'Get a retirement move brief from your DMO, then register and schedule on dps.move.mil with your CAC. Ask DMO how long you have to use your move.', 'Administrative', 'EAS', 150, 60, '3 months', 3, 'milestone', true, 'medium', 'none', null),
  ('mv-0114', 'Apply for your state''s veteran benefits', 'Every state has its own: tax breaks, licenses, tuition and more. Find your state''s office through NASDVA.us.', 'Post-Retirement', 'EAS', -30, null, 'after EAS', 0, 'milestone', true, 'medium', 'none', null)
on conflict (external_id) where external_id is not null do update set
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  anchor_event = excluded.anchor_event,
  days_before_event = excluded.days_before_event,
  window_days = excluded.window_days,
  phase = excluded.phase,
  phase_month = excluded.phase_month,
  tool_link = excluded.tool_link;

-- The stored rows still hold one Marine's own workbook notes (names, dates,
-- places). Members never see them, because the curated text wins, but they
-- should not stay in the table.
update public.transition_tasks set title = 'Review your DD-214 with IPAC', description = 'IPAC can show it to you in the week before your terminal leave. Check it line by line: name, service dates, awards, MOS and character of service. A mistake here follows you for life.' where external_id = 'mv-0045';
update public.transition_tasks set title = 'Sign your DD-214', description = 'You get your DD-214 the day your terminal leave starts. Sign it only after the review.' where external_id = 'mv-0052';
update public.transition_tasks set title = 'Pick the ceremony date', description = 'Pick the date and time first. The venue, officer and band all book against it.' where external_id = 'mv-0085';
update public.transition_tasks set title = 'Identify / schedule retirement ceremony', description = 'The same task as "Pick the ceremony date". Hidden.' where external_id = 'mv-0086';
update public.transition_tasks set title = 'Ask your retiring officer', description = 'Ask early. A senior officer''s calendar fills months out.' where external_id = 'mv-0087';
update public.transition_tasks set title = 'Decide if and where you want a flag flown', description = 'A flag can be flown over a memorial or a ship and presented at the ceremony. Ask your unit how to request one.' where external_id = 'mv-0088';
update public.transition_tasks set title = 'Book the venue', description = 'Confirm the colors, podium, chairs, sound system and microphones with the venue.' where external_id = 'mv-0091';
update public.transition_tasks set title = 'Design the ceremony program', description = 'Your installation''s visual information office may be able to help with the program and a QR code.' where external_id = 'mv-0095';
