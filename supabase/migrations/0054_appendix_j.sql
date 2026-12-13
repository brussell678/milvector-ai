-- The Appendix J Request tool (docs/AI_TOOLS_PRD.md, Phase 8).
--
-- tool_runs only accepts named tools (0028, last widened in 0041). This adds
-- 'appendix_j', so the tool's reason runs and its follow-up answers are logged,
-- count toward the daily limits, and show in the admin usage view.
--
-- Before this runs the tool still works: the log line fails quietly, so its
-- runs and answers are simply not counted. The tool stores nothing else: the
-- form is filled in the member's browser, and the Pay Entry Base Date and
-- EDIPI never reach MilVector.

alter table public.tool_runs drop constraint if exists tool_runs_tool_name_check;
alter table public.tool_runs
  add constraint tool_runs_tool_name_check
  check (tool_name in (
    'fitrep_bullets',
    'mos_translator',
    'jd_decoder',
    'resume_targeter',
    'linkedin_builder',
    'interview_strategist',
    'va_rating_navigator',
    'sbp_advisor',
    'card_follow_up',
    'appendix_j'
  ));
