-- The tools moving onto the chat layout in AI Tools Phase 6
-- (docs/AI_TOOLS_PRD.md): the Interview Strategist (6a), then the Master
-- Resume Builder (6b) and the LinkedIn Profile Builder (6c). One migration for
-- all three, so it runs once.
--
-- 1. chat_tool_access gets a switch for each, closed to members until the
--    admin opens it on the admin portal.
-- 2. tool_conversations may keep their chats on the account, 90 days after
--    last use, like the MOS, JD and resume chats. The VA and SBP chats are
--    still never kept there.
--
-- Before this runs, the admin still sees the new chats, and they are kept in
-- the browser only (the save endpoint answers "not set up" to a tool the
-- table refuses).

alter table public.chat_tool_access drop constraint if exists chat_tool_access_tool_key_check;
alter table public.chat_tool_access
  add constraint chat_tool_access_tool_key_check
  check (tool_key in ('mos', 'jd', 'resume', 'va', 'sbp', 'interview', 'master', 'linkedin'));

insert into public.chat_tool_access (tool_key)
values ('interview'), ('master'), ('linkedin')
on conflict (tool_key) do nothing;

alter table public.tool_conversations drop constraint if exists tool_conversations_tool_check;
alter table public.tool_conversations
  add constraint tool_conversations_tool_check
  check (tool in ('mos_translator', 'jd_decoder', 'resume_targeter', 'interview_strategist', 'fitrep_bullets', 'linkedin_builder'));
